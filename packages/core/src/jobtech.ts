import { sourceConfigSchema } from '@career-radar/contracts';
import type { EmploymentType, NormalizedRecord, Provenance, SourceConfig, Workplace } from '@career-radar/contracts';
import { z } from 'zod';
import { SourceError } from './adapter.js';
import type { PostingAdapter, SourcePage } from './adapter.js';
import { swedishOrgNumber } from './company.js';
import { BoundedJsonClient } from './http.js';
import type { JsonHttpOptions } from './http.js';
import { sourceWebUrlSchema } from './text.js';

// JobTech JobSearch: the public API over the Swedish Public Employment Service's job board (D040).
export const JOBTECH_MAPPING_VERSION = 'jobtech-v1';
const PAGE_SIZE = 25;
// The API refuses offsets above 2,000, so one query can list at most 2,025 ads.
const MAX_LISTED = 2_025;
// Only the fields that are mapped below. Full records are twice the size, too slow at times for the request limit, and
// carry recruiters' contact fields, which are never wanted.
const FIELDS = 'total,hits{id,headline,webpage_url,publication_date,application_deadline,description{text},employer{name,organization_number,url},'
  + 'application_details{url},occupation,employment_type,duration,working_hours_type,workplace_model,workplace_address,workplace_addresses,must_have,nice_to_have}';
// Fixed queries only. A source names one of these; it never supplies request parameters.
const queries: Record<string, Record<string, string>> = {
  // Occupation group 2512, software and system developers, in all of Sweden.
  'software-sweden': { 'occupation-group': 'DJh5_yyF_hEM' },
};

const text = (max: number) => z.string().max(max).nullish();
const labelled = z.object({ label: text(300) }).nullish();
const address = z.object({ municipality: text(200), region: text(200), country: text(200) });
const requirements = z.object({
  skills: z.array(labelled).max(200).nullish(), languages: z.array(labelled).max(50).nullish(),
}).nullish();
const adSchema = z.object({
  id: z.string().regex(/^\d{1,20}$/),
  headline: z.string().trim().min(1).max(500),
  webpage_url: sourceWebUrlSchema,
  publication_date: z.string().max(40).nullish(),
  application_deadline: z.string().max(40).nullish(),
  description: z.object({ text: text(500_000) }).nullish(),
  employer: z.object({ name: z.string().trim().min(1).max(300), organization_number: text(40), url: text(4000) }),
  application_details: z.object({ url: text(4000) }).nullish(),
  occupation: labelled, employment_type: labelled, duration: labelled, working_hours_type: labelled, workplace_model: labelled,
  workplace_address: address.nullish(), workplace_addresses: z.array(address).max(200).nullish(),
  must_have: requirements, nice_to_have: requirements,
});
const envelopeSchema = z.object({
  total: z.object({ value: z.number().int().nonnegative() }), hits: z.array(z.unknown()).max(PAGE_SIZE),
});

const workplaces: Record<string, Workplace> = { 'Arbete på plats': 'ON_SITE', Hybridarbete: 'HYBRID', Distansarbete: 'REMOTE' };
const countries: Record<string, { code: string; name: string }> = {
  Sverige: { code: 'SE', name: 'Sweden' }, Danmark: { code: 'DK', name: 'Denmark' }, Norge: { code: 'NO', name: 'Norway' },
  Finland: { code: 'FI', name: 'Finland' }, Schweiz: { code: 'CH', name: 'Switzerland' },
};

// Recruiters' contact details are personal data and are never stored. Names in free text cannot be found reliably.
const personalPage = /(?:https?:\/\/)?(?:[a-z]+\.)?linkedin\.com\/in\/[^\s|)]*/gi;
export function redactContacts(value: string): string {
  return value.replace(personalPage, '[profile removed]')
    .replace(/[\p{L}\p{N}._%+-]+\s*[[({<]\s*(?:at|@)\s*[\])}>]\s*[\p{L}\p{N}-]+(?:\s*(?:\.|[[({<]\s*(?:dot|\.)\s*[\])}>])\s*[\p{L}\p{N}-]+)+/giu, '[email removed]')
    .replace(/[\p{L}\p{N}._%+-]+ at [\p{L}\p{N}-]+(?: dot [\p{L}\p{N}-]+)*? dot [a-z]{2,4}(?![\p{L}\p{N}])/giu, '[email removed]')
    .replace(/[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu, '[email removed]')
    .replace(/(?<![\d/=-]|\d\s)(?:\+|00)[1-9]\d{0,2}[\d\s()–-]{6,16}\d(?!\d)|(?<![\d/=.-]|\d\s)0[1-9]\d{0,2}[\s/–-]{0,3}\d[\d\s–-]{4,10}\d(?!\d)/g, '[phone removed]');
}

function webUrl(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed || /[\s@]|linkedin\.com\/in\//i.test(trimmed)) return null;
  const parsed = sourceWebUrlSchema.safeParse(/^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`);
  return parsed.success && new URL(parsed.data).hostname.includes('.') ? parsed.data : null;
}

// The API gives local Swedish times without an offset. Pick the offset that renders back to the same local time.
const localTime = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', dateStyle: 'short', timeStyle: 'medium' });
export function swedishTime(value: string | null | undefined): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(value)) return null;
  for (const offset of ['+02:00', '+01:00']) {
    const instant = new Date(`${value}${offset}`);
    if (!Number.isNaN(instant.getTime()) && localTime.format(instant) === value.replace('T', ' ')) return instant.toISOString();
  }
  return null;
}

function employmentType(item: z.infer<typeof adSchema>): EmploymentType {
  if (item.working_hours_type?.label === 'Deltid') return 'PART_TIME';
  if (item.employment_type?.label === 'Tidsbegränsad anställning') return 'TEMPORARY';
  return item.working_hours_type?.label === 'Heltid' ? 'FULL_TIME' : 'UNKNOWN';
}

function jobtechSource(source: SourceConfig): SourceConfig {
  const config = sourceConfigSchema.parse(source);
  if (config.provider !== 'JOBTECH') throw new SourceError('SOURCE_MISMATCH', 'JobTech requires a JobTech source');
  return config;
}

export function normalizeJobtech(raw: unknown, source: SourceConfig, provenance: Provenance): NormalizedRecord {
  jobtechSource(source);
  const parsed = adSchema.safeParse(raw);
  if (!parsed.success) throw new SourceError('MALFORMED_RECORD', 'Posting does not satisfy the JobTech mapping contract');
  const item = parsed.data;
  const places = [item.workplace_address, ...(item.workplace_addresses ?? [])].filter((value) => value != null);
  const place = (value: z.infer<typeof address>) => {
    const country = value.country ? countries[value.country]?.name ?? value.country : null;
    return [value.municipality || value.region, country].filter(Boolean).join(', ') || null;
  };
  const locations = [...new Set(places.map(place).filter((value): value is string => value !== null))];
  const codes = new Set(places.map((value) => value.country ? countries[value.country]?.code ?? null : null));
  const description = item.description?.text ? redactContacts(item.description.text).trim() || null : null;
  const title = redactContacts(item.headline);
  const applyUrl = webUrl(item.application_details?.url);
  const labels = (values: ({ label?: string | null | undefined } | null | undefined)[] | null | undefined) =>
    (values ?? []).map((value) => value?.label).filter((value): value is string => Boolean(value));
  const needs = (value: z.infer<typeof requirements>) => ({ skills: labels(value?.skills), languages: labels(value?.languages) });
  return {
    job: {
      // One source lists many employers, so the employer comes from the ad and not from the source configuration.
      externalId: item.id, employer: item.employer.name.slice(0, 200), title, description,
      location: locations[0] ?? null, allLocations: locations,
      country: codes.size === 1 ? [...codes][0]! : null,
      workplace: workplaces[item.workplace_model?.label ?? ''] ?? 'UNKNOWN', workplaceRaw: item.workplace_model?.label ?? null,
      employmentType: employmentType(item),
      employmentTypeRaw: [item.employment_type?.label, item.duration?.label, item.working_hours_type?.label].filter(Boolean).join(' · ') || null,
      canonicalUrl: item.webpage_url, applyUrl, postedAt: swedishTime(item.publication_date),
      // The feed's change timestamp also moves on edits to fields that are not stored, so it is not kept.
      sourceUpdatedAt: null,
    },
    // An allow-list, unlike the other adapters: the source record carries recruiter names, emails and phone numbers.
    raw: {
      id: item.id, headline: title, webpage_url: item.webpage_url,
      publication_date: item.publication_date ?? null, application_deadline: item.application_deadline ?? null,
      employer: { name: item.employer.name, organization_number: swedishOrgNumber(item.employer.organization_number), url: webUrl(item.employer.url) },
      application_url: applyUrl, occupation: item.occupation?.label ?? null,
      must_have: needs(item.must_have), nice_to_have: needs(item.nice_to_have),
    },
    provenance,
  };
}

export class JobtechAdapter implements PostingAdapter {
  private readonly client: BoundedJsonClient;
  private readonly now: () => Date;
  private readonly seen = new Set<string>();

  constructor(options: JsonHttpOptions = {}) {
    this.client = new BoundedJsonClient('JobTech', { userAgent: 'job-ad-reader/0.1', headers: { 'X-Fields': FIELDS }, ...options });
    this.now = options.now ?? (() => new Date());
  }

  normalize = normalizeJobtech;

  async fetchPage(source: SourceConfig, page: number): Promise<SourcePage> {
    const query = queries[jobtechSource(source).site];
    if (!query) throw new SourceError('SOURCE_NOT_FOUND', 'JobTech source is not one of the approved queries');
    if (!Number.isSafeInteger(page) || page < 0 || page > 99) throw new SourceError('PAGE_LIMIT', 'Page outside supported bounds');
    if (page * PAGE_SIZE >= MAX_LISTED) throw new SourceError('INCOMPLETE_ENUMERATION', 'JobTech lists more ads than one query can return');
    if (page === 0) this.seen.clear();
    const url = new URL('https://jobsearch.api.jobtechdev.se/search');
    url.search = new URLSearchParams({ ...query, sort: 'pubdate-desc', offset: String(page * PAGE_SIZE), limit: String(PAGE_SIZE) }).toString();
    const parsed = envelopeSchema.safeParse(await this.client.get(url));
    if (!parsed.success) throw new SourceError('MALFORMED_PAYLOAD', 'JobTech response does not satisfy the envelope contract');
    const { hits, total } = parsed.data;
    for (const [index, hit] of hits.entries()) {
      this.seen.add(hit && typeof hit === 'object' && 'id' in hit ? String(hit.id) : `page-${page}-${index}`);
    }
    // Ads published or removed while paging shift later pages. A short count then means some ads were skipped.
    if (!hits.length && this.seen.size < total.value) throw new SourceError('INCOMPLETE_ENUMERATION', 'JobTech pages did not cover every listed ad');
    return {
      items: hits, hasMore: this.seen.size < total.value,
      provenance: { requestUrl: url.toString(), observedAt: this.now().toISOString(), mappingVersion: JOBTECH_MAPPING_VERSION, mode: 'LIVE', page },
    };
  }
}

const swedishWords = new Set('och att det som för med på är av till vi du dig har kan inte eller den ett om hos våra din ditt vår samt'.split(' '));
const englishWords = new Set('the and to of with you we our are is for in your will as or on have be this that'.split(' '));

// The owner sees ads that seem to need Swedish, marked as such; they are never hidden. The reason is the evidence.
export function swedishLikelyNeeded(record: NormalizedRecord): string | null {
  const required = (record.raw.must_have as { languages?: unknown } | undefined)?.languages;
  if (Array.isArray(required) && required.includes('Svenska')) return 'Lists Swedish as a required language';
  const words = (record.job.description ?? '').toLowerCase().match(/\p{L}+/gu) ?? [];
  const swedish = words.filter((word) => swedishWords.has(word)).length;
  return swedish >= 5 && swedish > words.filter((word) => englishWords.has(word)).length ? 'The ad is written in Swedish' : null;
}
