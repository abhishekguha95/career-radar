import type { NormalizedRecord } from '@career-radar/contracts';
import { getDomain } from 'tldts';

// D040: which company a posting belongs to, and when two postings are the same opening. Names alone never decide.

export interface CompanyIdentity {
  name: string;
  orgNumber: string | null;
  // Set only when the address can be the employer's own. A doubtful address is kept in unconfirmedDomain instead.
  domain: string | null;
  unconfirmedDomain: string | null;
  evidenceUrl: string;
}

// Shared by unrelated employers, so never a company's own domain.
const sharedHosts = new Set([
  'teamtailor.com', 'varbi.com', 'ashbyhq.com', 'greenhouse.io', 'lever.co', 'smartrecruiters.com', 'reachmee.com', 'recruitee.com', 'workable.com',
  'myworkdayjobs.com', 'jobylon.com', 'recman.page', 'recman.no', 'recman.se', 'zerolime.se', 'ponty-system.se', 'aplitrak.com', 'powerinit.com', 'personio.com',
  'personio.de', 'bamboohr.com', 'breezy.hr', 'successfactors.com', 'successfactors.eu', 'icims.com', 'jobvite.com', 'intelliplan.eu', 'hr-manager.net',
  'linkedin.com', 'facebook.com', 'instagram.com', 'x.com', 'youtube.com', 'github.com', 'google.com', 'notion.site', 'bit.ly', 'arbetsformedlingen.se',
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

export function companyIdentity(record: NormalizedRecord): CompanyIdentity | null {
  if (!record.provenance.mappingVersion.startsWith('jobtech-')) return null;
  const employer = record.raw.employer as { name: string; organization_number: string | null; url: string | null };
  const orgNumber = swedishOrgNumber(employer.organization_number);
  const domain = companyDomain(employer.url);
  const own = domain !== null && domainMatchesName(domain, employer.name);
  if (!orgNumber && !own) return null;
  return { name: employer.name, orgNumber, domain: own ? domain : null, unconfirmedDomain: own ? null : domain, evidenceUrl: record.job.canonicalUrl };
}

const tracking = /^(utm_.*|gh_src|lever-source.*|source|src|ref|referrer|trk|trid|oga|lang)$/i;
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

// Counts discovery openings that repeat an employer feed's opening or an earlier ad. Buckets avoid comparing every pair.
export function repeatedOpenings(rows: (Opening & { discovery: boolean })[]) {
  const counts = { trackedSame: 0, trackedPossible: 0, adSame: 0, adPossible: 0 };
  const buckets = new Map<string, (Opening & { discovery: boolean })[]>();
  // Employer feeds first, so an ad is compared with the employer's own copy before other ads.
  for (const row of [...rows].sort((a, b) => Number(a.discovery) - Number(b.discovery))) {
    const keys = [`title:${titleKey(row.title)}`, ...new Set(row.urls.map(applicationPage).filter((page) => page !== null).map((page) => `page:${page}`))];
    if (row.discovery) {
      const earlier = new Set(keys.flatMap((key) => buckets.get(key) ?? []));
      const matches = [...earlier].map((other) => ({ tracked: !other.discovery, match: matchOpenings(other, row) }));
      const has = (tracked: boolean, match: OpeningMatch) => matches.some((item) => item.tracked === tracked && item.match === match);
      if (has(true, 'SAME')) counts.trackedSame++;
      else if (has(false, 'SAME')) counts.adSame++;
      else if (has(true, 'POSSIBLE')) counts.trackedPossible++;
      else if (has(false, 'POSSIBLE')) counts.adPossible++;
    }
    for (const key of keys) buckets.set(key, [...buckets.get(key) ?? [], row]);
  }
  return counts;
}
