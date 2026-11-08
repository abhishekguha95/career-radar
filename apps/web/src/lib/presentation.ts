import { jobsQuerySchema } from '@career-radar/contracts';
import type { Dataset, JobSummary, SourceStatus, SourcesQuery } from '@career-radar/contracts';
import { z } from 'zod';

export type PageParams = Record<string, string | string[] | undefined>;
// Real employer data is the default view; demonstrations stay one explicit choice away.
export const datasetOptions = { real: 'Real employer jobs', demo: 'Demo data', all: 'All stored data' } as const;
export type DatasetOption = keyof typeof datasetOptions;
const apiDataset: Record<DatasetOption, Dataset | undefined> = { real: 'REAL', demo: 'DEMO', all: undefined };
export interface Filters { title: string; location: string; workplace: string; dataset: DatasetOption; market: string; sponsorship: string; source: string; freshness: string; page: number; limit: number }
const knownKeys = new Set(['title', 'location', 'workplace', 'dataset', 'market', 'sponsorship', 'source', 'freshness', 'page', 'limit', 'job']);

export function parseFilters(params: PageParams, now = new Date()) {
  for (const [key, value] of Object.entries(params)) if (!knownKeys.has(key) || Array.isArray(value)) throw new Error('Unsupported or repeated filter');
  const value = (key: string) => typeof params[key] === 'string' ? params[key].trim() : '';
  const freshness = value('freshness');
  if (freshness && !['1', '7', '30'].includes(freshness)) throw new Error('Invalid freshness window');
  const datasetValue = value('dataset') || 'real';
  if (!Object.hasOwn(datasetOptions, datasetValue)) throw new Error('Invalid dataset');
  const dataset = datasetValue as DatasetOption;
  const input: Record<string, string> = { page: value('page') || '1', limit: value('limit') || '6' };
  for (const key of ['title', 'location', 'workplace', 'market', 'sponsorship', 'source']) if (value(key)) input[key] = value(key);
  const datasetQuery = apiDataset[dataset];
  if (datasetQuery) input.dataset = datasetQuery;
  if (freshness) input.observedSince = new Date(now.getTime() - Number(freshness) * 86_400_000).toISOString();
  const query = jobsQuerySchema.parse(input);
  const selectedId = value('job');
  if (selectedId && !z.uuid().safeParse(selectedId).success) throw new Error('Invalid posting selection');
  const filters: Filters = { title: query.title ?? '', location: query.location ?? '', workplace: query.workplace?.join(',') ?? '', dataset, market: query.market ?? '', sponsorship: query.sponsorship ?? '', source: query.source ?? '', freshness, page: query.page, limit: query.limit };
  const sourcesQuery: SourcesQuery = datasetQuery ? { dataset: datasetQuery } : {};
  return { query, filters, selectedId, sourcesQuery };
}

export function jobsHref(filters: Filters, changes: Partial<Filters & { job: string }> = {}): string {
  const values = { ...filters, ...changes };
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value === '' || (key === 'page' && value === 1) || (key === 'limit' && value === 6) || (key === 'dataset' && value === 'real')) continue;
    params.set(key, String(value));
  }
  return params.size ? `/?${params}` : '/';
}

export function formatDate(value: string | null): string {
  return value ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(value)) : 'Not provided';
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
  return { EMPLOYER: 'Employer feed', PROVIDER_DEMO: 'Provider demo', SAMPLE: 'Sample data' }[source.purpose];
}
// Browse links from the sources view must land in a dataset that contains that source.
export function sourceBrowseHref(source: Pick<SourceStatus, 'id' | 'purpose'>): string {
  return `/?source=${encodeURIComponent(source.id)}${source.purpose === 'EMPLOYER' ? '' : '&dataset=demo'}`;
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
export function sourceHealth(source: SourceStatus) {
  if (!source.latestRun) return { label: 'Not run yet', tone: 'neutral' };
  if (source.latestRun.status === 'RUNNING') return { label: 'Collecting', tone: 'neutral' };
  if (source.latestRun.status === 'ABORTED') return { label: 'Collection interrupted', tone: 'caution' };
  if (source.latestRun.status === 'PARTIAL') return { label: 'Partial collection', tone: 'caution' };
  return { HEALTHY: { label: 'Last run succeeded', tone: 'positive' }, DEGRADED: { label: 'Needs attention', tone: 'caution' }, UNAVAILABLE: { label: 'Last run failed', tone: 'negative' }, UNKNOWN: { label: 'Unknown', tone: 'neutral' } }[source.health];
}
