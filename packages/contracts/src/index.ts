import { z } from 'zod';
import { safeWebUrl } from './web-url.js';

export { safeWebUrl } from './web-url.js';

export * from './search-profile.js';
export * from './trial.js';
export * from './matches.js';
export * from './sponsor-register.js';

export const activeDetectorVersions = {
  INDIA_REMOTE: 'india-remote-v2',
  EUROPE_SPONSORSHIP: 'europe-sponsorship-v2',
  LOCATION_MARKET: 'location-market-v2',
} as const;

export const sourceProviderSchema = z.enum(['LEVER', 'GREENHOUSE', 'ASHBY', 'JOBTECH', 'HACKERNEWS', 'TEAMTAILOR']);
// EMPLOYER is real-search data; PROVIDER_DEMO and SAMPLE are demonstrations, whatever their collection mode.
// DISCOVERY lists many employers' ads to find new companies. It never feeds matches, trials or coverage (D040).
export const sourcePurposeSchema = z.enum(['EMPLOYER', 'DISCOVERY', 'PROVIDER_DEMO', 'SAMPLE']);
export type SourcePurpose = z.infer<typeof sourcePurposeSchema>;
export type LiveSourcePurpose = Exclude<SourcePurpose, 'SAMPLE'>;
export const datasetSchema = z.enum(['REAL', 'DEMO']);
export type Dataset = z.infer<typeof datasetSchema>;
const sourceIdentitySchema = z.object({
  provider: sourceProviderSchema,
  region: z.enum(['global', 'eu']),
}).refine((source) => source.provider === 'LEVER' || source.region === 'global', 'Only Lever has a regional endpoint');

export const sourceConfigSchema = sourceIdentitySchema.safeExtend({
  site: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/),
  employer: z.string().trim().min(1).max(200),
}).strict().refine((source) => !source.site.includes('.') || (['ASHBY', 'TEAMTAILOR'].includes(source.provider) && !source.site.includes('..') && !source.site.endsWith('.')),
  'Only Ashby board names and Teamtailor hosts may contain single dots');
export type SourceConfig = z.infer<typeof sourceConfigSchema>;

export const workplaceSchema = z.enum(['REMOTE', 'HYBRID', 'ON_SITE', 'UNKNOWN']);
export type Workplace = z.infer<typeof workplaceSchema>;
export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP' | 'TEMPORARY' | 'UNKNOWN';

export interface NormalizedJob {
  externalId: string;
  employer: string;
  title: string;
  description: string | null;
  location: string | null;
  allLocations: string[];
  country: string | null;
  workplace: Workplace;
  workplaceRaw: string | null;
  employmentType: EmploymentType;
  employmentTypeRaw: string | null;
  canonicalUrl: string;
  applyUrl: string | null;
  postedAt: string | null;
  sourceUpdatedAt: string | null;
}

export interface Provenance {
  requestUrl: string;
  observedAt: string;
  mappingVersion: string;
  mode: 'FIXTURE' | 'LIVE';
  page: number;
}

export interface NormalizedRecord {
  job: NormalizedJob;
  raw: Record<string, unknown>;
  provenance: Provenance;
}

export interface IngestionError {
  code: string;
  message: string;
  page: number | null;
  recordIndex: number | null;
  externalId: string | null;
}

export type EligibilityResult = 'ELIGIBLE' | 'INELIGIBLE' | 'UNKNOWN';
export interface EligibilityEvidence {
  text: string;
  field: 'description' | 'location';
  start: number;
  end: number;
  sourceUrl: string;
  observedAt: string;
}
export interface EligibilitySignal {
  context: 'INDIA_REMOTE';
  result: EligibilityResult;
  reasonCodes: string[];
  evidence: EligibilityEvidence[];
  classifierVersion: string;
  disclaimer: string;
}
// Posting-level role-specific support only; not a visa route, licence or overall eligibility.
export type SponsorshipResult = 'OFFERED' | 'INDICATED' | 'NOT_OFFERED' | 'UNKNOWN';
export interface SponsorshipSignal {
  context: 'EUROPE_SPONSORSHIP';
  result: SponsorshipResult;
  reasonCodes: string[];
  evidence: EligibilityEvidence[];
  classifierVersion: string;
  disclaimer: string;
}
// Where the source places the role. Multi-valued: a posting may list several countries. Empty = unknown.
export const marketSchema = z.enum(['INDIA', 'EUROPE', 'OTHER']);
export type Market = z.infer<typeof marketSchema>;
export interface MarketEvidence {
  field: 'location' | 'allLocations' | 'country' | 'addressCountry';
  text: string;
  country: string | null;
  market: Market;
}
export interface MarketSignal {
  context: 'LOCATION_MARKET';
  markets: Market[];
  countries: string[];
  reasonCodes: string[];
  evidence: MarketEvidence[];
  classifierVersion: string;
  disclaimer: string;
}
export type AssessmentSignal = EligibilitySignal | SponsorshipSignal | MarketSignal;

export type RunStatus = 'RUNNING' | 'SUCCEEDED' | 'PARTIAL' | 'FAILED' | 'ABORTED';
export interface RunCounters {
  fetched: number;
  accepted: number;
  created: number;
  updated: number;
  unchanged: number;
  rejected: number;
}

const positiveInteger = z.string().regex(/^[1-9]\d{0,4}$/).transform(Number);
export const jobsQuerySchema = z.object({
  page: positiveInteger.pipe(z.number().max(10_000)).default(1),
  limit: positiveInteger.pipe(z.number().max(100)).default(20),
  title: z.string().trim().min(1).max(200).optional(),
  source: z.uuid().optional(),
  location: z.string().trim().min(1).max(200).optional(),
  observedSince: z.iso.datetime({ offset: true }).optional(),
  // First collected by Career Radar since; content (current version) recorded since, which includes new postings.
  firstSeenSince: z.iso.datetime({ offset: true }).optional(),
  changedSince: z.iso.datetime({ offset: true }).optional(),
  // CURRENT excludes postings absent from their source's latest complete, successful collection.
  listing: z.enum(['CURRENT', 'NOT_SEEN']).optional(),
  // One value or a comma-separated set, e.g. REMOTE,UNKNOWN to keep postings whose source gives no workplace.
  workplace: z.string().max(40).transform((value, context) => {
    const parts = value.split(',');
    if (!parts.every((part) => workplaceSchema.safeParse(part).success)) { context.addIssue({ code: 'custom', message: 'Unknown workplace' }); return z.NEVER; }
    return workplaceSchema.options.filter((option) => parts.includes(option));
  }).optional(),
  mode: z.enum(['FIXTURE', 'LIVE']).optional(),
  dataset: datasetSchema.optional(),
  sponsorship: z.enum(['OFFERED', 'INDICATED', 'NOT_OFFERED', 'UNKNOWN']).optional(),
  market: z.enum(['INDIA', 'EUROPE', 'OTHER', 'UNKNOWN']).optional(),
}).strict();
export type JobsQuery = z.infer<typeof jobsQuerySchema>;
export const sourcesQuerySchema = z.object({ dataset: datasetSchema.optional() }).strict();
export type SourcesQuery = z.infer<typeof sourcesQuerySchema>;

// Wire contracts shared by the API's consumers; validation keeps untrusted data out of links/UI state.
const timestamp = z.iso.datetime({ offset: true });
const sourceViewSchema = sourceIdentitySchema.safeExtend({
  id: z.uuid(), site: z.string(),
  mode: z.enum(['FIXTURE', 'LIVE']), purpose: sourcePurposeSchema, health: z.enum(['UNKNOWN', 'HEALTHY', 'DEGRADED', 'UNAVAILABLE']),
  lastSuccessfulRunAt: timestamp.nullable(),
});
const latestRunSchema = z.object({
  id: z.uuid(), status: z.enum(['RUNNING', 'SUCCEEDED', 'PARTIAL', 'FAILED', 'ABORTED']),
  complete: z.boolean(), startedAt: timestamp, finishedAt: timestamp.nullable(),
});
const eligibilityWireSchema = z.object({
  context: z.literal('INDIA_REMOTE'), result: z.enum(['ELIGIBLE', 'INELIGIBLE', 'UNKNOWN']),
  reasonCodes: z.array(z.string()), classifierVersion: z.string(), disclaimer: z.string(),
  evidence: z.array(z.object({ text: z.string(), field: z.enum(['description', 'location']), start: z.number().int().nonnegative(), end: z.number().int().nonnegative(), sourceUrl: safeWebUrl, observedAt: timestamp })),
});
const sponsorshipWireSchema = eligibilityWireSchema.extend({
  context: z.literal('EUROPE_SPONSORSHIP'), result: z.enum(['OFFERED', 'INDICATED', 'NOT_OFFERED', 'UNKNOWN']),
});
const marketWireSchema = z.object({
  context: z.literal('LOCATION_MARKET'), markets: z.array(marketSchema), countries: z.array(z.string().regex(/^[A-Z]{2}$/)),
  reasonCodes: z.array(z.string()), classifierVersion: z.string(), disclaimer: z.string(),
  evidence: z.array(z.object({ field: z.enum(['location', 'allLocations', 'country', 'addressCountry']), text: z.string(), country: z.string().nullable(), market: marketSchema })),
});
const provenanceWireSchema = z.object({
  requestUrl: z.string(), observedAt: timestamp, mappingVersion: z.string(),
  mode: z.enum(['FIXTURE', 'LIVE']), page: z.number().int().nonnegative(),
});
// Derived from run history at read time; absence from one complete collection is a hint, never closure.
const observationWireSchema = z.object({
  state: z.enum(['SEEN_IN_LATEST_COMPLETE', 'NOT_SEEN_IN_LATEST_COMPLETE', 'NO_COMPLETE_COLLECTION']),
  latestCompleteCollectionAt: timestamp.nullable(),
});
export const jobSummarySchema = z.object({
  id: z.uuid(), opportunityId: z.uuid(), externalId: z.string(), employer: z.string(), title: z.string(),
  location: z.string().nullable(), allLocations: z.array(z.string()), country: z.string().nullable(),
  workplace: workplaceSchema, workplaceRaw: z.string().nullable(),
  employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP', 'TEMPORARY', 'UNKNOWN']), employmentTypeRaw: z.string().nullable(),
  canonicalUrl: safeWebUrl, applyUrl: safeWebUrl.nullable(), postedAt: timestamp.nullable(), sourceUpdatedAt: timestamp.nullable(),
  firstSeenAt: timestamp, lastSeenAt: timestamp, contentChangedAt: timestamp, revision: z.number().int().positive(), observation: observationWireSchema, externalStatus: z.enum(['PUBLISHED', 'UNKNOWN', 'CLOSED']),
  source: sourceViewSchema, latestRun: latestRunSchema, eligibility: eligibilityWireSchema.nullable(),
  sponsorship: sponsorshipWireSchema.nullable(), market: marketWireSchema.nullable(),
});
export const jobsResponseSchema = z.object({
  data: z.array(jobSummarySchema),
  pagination: z.object({ page: z.number().int().positive(), limit: z.number().int().positive().max(100), total: z.number().int().nonnegative(), totalPages: z.number().int().nonnegative(), hasNext: z.boolean() }),
});
export const jobDetailSchema = jobSummarySchema.extend({
  description: z.string().nullable(),
  provenance: z.object({
    latestObservation: provenanceWireSchema,
    currentSnapshot: provenanceWireSchema.extend({ id: z.uuid(), revision: z.number().int().positive(), raw: z.record(z.string(), z.unknown()), contentHash: z.string(), recordedAt: timestamp }),
    history: z.object({ total: z.number().int().nonnegative(), hasMore: z.boolean(), data: z.array(z.object({ id: z.uuid(), revision: z.number().int().positive(), title: z.string(), observedAt: timestamp, mappingVersion: z.string(), contentHash: z.string() })) }),
  }),
});
export const jobDetailResponseSchema = z.object({ data: jobDetailSchema });
export const sourceStatusSchema = sourceViewSchema.safeExtend({
  employer: z.string(), jobCount: z.number().int().nonnegative(), remoteCount: z.number().int().nonnegative(), notSeenCount: z.number().int().nonnegative(),
  latestRun: latestRunSchema.nullable(),
});
export const sourcesResponseSchema = z.object({ data: z.array(sourceStatusSchema) });
export type JobSummary = z.infer<typeof jobSummarySchema>;
export type JobsResponse = z.infer<typeof jobsResponseSchema>;
export type JobDetail = z.infer<typeof jobDetailSchema>;
export type SourceStatus = z.infer<typeof sourceStatusSchema>;
