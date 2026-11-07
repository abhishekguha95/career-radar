import { sourceConfigSchema } from '@career-radar/contracts';
import type { EmploymentType, NormalizedRecord, Provenance, SourceConfig, Workplace } from '@career-radar/contracts';
import { z } from 'zod';
import { SourceError } from './adapter.js';
import type { PostingAdapter, SourcePage } from './adapter.js';
import { BoundedJsonClient } from './http.js';
import type { JsonHttpOptions } from './http.js';
import { htmlToText, sourceWebUrlSchema } from './text.js';

export const ASHBY_MAPPING_VERSION = 'ashby-v1';
const place = z.string().trim().max(1000).nullish();
const jobSchema = z.object({
  // Present in responses although the public field table omits it; required for exact identity.
  id: z.string().regex(/^[A-Za-z0-9-]{1,100}$/),
  title: z.string().trim().min(1).max(500),
  jobUrl: sourceWebUrlSchema, applyUrl: sourceWebUrlSchema.nullish(),
  descriptionHtml: z.string().max(500_000).nullish(), descriptionPlain: z.string().max(500_000).nullish(),
  location: place,
  secondaryLocations: z.array(z.object({ location: place }).passthrough()).max(200).nullish(),
  workplaceType: z.string().max(100).nullish(), employmentType: z.string().max(100).nullish(),
  publishedAt: z.iso.datetime({ offset: true }).nullish(),
  isListed: z.boolean().nullish(),
}).passthrough();
const envelopeSchema = z.object({ jobs: z.array(z.unknown()).max(10_000) }).passthrough();

const workplaces: Record<string, Workplace> = { OnSite: 'ON_SITE', Hybrid: 'HYBRID', Remote: 'REMOTE' };
const employmentTypes: Record<string, EmploymentType> = {
  FullTime: 'FULL_TIME', PartTime: 'PART_TIME', Intern: 'INTERNSHIP', Contract: 'CONTRACT', Temporary: 'TEMPORARY',
};

function ashbySource(source: SourceConfig): SourceConfig {
  const config = sourceConfigSchema.parse(source);
  if (config.provider !== 'ASHBY') throw new SourceError('SOURCE_MISMATCH', 'Ashby requires an Ashby source');
  return config;
}

export function normalizeAshby(raw: unknown, source: SourceConfig, provenance: Provenance): NormalizedRecord {
  const config = ashbySource(source);
  const parsed = jobSchema.safeParse(raw);
  if (!parsed.success) throw new SourceError('MALFORMED_RECORD', 'Posting does not satisfy the Ashby mapping contract');
  const item = parsed.data;
  const location = item.location || null;
  const description = (item.descriptionHtml ? htmlToText(item.descriptionHtml) : item.descriptionPlain?.trim()) || null;
  const workplaceRaw = item.workplaceType ?? null;
  const employmentTypeRaw = item.employmentType ?? null;
  return {
    job: {
      externalId: item.id, employer: config.employer, title: item.title, description,
      location, allLocations: [...new Set([location, ...(item.secondaryLocations ?? []).map((value) => value.location)].filter((value): value is string => Boolean(value)))],
      // Ashby supplies country names, not codes; the structured address stays in the raw snapshot.
      country: null,
      workplace: (workplaceRaw && Object.hasOwn(workplaces, workplaceRaw) ? workplaces[workplaceRaw] : undefined) ?? 'UNKNOWN', workplaceRaw,
      employmentType: (employmentTypeRaw && Object.hasOwn(employmentTypes, employmentTypeRaw) ? employmentTypes[employmentTypeRaw] : undefined) ?? 'UNKNOWN', employmentTypeRaw,
      canonicalUrl: item.jobUrl, applyUrl: item.applyUrl ?? item.jobUrl,
      // publishedAt is the latest publication, not the original posting date.
      postedAt: null,
      sourceUpdatedAt: item.publishedAt == null ? null : new Date(item.publishedAt).toISOString(),
    }, raw: raw as Record<string, unknown>, provenance,
  };
}

export class AshbyAdapter implements PostingAdapter {
  private readonly client: BoundedJsonClient;
  private readonly now: () => Date;

  constructor(options: JsonHttpOptions = {}) {
    this.client = new BoundedJsonClient('Ashby', options);
    this.now = options.now ?? (() => new Date());
  }

  normalize = normalizeAshby;

  async fetchPage(source: SourceConfig, page: number): Promise<SourcePage> {
    const config = ashbySource(source);
    if (!Number.isSafeInteger(page) || page < 0 || page > 99) throw new SourceError('PAGE_LIMIT', 'Page outside supported bounds');
    // The documented endpoint returns the whole board; a later page means the first was not reconcilable.
    if (page !== 0) throw new SourceError('INCOMPLETE_ENUMERATION', 'Ashby board response contained duplicate job identities');
    const url = new URL(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(config.site)}?includeCompensation=true`);
    const parsed = envelopeSchema.safeParse(await this.client.get(url));
    if (!parsed.success) throw new SourceError('MALFORMED_PAYLOAD', 'Ashby response does not satisfy the envelope contract');
    // Unlisted jobs are reachable only by direct link and are not part of the public board.
    const items = parsed.data.jobs.filter((job) => !(job && typeof job === 'object' && 'isListed' in job && job.isListed === false));
    const ids = items.map((job) => job && typeof job === 'object' && 'id' in job ? job.id : undefined);
    return {
      items, hasMore: new Set(ids).size !== ids.length,
      provenance: { requestUrl: url.toString(), observedAt: this.now().toISOString(), mappingVersion: ASHBY_MAPPING_VERSION, mode: 'LIVE', page },
    };
  }
}
