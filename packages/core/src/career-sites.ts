import type { NormalizedRecord } from '@career-radar/contracts';
import { SourceError } from './adapter.js';
import { isOtherEmployer, otherEmployer } from './discovery.js';
import { assessAll, ingest } from './ingestion.js';
import type { IngestionStore } from './ingestion.js';
import { careerSiteOf, TeamtailorAdapter } from './teamtailor.js';
import type { CareerSite, CareerSiteOptions } from './teamtailor.js';

export interface CareerSiteStore {
  due(before: Date): Promise<(CareerSite & { employer: string; foundBy: 'JOB_AD' | 'OWNER'; tracked: boolean })[]>;
  record(check: { host: string; result: string; jobs: number | null; softwareJobs: number | null; at: Date }): Promise<void>;
  ads(): Promise<NormalizedRecord[]>;
}
export interface CareerSiteRun {
  due: number; skippedOtherEmployers: number; read: number; withSoftwareJobs: number;
  created: number; updated: number; unchanged: number; rejected: number;
  // Addresses that only looked like a Teamtailor site. Nothing was requested from them.
  notTeamtailor: number;
  // Sites that said no, by name; they are not worked around. Everything else that failed is only counted.
  refused: string[]; failed: Record<string, number>; notReached: number;
}

const WORKERS = 5;
// All sites share one provider. When it asks for fewer requests, the run stops and the rest wait for the next one.
const MAX_RATE_LIMITED = 3;
// A second run on the same day does not ask every company again.
const RECHECK_MS = 20 * 60 * 60 * 1000;
const refusals = new Set(['ROBOTS_DISALLOWED', 'ACCESS_RESTRICTED', 'RATE_LIMITED']);

// Reads every career site that is due. Each is its own source, so one site's failure cannot affect another, and it is
// stored as a source only once it lists a software job. A check is recorded last: after a crash the site is read again.
export async function readCareerSites({ sites, store, options = {} }: { sites: CareerSiteStore; store: IngestionStore; options?: CareerSiteOptions }): Promise<CareerSiteRun> {
  const { signal } = options;
  const now = options.now ?? (() => new Date());
  const due = await sites.due(new Date(now().getTime() - RECHECK_MS));
  const consultancies = new Set((await sites.ads()).filter((ad) => otherEmployer(ad) !== null).map((ad) => careerSiteOf(ad.job.applyUrl)));
  // The aim is companies with their own products. A site the owner added, or one already followed, is always read.
  const wanted = due.filter((site) => site.foundBy === 'OWNER' || site.tracked || !(isOtherEmployer(site.employer, site.organizationNumber) || consultancies.has(site.host)));
  const run: CareerSiteRun = { due: due.length, skippedOtherEmployers: due.length - wanted.length, read: 0, withSoftwareJobs: 0,
    created: 0, updated: 0, unchanged: 0, rejected: 0, notTeamtailor: 0, refused: [], failed: {}, notReached: 0 };
  let rateLimited = 0;
  const check = async (site: (typeof wanted)[number]) => {
    const adapter = new TeamtailorAdapter(site, options);
    const outcome = await adapter.open().then((open) => ({ open, code: 'READ' }), (error: unknown) => ({ open: null, code: error instanceof SourceError ? error.code : 'SOURCE_FAILURE' }));
    if (signal?.aborted) return;
    let result = outcome.code;
    if (result === 'RATE_LIMITED') rateLimited++;
    // A failed read of a known source is recorded as a failed run, which never closes its postings.
    if (outcome.open?.software.length || site.tracked) {
      const source = { provider: 'TEAMTAILOR' as const, region: 'global' as const, site: site.host, employer: outcome.open?.name ?? site.employer.slice(0, 200) };
      const { status, counters, errors } = await ingest({ source, mode: 'LIVE', purpose: 'DISCOVERY', adapter, store, assess: assessAll, ...(signal ? { signal } : {}) });
      if (status === 'ABORTED') return;
      if (outcome.open && status !== 'SUCCEEDED') result = errors[0]?.code ?? 'SOURCE_FAILURE';
      for (const key of ['created', 'updated', 'unchanged', 'rejected'] as const) run[key] += counters[key];
    }
    await sites.record({ host: site.host, result, jobs: outcome.open?.jobs ?? null, softwareJobs: outcome.open?.software.length ?? null, at: now() });
    if (outcome.open) { run.read++; if (outcome.open.software.length) run.withSoftwareJobs++; }
    if (refusals.has(result)) run.refused.push(site.host);
    else if (result === 'NOT_TEAMTAILOR') run.notTeamtailor++;
    else if (result !== 'READ') run.failed[result] = (run.failed[result] ?? 0) + 1;
  };
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    for (let site; !signal?.aborted && rateLimited < MAX_RATE_LIMITED && (site = wanted.shift());) await check(site);
  }));
  run.refused.sort();
  run.notReached = wanted.length;
  return run;
}
