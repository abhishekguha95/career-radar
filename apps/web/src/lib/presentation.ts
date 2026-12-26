import { jobsQuerySchema } from '@career-radar/contracts';
import type { Dataset, JobSummary, SourceStatus, SourcesQuery } from '@career-radar/contracts';
import { z } from 'zod';

export type PageParams = Record<string, string | string[] | undefined>;
// Real employer data is the default view; demonstrations stay one explicit choice away.
export const datasetOptions = { real: 'Real employer jobs', demo: 'Demo data', all: 'All stored data' } as const;
export type DatasetOption = keyof typeof datasetOptions;
const apiDataset: Record<DatasetOption, Dataset | undefined> = { real: 'REAL', demo: 'DEMO', all: undefined };
// Everything stored stays visible by default; absence from the latest complete collection is a hint, not closure (D027).
export const listingOptions = { all: 'All stored postings', current: 'Seen in latest collection', 'not-seen': 'Not seen in latest collection' } as const;
type ListingOption = keyof typeof listingOptions;
const apiListing: Record<ListingOption, 'CURRENT' | 'NOT_SEEN' | undefined> = { all: undefined, current: 'CURRENT', 'not-seen': 'NOT_SEEN' };
// New = first collected in the window; changed = new or content changed in the window. Reobservation alone never counts.
export const freshnessOptions = { 'new-1': 'New in 24 hours', 'new-7': 'New in 7 days', 'new-30': 'New in 30 days', 'changed-7': 'New or changed in 7 days', 'changed-30': 'New or changed in 30 days' } as const;
const pageSize = 20;
export interface Filters { title: string; location: string; workplace: string; dataset: DatasetOption; listing: ListingOption; market: string; sponsorship: string; source: string; freshness: string; page: number; limit: number }
const knownKeys = new Set(['title', 'location', 'workplace', 'dataset', 'listing', 'market', 'sponsorship', 'source', 'freshness', 'page', 'limit', 'job']);

export function parseFilters(params: PageParams, now = new Date()) {
  for (const [key, value] of Object.entries(params)) if (!knownKeys.has(key) || Array.isArray(value)) throw new Error('Unsupported or repeated filter');
  const value = (key: string) => typeof params[key] === 'string' ? params[key].trim() : '';
  const freshness = value('freshness');
  if (freshness && !Object.hasOwn(freshnessOptions, freshness)) throw new Error('Invalid freshness window');
  const listingValue = value('listing') || 'all';
  if (!Object.hasOwn(listingOptions, listingValue)) throw new Error('Invalid listing state');
  const listing = listingValue as ListingOption;
  const datasetValue = value('dataset') || 'real';
  if (!Object.hasOwn(datasetOptions, datasetValue)) throw new Error('Invalid dataset');
  const dataset = datasetValue as DatasetOption;
  const input: Record<string, string> = { page: value('page') || '1', limit: value('limit') || String(pageSize) };
  for (const key of ['title', 'location', 'workplace', 'market', 'sponsorship', 'source']) if (value(key)) input[key] = value(key);
  const datasetQuery = apiDataset[dataset];
  if (datasetQuery) input.dataset = datasetQuery;
  if (freshness) {
    const [kind, days] = freshness.split('-') as ['new' | 'changed', string];
    input[kind === 'new' ? 'firstSeenSince' : 'changedSince'] = new Date(now.getTime() - Number(days) * 86_400_000).toISOString();
  }
  const listingQuery = apiListing[listing];
  if (listingQuery) input.listing = listingQuery;
  const query = jobsQuerySchema.parse(input);
  const selectedId = value('job');
  if (selectedId && !z.uuid().safeParse(selectedId).success) throw new Error('Invalid posting selection');
  const filters: Filters = { title: query.title ?? '', location: query.location ?? '', workplace: query.workplace?.join(',') ?? '', dataset, listing, market: query.market ?? '', sponsorship: query.sponsorship ?? '', source: query.source ?? '', freshness, page: query.page, limit: query.limit };
  const sourcesQuery: SourcesQuery = datasetQuery ? { dataset: datasetQuery } : {};
  return { query, filters, selectedId, sourcesQuery };
}

export function jobsHref(filters: Filters, changes: Partial<Filters & { job: string }> = {}): string {
  const values = { ...filters, ...changes };
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value === '' || (key === 'page' && value === 1) || (key === 'limit' && value === pageSize) || (key === 'dataset' && value === 'real') || (key === 'listing' && value === 'all')) continue;
    params.set(key, String(value));
  }
  return params.size ? `/?${params}` : '/';
}

// Lists show when content last changed, not when it was last re-collected.
export function lastChange(job: Pick<JobSummary, 'revision' | 'firstSeenAt' | 'contentChangedAt'>, now: string) {
  return job.revision > 1 ? { what: 'Updated', when: observedAgo(job.contentChangedAt, now) } : { what: 'First seen', when: observedAgo(job.firstSeenAt, now) };
}
export function observationSignal(job: Pick<JobSummary, 'observation'>) {
  return {
    SEEN_IN_LATEST_COMPLETE: { label: 'Seen in latest collection', tone: 'positive', informative: false, detail: 'Present in the source’s latest complete, successful collection.' },
    NOT_SEEN_IN_LATEST_COMPLETE: { label: 'Not seen in latest collection', tone: 'caution', informative: true, detail: 'Absent from the source’s latest complete, successful collection. It may have closed or been unlisted; this is not proof of closure.' },
    NO_COMPLETE_COLLECTION: { label: 'No complete collection yet', tone: 'neutral', informative: false, detail: 'The source has no complete, successful collection, so absence cannot be judged.' },
  }[job.observation.state];
}
export function formatDate(value: string | null): string {
  return value ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(value)) : 'Not provided';
}
// "23 Dec", with the year when it isn't this year.
export function dayLabel(value: string, now: string): string {
  const year = new Date(value).getUTCFullYear() === new Date(now).getUTCFullYear() ? {} : { year: 'numeric' as const };
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC', ...year }).format(new Date(value));
}
export function observedAgo(value: string, now: string): string {
  const minutes = Math.floor((Date.parse(now) - Date.parse(value)) / 60_000);
  if (minutes < 0) return formatDate(value);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / 1440)}d ago`;
}
export function sourceLabel(source: Pick<SourceStatus, 'purpose'>): string {
  return { EMPLOYER: 'Employer feed', DISCOVERY: 'Company discovery', PROVIDER_DEMO: 'Provider demo', SAMPLE: 'Sample data' }[source.purpose];
}
export function sourceDataset(purpose: SourceStatus['purpose']): DatasetOption {
  return ({ EMPLOYER: 'real', DISCOVERY: 'all', PROVIDER_DEMO: 'demo', SAMPLE: 'demo' } as const)[purpose];
}

export function resetSearchHref(filters: Filters): string {
  return jobsHref(filters, {
    title: '', location: '', workplace: '', listing: 'all', freshness: '',
    sponsorship: '', market: '', source: '', page: 1,
  });
}

// Browse links from the sources view must land in a dataset that contains that source.
export function sourceBrowseHref(source: Pick<SourceStatus, 'id' | 'purpose'>): string {
  const dataset = sourceDataset(source.purpose);
  return `/?source=${encodeURIComponent(source.id)}${dataset === 'real' ? '' : `&dataset=${dataset}`}`;
}
export const workplaceLabel = (value: JobSummary['workplace']) => ({ REMOTE: 'Remote', HYBRID: 'Hybrid', ON_SITE: 'On-site', UNKNOWN: 'Workplace unspecified' })[value];
export const employmentLabel = (value: JobSummary['employmentType']) => ({ FULL_TIME: 'Full-time', PART_TIME: 'Part-time', CONTRACT: 'Contract', INTERNSHIP: 'Internship', TEMPORARY: 'Temporary', UNKNOWN: 'Type unspecified' })[value];
export function geography(job: Pick<JobSummary, 'eligibility'>) {
  if (!job.eligibility) return { label: 'Not assessed', tone: 'neutral', detail: 'India-remote signal has not been assessed.' };
  return {
    ELIGIBLE: { label: 'India remote supported', tone: 'positive', detail: 'The source explicitly supports working remotely from India.' },
    INELIGIBLE: { label: 'Residence restriction', tone: 'negative', detail: 'The source states a residence restriction for this search context.' },
    UNKNOWN: { label: 'Needs verification', tone: 'caution', detail: 'The source does not establish India-remote eligibility.' },
  }[job.eligibility.result];
}
// Where the source places the role; a posting listing several countries belongs to each market.
export const marketOptions = { INDIA: 'India', EUROPE: 'UK & Europe', OTHER: 'Other abroad', UNKNOWN: 'Location unrecognized' } as const;
export function marketSignal(job: Pick<JobSummary, 'market'>) {
  if (!job.market) return { label: 'Market not assessed', tone: 'neutral' };
  if (!job.market.markets.length) return { label: 'Market unknown', tone: 'neutral' };
  return { label: job.market.markets.map((market) => marketOptions[market]).join(' · '), tone: 'neutral' };
}
// UNKNOWN covers different situations; unclear wording asks for a different follow-up than silence.
const unclearSponsorship: Record<string, { label: string; tone: string }> = {
  CONFLICTING_SPONSORSHIP_EVIDENCE: { label: 'Conflicting sponsorship statements', tone: 'caution' },
  DESTINATION_SCOPED_SPONSORSHIP: { label: 'Sponsorship for some locations only', tone: 'caution' },
  RELOCATION_WITHOUT_SPONSORSHIP_STATEMENT: { label: 'Relocation help, visa not stated', tone: 'neutral' },
};
export function sponsorshipSignal(job: Pick<JobSummary, 'sponsorship'>) {
  if (!job.sponsorship) return { label: 'Sponsorship not assessed', tone: 'neutral', informative: false };
  if (job.sponsorship.result === 'UNKNOWN') {
    const unclear = job.sponsorship.reasonCodes.map((code) => unclearSponsorship[code]).find(Boolean);
    return unclear ? { ...unclear, informative: true } : { label: 'Sponsorship not stated', tone: 'neutral', informative: false };
  }
  const stated = {
    OFFERED: { label: 'Sponsorship offered', tone: 'positive' },
    INDICATED: { label: 'Visa support indicated', tone: 'caution' },
    NOT_OFFERED: { label: 'No sponsorship / right to work required', tone: 'negative' },
  }[job.sponsorship.result];
  return { ...stated, informative: true };
}
export const providerLabel = (provider: SourceStatus['provider']): string =>
  ({ LEVER: 'Lever', GREENHOUSE: 'Greenhouse', ASHBY: 'Ashby', TEAMTAILOR: 'Teamtailor', HACKERNEWS: 'Hacker News', JOBTECH: 'JobTech' })[provider];

export interface CollectionState { label: string; tone: 'ok' | 'warn' | 'bad' | 'none'; note: string }
// The latest attempt decides the state. Problems say what is missing and when a collection last worked.
export function collectionState(source: Pick<SourceStatus, 'latestRun' | 'health' | 'lastSuccessfulRunAt'>): CollectionState {
  const run = source.latestRun;
  if (!run) return { label: 'Not run yet', tone: 'none', note: '' };
  const worked = source.lastSuccessfulRunAt ? `It last worked on ${formatDate(source.lastSuccessfulRunAt)}.` : 'It hasn’t worked yet.';
  if (run.status === 'RUNNING') return { label: 'Collecting', tone: 'none', note: '' };
  if (run.status === 'FAILED') return { label: 'Failed', tone: 'bad', note: worked };
  if (run.status === 'ABORTED') return { label: 'Interrupted', tone: 'warn', note: worked };
  if (run.status === 'PARTIAL' || !run.complete) return { label: 'Incomplete', tone: 'warn', note: 'Some open jobs may be missing.' };
  if (source.health !== 'HEALTHY') return { label: 'Needs attention', tone: 'warn', note: worked };
  return { label: 'Up to date', tone: 'ok', note: '' };
}
