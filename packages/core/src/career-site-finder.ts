import { z } from 'zod';
import { SourceError } from './adapter.js';
import { domainMatchesName, swedishOrgNumber } from './company.js';
import { BoundedJsonClient } from './http.js';
import type { JsonHttpOptions } from './http.js';
import { careerSiteOf } from './teamtailor.js';
import type { CareerSite } from './teamtailor.js';
import { sourceWebUrlSchema } from './text.js';

// D040 step 3: finds career sites through all current ads of the Swedish Public Employment Service. A company may
// advertise a sales job there and list its engineering jobs only on its own site. No ad text is requested or kept.
export interface FoundCareerSite extends CareerSite { employer: string }
export interface CareerSiteSearch { listed: number; read: number; failedPages: number; complete: boolean; sites: FoundCareerSite[] }

const PAGE_SIZE = 100;
// The API refuses offsets above 2,000, so one query lists at most 2,100 ads. Larger fields are split by region.
const MAX_PAGES = 21;
const WORKERS = 4;
const MAX_FAILURES = 5;
// About 1% of ads name no region. The service's statistics have also listed one field under another's id, which hides
// thousands of ads without any error, so a lower share is reported as incomplete.
const COMPLETE_SHARE = 0.95;
const FIELDS = 'hits{id,webpage_url,employer{name,organization_number},application_details{url}}';

const statsSchema = z.object({
  total: z.object({ value: z.number().int().nonnegative() }),
  stats: z.array(z.object({ values: z.array(z.object({ concept_id: z.string().regex(/^[\w-]{1,40}$/), count: z.number().int().nonnegative() })).max(100) })).length(1),
});
const text = z.string().max(4000).nullish();
const pageSchema = z.object({ hits: z.array(z.object({
  id: z.string().max(40), webpage_url: sourceWebUrlSchema.nullish().catch(null),
  employer: z.object({ name: text, organization_number: text }).nullish(), application_details: z.object({ url: text }).nullish(),
})).max(PAGE_SIZE) });

export async function findCareerSites(options: JsonHttpOptions = {}): Promise<CareerSiteSearch> {
  const shared = { userAgent: 'job-ad-reader/0.1', ...options };
  const counts = new BoundedJsonClient('JobTech', shared);
  const ads = new BoundedJsonClient('JobTech', { ...shared, headers: { 'X-Fields': FIELDS } });
  const address = (params: Record<string, string>) => { const url = new URL('https://jobsearch.api.jobtechdev.se/search'); url.search = new URLSearchParams(params).toString(); return url; };
  const breakdown = async (by: string, filter: Record<string, string> = {}) => {
    const parsed = statsSchema.safeParse(await counts.get(address({ ...filter, limit: '0', stats: by, 'stats.limit': '30' })));
    if (!parsed.success) throw new SourceError('MALFORMED_PAYLOAD', 'JobTech response does not satisfy the statistics contract');
    return { total: parsed.data.total.value, values: parsed.data.stats[0]!.values };
  };
  const fields = await breakdown('occupation-field');
  const queries: { filter: Record<string, string>; count: number }[] = [];
  for (const [field, count] of new Map(fields.values.map((value) => [value.concept_id, value.count]))) {
    const filter = { 'occupation-field': field };
    if (count <= PAGE_SIZE * MAX_PAGES) queries.push({ filter, count });
    else for (const region of (await breakdown('region', filter)).values) queries.push({ filter: { ...filter, region: region.concept_id }, count: region.count });
  }
  const pages = queries.flatMap(({ filter, count }) => Array.from({ length: Math.min(MAX_PAGES, Math.ceil(count / PAGE_SIZE)) },
    (_, page) => address({ ...filter, limit: String(PAGE_SIZE), offset: String(page * PAGE_SIZE) })));
  const read = new Set<string>();
  const sites = new Map<string, FoundCareerSite>();
  let failedPages = 0;
  const work = async () => {
    for (let url; failedPages <= MAX_FAILURES && (url = pages.shift());) {
      try {
        const parsed = pageSchema.safeParse(await ads.get(url));
        if (!parsed.success) throw new SourceError('MALFORMED_PAYLOAD', 'JobTech response does not satisfy the ad contract');
        for (const ad of parsed.data.hits) {
          read.add(ad.id);
          const host = careerSiteOf(ad.application_details?.url);
          const employer = ad.employer?.name?.trim().slice(0, 300);
          if (!host || !employer) continue;
          // An ad can lead to a parent's or a recruiter's site, so the number counts only when the site carries the name.
          const organizationNumber = domainMatchesName(host.replace(/\.teamtailor\.com$/, ''), employer) ? swedishOrgNumber(ad.employer?.organization_number) : null;
          const known = sites.get(host);
          if (!known || (!known.organizationNumber && organizationNumber)) sites.set(host, { host, employer, organizationNumber, adUrl: ad.webpage_url ?? null });
        }
      } catch (error) {
        if (options.signal?.aborted) throw error;
        failedPages++;
      }
    }
  };
  await Promise.all(Array.from({ length: WORKERS }, work));
  return { listed: fields.total, read: read.size, failedPages, complete: !failedPages && read.size >= fields.total * COMPLETE_SHARE, sites: [...sites.values()] };
}
