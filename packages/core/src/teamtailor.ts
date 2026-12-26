import { Resolver } from 'node:dns/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { sourceConfigSchema } from '@career-radar/contracts';
import type { EmploymentType, NormalizedRecord, Provenance, SourceConfig } from '@career-radar/contracts';
import { z } from 'zod';
import { SourceError } from './adapter.js';
import type { PostingAdapter, SourcePage } from './adapter.js';
import { swedishOrgNumber } from './company.js';
import { softwareTitle } from './discovery.js';
import { BoundedJsonClient } from './http.js';
import type { JsonHttpOptions } from './http.js';
import { redactContacts } from './jobtech.js';
import { htmlToText, sourceWebUrlSchema } from './text.js';

// Teamtailor career sites (D040 step 3). Each company has its own site with a public feed of its open jobs.
export const TEAMTAILOR_MAPPING_VERSION = 'teamtailor-v1';
const PAGE_SIZE = 100;
const MAX_PAGES = 20;
// A company's own domain points here, or to a name of its own below it, such as "abc123.ext.teamtailor.com".
const dnsTarget = /^(?:[a-z\d-]+\.)?ext\.teamtailor\.com\.?$/i;
const FEED_PATH = '/jobs.json';
const DNS_ATTEMPTS = 3;
// The only DNS answers that mean "no such record". Anything else is a failed lookup, which says nothing about the site.
const noRecord = new Set(['ENODATA', 'ENOTFOUND']);
const notCareerSites = new Set(['www', 'app', 'api', 'docs', 'support', 'partner', 'ext', 'help']);

const isSubdomain = (host: string) => {
  const name = /^([a-z\d-]+)(?:\.[a-z]{2})?\.teamtailor\.com$/.exec(host)?.[1];
  return name !== undefined && !notCareerSites.has(name);
};

// A plain public host name: no address, port or single label.
export function careerSiteHost(value: string): string | null {
  const text = value.trim();
  const address = /^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`;
  if (!URL.canParse(address)) return null;
  const url = new URL(address);
  const host = url.hostname.toLowerCase();
  if (!['https:', 'http:'].includes(url.protocol) || url.port || url.username || url.password || host.length > 100) return null;
  if (!/^(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z]{2,24}$/.test(host)) return null;
  return host.endsWith('.teamtailor.com') && !isSubdomain(host) ? null : host;
}

// The career site behind an ad's application address. This only suggests a site; DNS must confirm it before any request.
export function careerSiteOf(applicationUrl: string | null | undefined): string | null {
  const host = applicationUrl && URL.canParse(applicationUrl) ? careerSiteHost(applicationUrl) : null;
  return host && (isSubdomain(host) || /\/jobs\/\d{6,8}-/.test(new URL(applicationUrl!).pathname)) ? host : null;
}

// robots.txt rules for a client without its own section. The longest matching rule wins, and Allow wins a tie.
export function robotsAllow(robots: string, path: string): boolean {
  let applies = false;
  let inRules = true;
  let best = { length: -1, allow: true };
  for (const line of robots.split(/\r?\n/)) {
    const [, field, value] = /^\s*([a-z-]+)\s*:\s*([^#]*?)\s*(?:#.*)?$/i.exec(line) ?? [];
    if (!field) continue;
    const key = field.toLowerCase();
    if (key === 'user-agent') {
      if (inRules) applies = false;
      inRules = false;
      applies ||= value === '*';
    } else if (key === 'allow' || key === 'disallow') {
      inRules = true;
      if (!applies || !value) continue;
      const pattern = value.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*+/g, '.*').replace(/\\\$$/, '$');
      const allow = key === 'allow';
      if (new RegExp(`^${pattern}`).test(path) && (value.length > best.length || (value.length === best.length && allow))) best = { length: value.length, allow };
    }
  }
  return best.allow;
}

const text = (max: number) => z.string().max(max).nullish();
const itemSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9-]{1,100}$/),
  title: z.string().trim().min(1).max(500),
  url: sourceWebUrlSchema,
  date_published: z.iso.datetime({ offset: true }).nullish(),
  content_html: text(500_000),
  _jobposting: z.object({
    employmentType: text(100), jobLocationType: text(100), validThrough: text(40),
    jobLocation: z.array(z.object({ address: z.object({ addressLocality: text(200), addressCountry: text(100) }).nullish() })).max(200).nullish(),
    applicantLocationRequirements: z.union([z.object({ name: text(200) }), z.array(z.object({ name: text(200) })).max(200)]).nullish(),
  }).nullish(),
  // Added by the adapter from the public ad that led to this site.
  _employer: z.object({ organization_number: text(40), ad_url: sourceWebUrlSchema.nullish() }).nullish(),
});
const feedSchema = z.object({
  version: z.string().startsWith('https://jsonfeed.org/version/'), title: z.string().trim().min(1).max(300),
  next_url: z.string().max(4000).nullish(), items: z.array(z.unknown()).max(PAGE_SIZE),
});
const employmentTypes: Record<string, EmploymentType> = {
  FULL_TIME: 'FULL_TIME', PART_TIME: 'PART_TIME', TEMPORARY: 'TEMPORARY', CONTRACTOR: 'CONTRACT', INTERN: 'INTERNSHIP',
};
const countryNames = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });

function teamtailorSource(source: SourceConfig): SourceConfig {
  const config = sourceConfigSchema.parse(source);
  if (config.provider !== 'TEAMTAILOR') throw new SourceError('SOURCE_MISMATCH', 'Teamtailor requires a Teamtailor source');
  return config;
}

export function normalizeTeamtailor(raw: unknown, source: SourceConfig, provenance: Provenance): NormalizedRecord {
  const config = teamtailorSource(source);
  const parsed = itemSchema.safeParse(raw);
  if (!parsed.success) throw new SourceError('MALFORMED_RECORD', 'Posting does not satisfy the Teamtailor mapping contract');
  const item = parsed.data;
  const posting = item._jobposting;
  const title = redactContacts(item.title);
  const places = (posting?.jobLocation ?? []).map((value) => value.address).filter((value) => value != null);
  const code = (value: string | null | undefined) => value && /^[A-Z]{2}$/.test(value) ? value : null;
  const remote = posting?.jobLocationType === 'TELECOMMUTE';
  const located = places.map(({ addressLocality, addressCountry }) => {
    const country = code(addressCountry) ? countryNames.of(addressCountry!) ?? addressCountry : addressCountry;
    return [addressLocality?.trim(), country].filter(Boolean).join(', ');
  }).filter(Boolean);
  // Where a remote worker may live, used only when the job has no place of its own.
  const residence = remote ? [posting?.applicantLocationRequirements ?? []].flat().map((value) => value.name?.trim()).filter((value): value is string => Boolean(value)) : [];
  const allLocations = [...new Set(located.length ? located : residence)];
  const codes = new Set(places.map((value) => code(value.addressCountry)));
  const deadline = posting?.validThrough && !Number.isNaN(Date.parse(posting.validThrough)) ? new Date(posting.validThrough).toISOString() : null;
  const employmentTypeRaw = posting?.employmentType ?? null;
  return {
    job: {
      externalId: item.id, employer: config.employer, title,
      description: item.content_html ? redactContacts(htmlToText(item.content_html)).trim() || null : null,
      location: allLocations[0] ?? null, allLocations, country: codes.size === 1 ? [...codes][0]! : null,
      workplace: remote ? 'REMOTE' : 'UNKNOWN', workplaceRaw: posting?.jobLocationType ?? null,
      employmentType: (employmentTypeRaw && Object.hasOwn(employmentTypes, employmentTypeRaw) ? employmentTypes[employmentTypeRaw] : undefined) ?? 'UNKNOWN', employmentTypeRaw,
      canonicalUrl: item.url, applyUrl: item.url,
      postedAt: item.date_published ? new Date(item.date_published).toISOString() : null, sourceUpdatedAt: null,
    },
    // An allow-list: the feed's own text can name recruiters and their contact details.
    raw: {
      id: item.id, title, url: item.url, site: config.site, application_deadline: deadline,
      employer: { name: config.employer, organization_number: swedishOrgNumber(item._employer?.organization_number), ad_url: item._employer?.ad_url ?? null },
    },
    provenance,
  };
}

export interface CareerSite { host: string; organizationNumber: string | null; adUrl: string | null }
export interface CareerSiteOptions extends JsonHttpOptions { resolveCname?: (host: string) => Promise<string[]> }
interface OpenSite { name: string; jobs: number; software: Record<string, unknown>[]; provenance: Provenance }

// Reads one career site. The host comes from outside, so it is checked first: a teamtailor.com name, or a domain whose
// DNS record points to Teamtailor. Only robots.txt and the job feed are requested, over HTTPS, and never a redirect.
export class TeamtailorAdapter implements PostingAdapter {
  private readonly client: BoundedJsonClient;
  private readonly now: () => Date;
  private readonly resolveCname: (host: string) => Promise<string[]>;
  private readonly sleep: (ms: number) => Promise<void>;
  private reading: Promise<OpenSite> | null = null;

  constructor(private readonly site: CareerSite, { resolveCname, ...options }: CareerSiteOptions = {}) {
    this.client = new BoundedJsonClient('Teamtailor', { userAgent: 'job-ad-reader/0.1', maxAttempts: 2, ...options });
    this.now = options.now ?? (() => new Date());
    this.sleep = options.sleep ?? ((ms) => delay(ms));
    const resolver = new Resolver({ timeout: 3000, tries: 2 });
    this.resolveCname = resolveCname ?? ((host) => resolver.resolveCname(host));
  }

  normalize = normalizeTeamtailor;

  // The site is read once, whether the caller looks first or collects at once.
  open(): Promise<OpenSite> {
    return this.reading ??= this.read();
  }

  private async lookUp(host: string): Promise<string[]> {
    for (let attempt = 1; ; attempt++) {
      try { return await this.resolveCname(host); }
      catch (error) {
        if (error instanceof Error && 'code' in error && noRecord.has(String(error.code))) return [];
        if (attempt === DNS_ATTEMPTS) throw new SourceError('DNS_FAILED', 'The domain could not be looked up');
        await this.sleep(1000 * attempt);
      }
    }
  }

  private async read(): Promise<OpenSite> {
    const { host } = this.site;
    if (careerSiteHost(host) !== host) throw new SourceError('NOT_TEAMTAILOR', 'Not a career site address');
    if (!isSubdomain(host)) {
      const names = await this.lookUp(host);
      if (!names.some((name) => dnsTarget.test(name))) throw new SourceError('NOT_TEAMTAILOR', 'The domain does not point to Teamtailor');
    }
    const robots = await this.client.getText(new URL(`https://${host}/robots.txt`)).catch((error: unknown) => {
      if (error instanceof SourceError && error.code === 'SOURCE_NOT_FOUND') return '';
      throw error;
    });
    if (!robotsAllow(robots, FEED_PATH)) throw new SourceError('ROBOTS_DISALLOWED', 'The site does not allow its job feed to be read');
    const url = new URL(`https://${host}${FEED_PATH}`);
    const items = new Map<string, unknown>();
    let name = '';
    for (let page = 1; ; page++) {
      if (page > MAX_PAGES) throw new SourceError('INCOMPLETE_ENUMERATION', 'The career site lists more jobs than supported');
      // The feed names its next page. That address is only a signal; the request is always built here.
      const parsed = feedSchema.safeParse(await this.client.get(page === 1 ? url : new URL(`?page=${page}&per_page=${PAGE_SIZE}`, url)));
      if (!parsed.success) throw new SourceError('MALFORMED_PAYLOAD', 'The response is not a Teamtailor job feed');
      const feed = parsed.data;
      name ||= feed.title;
      const before = items.size;
      for (const [index, item] of feed.items.entries()) items.set(item && typeof item === 'object' && 'id' in item ? String(item.id) : `page-${page}-${index}`, item);
      if (!feed.next_url) break;
      if (items.size === before) throw new SourceError('INCOMPLETE_ENUMERATION', 'The career site repeated a page');
    }
    const employer = { organization_number: this.site.organizationNumber, ad_url: this.site.adUrl };
    const software = [...items.values()].filter((item): item is Record<string, unknown> => item !== null && typeof item === 'object'
      && 'title' in item && typeof item.title === 'string' && softwareTitle(item.title)).map((item) => ({ ...item, _employer: employer }));
    return { name: name.slice(0, 200).trim(), jobs: items.size, software,
      provenance: { requestUrl: url.toString(), observedAt: this.now().toISOString(), mappingVersion: TEAMTAILOR_MAPPING_VERSION, mode: 'LIVE', page: 0 } };
  }

  async fetchPage(source: SourceConfig, page: number): Promise<SourcePage> {
    if (teamtailorSource(source).site !== this.site.host) throw new SourceError('SOURCE_MISMATCH', 'The source is another career site');
    if (page !== 0) throw new SourceError('PAGE_LIMIT', 'Page outside supported bounds');
    const { software, provenance } = await this.open();
    return { items: software, hasMore: false, provenance };
  }
}
