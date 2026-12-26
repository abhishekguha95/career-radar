import type { NormalizedRecord } from '@career-radar/contracts';
import { getDomain } from 'tldts';

// D040: which company a posting belongs to, and when two postings are the same opening. Names alone never decide.

export interface CompanyIdentity {
  name: string;
  orgNumber: string | null;
  // Set only when the address can be the employer's own. A doubtful address is kept in unconfirmedDomain instead.
  domain: string | null;
  unconfirmedDomain: string | null;
  // "provider:name" of the employer's own job board, when a source links to one.
  board: string | null;
  evidenceUrl: string;
}

// Shared by unrelated employers, so never a company's own domain.
const sharedHosts = new Set([
  'teamtailor.com', 'varbi.com', 'ashbyhq.com', 'greenhouse.io', 'lever.co', 'smartrecruiters.com', 'reachmee.com', 'recruitee.com', 'workable.com',
  'myworkdayjobs.com', 'jobylon.com', 'recman.page', 'recman.no', 'recman.se', 'zerolime.se', 'ponty-system.se', 'aplitrak.com', 'powerinit.com', 'personio.com',
  'personio.de', 'bamboohr.com', 'breezy.hr', 'successfactors.com', 'successfactors.eu', 'icims.com', 'jobvite.com', 'intelliplan.eu', 'hr-manager.net',
  'linkedin.com', 'facebook.com', 'instagram.com', 'x.com', 'youtube.com', 'github.com', 'google.com', 'notion.site', 'bit.ly', 'arbetsformedlingen.se',
  'apple.com', 'ycombinator.com', 'workatastartup.com', 'wellfound.com', 'grnh.se', 'deel.com', 'gem.com', 'rippling.com', 'rippling-ats.com', 'pinpointhq.com', 'forms.gle', 'medium.com',
  'substack.com', 'youtu.be', 'twitter.com', 'notion.so', 'airtable.com', 'typeform.com', 'tally.so', 'crunchbase.com', 'techcrunch.com', 'wikipedia.org', 'discord.gg', 'calendly.com', 'cal.com',
]);

export function companyDomain(url: string | null): string | null {
  if (!url) return null;
  // Private suffixes keep "name.github.io" separate from every other site on github.io.
  const domain = getDomain(url, { allowPrivateDomains: true, validateHostname: true });
  const owner = getDomain(url);
  return domain && owner && !sharedHosts.has(domain) && !sharedHosts.has(owner) ? domain.toLowerCase() : null;
}

// A sole trader's organisation number is their personal identity number. Those start with a birth date, so the third
// digit is 0 or 1 (2 to 9 for legal entities). They are dropped before anything is stored.
export function swedishOrgNumber(value: string | null | undefined): string | null {
  const digits = value?.replace(/[\s-]/g, '') ?? '';
  return /^\d{2}[2-9]\d{7}$/.test(digits) ? digits : null;
}

const letters = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const generic = new Set(('ab aktiebolag aktiebolaget publ hb kb ltd limited inc llc gmbh as oy the and och i sverige sweden swedish svenska svensk stockholm goteborg malmo '
  + 'nordic nordics scandinavia europe international global group holding company consulting consultants consultancy konsult konsulter bemanning recruitment '
  + 'rekrytering staffing software technology technologies tech teknik system systems solutions services service digital data design development it lab labs bank '
  + 'code cloud interim innovation innovate security media studio studios partner partners engineering energy health').split(' '));

// An employer may list a client's site. The domain counts as its own only if it carries a distinctive part of the name.
export function domainMatchesName(domain: string, name: string): boolean {
  const host = domain.replace(/[^a-z0-9]/g, '');
  const words = letters(name).split(/[^a-z0-9]+/).filter(Boolean);
  if (words.some((word) => word.length >= 3 && !generic.has(word) && host.includes(word))) return true;
  const named = words.filter((word) => !['ab', 'aktiebolag', 'aktiebolaget', 'publ', 'the', 'and', 'och', 'i'].includes(word));
  const initials = named.map((word) => word[0]).join('');
  return (initials.length >= 3 && host.startsWith(initials)) || (named.length > 1 && host.includes(named.join('')))
    || (named.length > 1 && named[0]!.length + named[1]!.length >= 5 && host.includes(named[0]! + named[1]!));
}

// The job board an address belongs to. Only providers whose address carries the employer's own board name.
export function jobBoard(value: string | null): { provider: string; name: string } | null {
  if (!value || !URL.canParse(value)) return null;
  const url = new URL(value);
  const host = url.hostname.toLowerCase();
  const segment = (url.pathname.split('/')[1] ?? '').replaceAll('%20', ' ').toLowerCase();
  const provider = host === 'jobs.ashbyhq.com' ? 'ashby' : /^(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io$/.test(host) ? 'greenhouse'
    : /^jobs(?:\.eu)?\.lever\.co$/.test(host) ? 'lever' : host === 'apply.workable.com' ? 'workable' : null;
  const name = provider ? segment : /^([a-z\d-]+)(?:\.[a-z]{2})?\.teamtailor\.com$/.exec(host)?.[1] ?? '';
  if (!/^[a-z\d][a-z\d ._-]{0,99}$/.test(name) || ['embed', 'www', 'career', 'api', 'j'].includes(name)) return null;
  return { provider: provider ?? 'teamtailor', name };
}

const boardKey = (url: string) => { const board = jobBoard(url); return board && `${board.provider}:${board.name}`; };

// A hiring post has no registered number. Its company is known by its own site or its own board, each only when it
// carries the company's name: posts also link to customers, investors and press.
function hiringPostIdentity(record: NormalizedRecord): CompanyIdentity | null {
  const { links, sites } = record.raw as { links: string[]; sites: string[] };
  const name = record.job.employer;
  const urls = [...sites.map((site) => `https://${site}`), ...links, ...(/^[\w-]+(?:\.[\w-]+)+$/.test(name) ? [`https://${name}`] : [])];
  const domain = urls.map(companyDomain).find((value) => value !== null && domainMatchesName(value, name)) ?? null;
  const board = links.map(boardKey).find((value) => value !== null && domainMatchesName(value.slice(value.indexOf(':') + 1), name)) ?? null;
  return domain || board ? { name, orgNumber: null, domain, unconfirmedDomain: null, board, evidenceUrl: record.job.canonicalUrl } : null;
}

// A career site belongs to one company: its own domain points to it, or the provider gave it that name. The number
// comes from the public ad that led to the site.
function careerSiteIdentity(record: NormalizedRecord): CompanyIdentity | null {
  const { site, employer } = record.raw as { site: string; employer: { organization_number: string | null; ad_url: string | null } };
  const orgNumber = swedishOrgNumber(employer.organization_number);
  const domain = companyDomain(`https://${site}`);
  const board = boardKey(`https://${site}`);
  return orgNumber || domain || board
    ? { name: record.job.employer, orgNumber, domain, unconfirmedDomain: null, board, evidenceUrl: employer.ad_url ?? record.job.canonicalUrl } : null;
}

export function companyIdentity(record: NormalizedRecord): CompanyIdentity | null {
  if (record.provenance.mappingVersion.startsWith('teamtailor-')) return careerSiteIdentity(record);
  if (record.provenance.mappingVersion.startsWith('hackernews-')) return hiringPostIdentity(record);
  if (!record.provenance.mappingVersion.startsWith('jobtech-')) return null;
  const employer = record.raw.employer as { name: string; organization_number: string | null; url: string | null };
  const orgNumber = swedishOrgNumber(employer.organization_number);
  const domain = companyDomain(employer.url);
  const own = domain !== null && domainMatchesName(domain, employer.name);
  if (!orgNumber && !own) return null;
  return { name: employer.name, orgNumber, domain: own ? domain : null, unconfirmedDomain: own ? null : domain, board: null, evidenceUrl: record.job.canonicalUrl };
}

const tracking = /^(utm_.*|gh_src|lever-source.*|promotion|source|src|ref|referrer|trk|trid|oga|lang)$/i;
// Identifies one application page. Null for a homepage or general careers page, which several openings share.
export function applicationPage(value: string | null): string | null {
  if (!value || !URL.canParse(value)) return null;
  const url = new URL(value);
  const path = url.pathname.replace(/\/+$/, '').replace(/\/(?:apply|application|applications\/new|ansok)$/i, '');
  const query = [...url.searchParams].filter(([key]) => !tracking.test(key)).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  const specific = /\d/.test(path) || (path.split('/').at(-1)!.match(/-/g)?.length ?? 0) >= 2 || query.some(([, item]) => /\d/.test(item) || item.length >= 12);
  return specific ? `${url.hostname.replace(/^www\./, '').toLowerCase()}${path}${query.length ? `?${new URLSearchParams(query)}` : ''}` : null;
}

export interface Opening { id: string; title: string; employer: string; companyId: string | null; urls: (string | null)[] }
export type OpeningMatch = 'SAME' | 'POSSIBLE';
export const titleKey = (title: string) => letters(title).replace(/[^a-z0-9+#]+/g, ' ').trim();
const employerKey = (name: string) => `${letters(name).split(/[^a-z0-9]+/).filter((word) => word && !['ab', 'aktiebolag', 'publ'].includes(word)).join(' ')} `;
// "Harbor" on an employer feed and "Harbor Bank AB" in an ad may be one employer. Good enough for a flag, never for a merge.
function employersAlike(left: string, right: string): boolean {
  const [a, b] = [employerKey(left), employerKey(right)];
  return a.trim() !== '' && b.trim() !== '' && (a.startsWith(b) || b.startsWith(a));
}

// SAME needs the same application page and the same title: employers do link two different roles to one page.
// POSSIBLE is only a flag for a person. Postings are never merged; each keeps its own identity and history.
export function matchOpenings(left: Opening, right: Opening): OpeningMatch | null {
  const pages = new Set(left.urls.map(applicationPage).filter(Boolean));
  const samePage = right.urls.some((url) => pages.has(applicationPage(url)));
  const sameTitle = titleKey(left.title) === titleKey(right.title);
  if (samePage) return sameTitle ? 'SAME' : 'POSSIBLE';
  const sameCompany = left.companyId && right.companyId ? left.companyId === right.companyId : employersAlike(left.employer, right.employer);
  return sameTitle && sameCompany ? 'POSSIBLE' : null;
}

export interface Repeat { match: OpeningMatch; of: string; tracked: boolean }

// For each discovery opening, the employer-feed opening or earlier ad it repeats. Buckets avoid comparing every pair.
export function findRepeats(rows: (Opening & { discovery: boolean })[]): Map<string, Repeat> {
  const repeats = new Map<string, Repeat>();
  const buckets = new Map<string, (Opening & { discovery: boolean })[]>();
  // Employer feeds first, so an ad is compared with the employer's own copy before other ads.
  for (const row of [...rows].sort((a, b) => Number(a.discovery) - Number(b.discovery))) {
    const keys = [`title:${titleKey(row.title)}`, ...new Set(row.urls.map(applicationPage).filter((page) => page !== null).map((page) => `page:${page}`))];
    if (row.discovery) {
      const earlier = new Set(keys.flatMap((key) => buckets.get(key) ?? []));
      const matches = [...earlier].flatMap((other) => { const match = matchOpenings(other, row); return match ? [{ match, of: other.id, tracked: !other.discovery }] : []; });
      // A certain match beats a possible one; then the employer's own copy beats another ad.
      const best = matches.sort((a, b) => Number(b.match === 'SAME') - Number(a.match === 'SAME') || Number(b.tracked) - Number(a.tracked))[0];
      if (best) repeats.set(row.id, best);
    }
    for (const key of keys) buckets.set(key, [...buckets.get(key) ?? [], row]);
  }
  return repeats;
}

export function repeatedOpenings(rows: (Opening & { discovery: boolean })[]) {
  const counts = { trackedSame: 0, trackedPossible: 0, adSame: 0, adPossible: 0 };
  for (const { match, tracked } of findRepeats(rows).values()) counts[`${tracked ? 'tracked' : 'ad'}${match === 'SAME' ? 'Same' : 'Possible'}`]++;
  return counts;
}
