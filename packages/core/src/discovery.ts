import type { NormalizedRecord, SearchProfile } from '@career-radar/contracts';
import { findRepeats, jobBoard } from './company.js';
import type { Opening } from './company.js';
import { UNNAMED_ROLES } from './hackernews.js';
import { swedishLikelyNeeded, swedishTime } from './jobtech.js';
import { assessLocationMarket, marketOf } from './market.js';
import { roleFit, skillsMentioned, titleLanguage } from './shortlist.js';
import { assessEuropeSponsorship } from './sponsorship.js';

// D040 step 2: the discovery digest. Fixed rules only. Every level except UNKNOWN carries the sentence it came from.
export const DIGEST_RULES_VERSION = 'discovery-digest-v2';

export type Level = 'STRONG' | 'SOME' | 'UNKNOWN' | 'NEGATIVE';
export interface Signal { level: Level; quote: string | null; url: string | null }

const isHiringThread = (record: NormalizedRecord) => record.provenance.mappingVersion.startsWith('hackernews-');
const unknown: Signal = { level: 'UNKNOWN', quote: null, url: null };
const signal = (level: Level, quote: string, record: NormalizedRecord): Signal => ({ level, quote, url: record.job.canonicalUrl });
// Dots inside "Node.js" or "$1.5M" do not end a sentence.
const sentences = (text: string) => text.split(/\n|\||(?<=[.!?])\s+/).map((part) => part.replace(/\s+/g, ' ').trim()).filter(Boolean);

// Swedish job words, put into the English used by the title rules. "Systemutvecklare" is the ordinary Swedish title for
// a software engineer, and so are "Software Developer" and "System Developer" in this source.
const titleWords: [RegExp, string][] = [
  [/\b(?:praktikant|exjobb|examensarbete|extrajobb|sommarjobb|studentjobb)\w*/gi, 'intern'], [/\bjuniora\b/gi, 'junior'], [/\b(?:nyexaminerad|aspirant|talang)\w*/gi, 'graduate'],
  [/\bfront[- ]?end[- ]?utvecklare\b/gi, 'Frontend Engineer'], [/\bback[- ]?end[- ]?utvecklare\b/gi, 'Backend Engineer'],
  [/\bfull[- ]?stack[- ]?utvecklare\b/gi, 'Fullstack Engineer'], [/\b(?:app|mobil)[- ]?utvecklare\b/gi, 'Mobile Developer'],
  [/\b(ios|android)[- ]?utvecklare\b/gi, '$1 Developer'],
  [/\b(?:system|mjukvaru|programvaru)[- ]?(?:utvecklare|ingenjör(?:er)?)\b/gi, 'Software Engineer'], [/\bprogrammerare\b/gi, 'Software Engineer'],
  [/\bplattforms?[- ]?(?:ingenjör|utvecklare)\b/gi, 'Platform Engineer'], [/\binfrastruktur[- ]?ingenjör\b/gi, 'Infrastructure Engineer'],
  [/[- ]?utvecklare\b/gi, ' Developer'], [/[- ]?ingenjör(?:er)?\b/gi, ' Engineer'],
  [/\b(?:software|systems?) developers?\b/gi, 'Software Engineer'],
  [/\bengineers\b/gi, 'Engineer'], [/\bdevelopers\b/gi, 'Developer'], [/\barchitects\b/gi, 'Architect'],
];
// "Systemingenjör" is a systems engineer, often hardware. Only the software words above become "Software Engineer".
export function englishTitle(title: string): string {
  return titleWords.reduce((text, [pattern, value]) => text.replace(pattern, value), title.replace(/\bsystemingenjör(?:er)?\b/gi, 'Systems Engineer')).replace(/\s+/g, ' ').trim();
}

// Career sites list every kind of job. Only software titles are kept; the digest rules then choose among those.
const softwareWord = /(?<![\p{L}\d])(?:software|back[- ]?end|front[- ]?end|full[- ]?stack|platform|infrastructure|cloud|devops|devsecops|sre|reliability|data|database|machine learning|ml|ai|mobile|ios|android|webb?|security|embedded|firmware|api|integrations?|systems?|solutions?|applications?|java|kotlin|python|node(?:\.?js)?|typescript|javascript|react|angular|php|ruby|rust|go|golang|scala|elixir|c\+\+|c#|\.net|it)(?![\p{L}\d])/iu;
const engineeringWord = /\b(?:engineer|engineering|developer|architect|programmer|sre|devops|devsecops|tech(?:nical)? lead|technical staff)\b/i;
const otherTrade = /(?<!\p{L})(?:(?:cnc|plc|scada|sales|pre-?sales|mechanical|electrical)(?!\p{L})|business developer|(?:affärs|verksamhets|produktions|produkt)utvecklare)/iu;
export function softwareTitle(title: string): boolean {
  const english = englishTitle(title);
  return !otherTrade.test(title) && ((engineeringWord.test(english) && softwareWord.test(english)) || plainRole.test(english));
}

const plainRole = /^(?:(?:senior|staff|principal|lead|founding|experienced|erfaren|erfarna|sr\.?|mid|various|multiple|several|software) )*(?:engineers?|engineering|developers?|members? of technical staff|(?:engineering |software engineering )?(?:roles?|positions?))$/i;

// One hiring post can name several roles; it fits when one of them does. UNKNOWN: the post names no specific role.
export function openingFit(record: NormalizedRecord, profile: SearchProfile): { level: 'STRONG' | 'SOME' | 'UNKNOWN'; role: string } | null {
  const title = record.job.title;
  const post = isHiringThread(record);
  if (title === UNNAMED_ROLES) return { level: 'UNKNOWN', role: title };
  const roles = (post ? title.split(/[|,;&+→()]|\s\/\s|\band\b/) : [title]).map((role) => role.trim()).filter(Boolean);
  let best: { level: 'STRONG' | 'SOME' | 'UNKNOWN'; role: string } | null = null;
  for (const role of roles) {
    const english = englishTitle(role);
    // A bracketed focus belongs to its role: "Founding Engineer (Full-stack)" is a full-stack role.
    const focus = post && roles.length === 2 && title.includes(`${role} (`) ? englishTitle(title) : english;
    const fit = roleFit(focus, profile);
    if (fit === 'target') return { level: 'STRONG', role };
    if (fit === 'stretch') best = { level: 'SOME', role };
    else if (!best && focus === english && plainRole.test(english)) best = { level: 'UNKNOWN', role };
  }
  return best;
}

const support = String.raw`(?:sponsor(?:ship|s|ing)?|visa (?:sponsorship|support|assistance)|visas)\b`;
const permit = String.raw`(?:right to work|authori[sz]ed to work|work authori[sz]ation|work permit)\b`;
const refusal = [
  new RegExp(String.raw`\b(?:no|not|unable|cannot|can['’]?t|don['’]?t|won['’]?t|doesn['’]?t|without|unfortunately)\b[^.]{0,80}\b${support}`, 'i'),
  new RegExp(String.raw`\b${support}[^.]{0,60}\b(?:not|cannot|unavailable)\b`, 'i'),
  new RegExp(String.raw`\b(?:must|needs? to|required to|have to|should)\b[^.]{0,40}\b${permit}`, 'i'),
  new RegExp(String.raw`\b${permit}[^.]{0,40}\b(?:required|mandatory|necessary)\b`, 'i'),
  /\binte\b[^.]{0,40}\bvisumsponsring\b/i, /\barbetstillstånd\b[^.]{0,40}\b(?:krav|krävs|obligatoriskt)\b/i, /måste\b[^.]{0,60}\barbetstillstånd\b/i,
];
// Security-cleared roles need Swedish citizenship. "May apply to some positions" is not a statement about this one.
const citizenship = /\bsvenskt? medborgar(?:e|skap)\b|\b(?:Swedish|US|U\.S\.|EU) citizen(?:s|ship)?\b/i;
const conditional = /\b(?:kan|vissa|visst|en del|vanligtvis|förekommande|may|might|certain|some)\b/i;
const offer = /\bvisa (?:and relocation )?(?:sponsorship|support|assistance)\b|\bsponsor(?:s|ing)?\b[^.]{0,30}\bvisas?\b|\bvisumsponsring\b/i;
const hedge = /\b(?:possible|may|might|exceptional|case[- ]by[- ]case|depending|consider(?:ed)?)\b/i;

// What the ad itself says about sponsorship and who may be hired. Opposite statements in one ad leave the answer unknown.
export function sponsorshipSignal(record: NormalizedRecord): Signal {
  const stated = assessEuropeSponsorship(record);
  const found: { positive: Signal | null; negative: Signal | null } = { positive: null, negative: null };
  if (stated.result === 'NOT_OFFERED') found.negative = signal('NEGATIVE', stated.evidence[0]!.text, record);
  if (stated.result === 'OFFERED') found.positive = signal('STRONG', stated.evidence[0]!.text, record);
  if (stated.result === 'INDICATED') found.positive = signal('SOME', stated.evidence[0]!.text, record);
  const header = (record.raw.header as string[] | undefined) ?? [];
  for (const sentence of sentences(record.job.description ?? '')) {
    if (sentence.endsWith('?')) continue;
    if (refusal.some((pattern) => pattern.test(sentence)) || (citizenship.test(sentence) && !conditional.test(sentence))) found.negative ??= signal('NEGATIVE', sentence, record);
    // "If you need visa sponsorship, say so" is an instruction, not an offer.
    else if (offer.test(sentence) && !/^if\b/i.test(sentence)) found.positive ??= signal(hedge.test(sentence) ? 'SOME' : 'STRONG', sentence, record);
    // Hiring threads use a bare VISA tag in the header for "visa candidates welcome". It promises nothing in detail.
    else if (/^visas?\b/i.test(sentence) && header.includes(sentence)) found.positive ??= signal('SOME', sentence, record);
  }
  return found.positive && found.negative ? unknown : found.positive ?? found.negative ?? unknown;
}

const about = /\b(?:we|we['’](?:re|ve)|our|us|vi|vår|vårt|oss)\b/i;
const others = /\b(?:customers?|clients?|portfolio|towards?|help|kunder|kund)\b/i;
const healthRules: [Level, RegExp][] = [
  ['STRONG', /\bprofitable\b|\blönsam(?:t|ma)?\b/i], ['STRONG', /\bseries [c-f]\b/i], ['SOME', /\bseries [ab]\b/i],
  ['NEGATIVE', /\bpre-?seed\b|\bseed[- ](?:stage|round|funding|funded)\b|^seed$/i], ['SOME', /\braised\b[^.]{0,40}(?:[$€£]\s?\d|\d[\d.,]*\s?(?:million|m\b|mn\b|msek))/i],
];

// The company's own statement about money. Only the ad is read, so this is a claim and not a check of its accounts.
export function healthSignal(record: NormalizedRecord): Signal {
  const header = (record.raw.header as string[] | undefined) ?? [];
  const lines = sentences(record.job.description ?? '').filter((line) => (about.test(line) || header.includes(line)) && !others.test(line) && !/\bmore profitable\b/i.test(line));
  for (const [level, pattern] of healthRules) {
    const line = lines.find((value) => pattern.test(value));
    if (line) return signal(level, line, record);
  }
  // A current start-up programme batch or a founding role is a statement of an early stage.
  const year = new Date(record.provenance.observedAt).getUTCFullYear() % 100;
  const batch = header.join(' | ').match(/\bYC\s?[A-Z]'?(\d{2})\b/);
  if (batch && year - Number(batch[1]) <= 1) return signal('NEGATIVE', batch[0], record);
  const founding = header.find((part) => /\bfounding\b/i.test(part));
  return founding ? signal('NEGATIVE', founding, record) : unknown;
}

const clientWork = /(?<!\p{L})(?:hos|till|för|åt) (?:vår|en av våra) kund(?:er)?\b|\bvår kund (?:är|söker)\b|\bkonsult(?:uppdrag|bolag|företag|roll)\p{L}*|\bbemannings(?:företag|bolag|uppdrag)\p{L}*|\b(?:specialister på|både med|inom) bemanning\b|\brekryteringsföretag\b|\bsom konsult (?:på|hos|får|arbetar)\b|\bour client\b|\bon behalf of (?:our|a) client\b|\b(?:consulting|consultancy|staffing|recruitment) (?:firm|company|agency|assignment)\b|\bas a consultant\b/iu;
// Employers often ask recruiters and sellers not to call. That says the opposite of placing people with clients.
const noCallers = /undanb|avböj|\bvi ber\b|försäljnings|nej till|kontaktad|säljare|erbjudanden från|\bunsolicited\b|\bno (?:recruiters|agencies)\b/i;
const clientName = /\b(?:recruit(?:ment|ing)?|rekrytering|bemanning|staffing|konsult(?:er)?|consulting|consultants?|consultancy|talent|hr|interim|professionals)\b/i;

export interface OtherEmployer { kind: 'CLIENT_WORK' | 'PUBLIC_BODY'; quote: string; url: string }
// Employers outside the aim of finding product companies. They are listed separately, with the words that say so.
export const isOtherEmployer = (name: string, organizationNumber: string | null) => clientName.test(name) || Boolean(organizationNumber?.startsWith('2'));
export function otherEmployer(record: NormalizedRecord): OtherEmployer | null {
  const url = record.job.canonicalUrl;
  const { employer, title, description } = record.job;
  // The first digit of a Swedish organisation number is the kind of body: 2 is the state, regions and municipalities.
  const number = (record.raw.employer as { organization_number?: string | null } | undefined)?.organization_number;
  if (number?.startsWith('2')) return { kind: 'PUBLIC_BODY', quote: `Organisation number ${number}`, url };
  const line = clientName.test(employer) ? employer : sentences(`${title}\n${description ?? ''}`).find((part) => clientWork.test(part) && !noCallers.test(part));
  return line ? { kind: 'CLIENT_WORK', quote: line, url } : null;
}

// Municipalities of Stockholm County.
const stockholm = /\b(?:Stockholm|Solna|Sundbyberg|Nacka|Huddinge|Järfälla|Lidingö|Danderyd|Täby|Sollentuna|Upplands Väsby|Sigtuna|Södertälje|Botkyrka|Haninge|Tyresö|Värmdö|Vallentuna|Österåker|Norrtälje|Nynäshamn|Salem|Ekerö|Upplands-Bro|Vaxholm|Nykvarn)\b/;

function locationSignal(record: NormalizedRecord): Signal & { stockholm: boolean; outside: boolean } {
  const { countries, markets } = assessLocationMarket(record);
  const text = record.job.location;
  const inStockholm = record.job.allLocations.some((place) => stockholm.test(place));
  if (!text || !markets.length) return { ...unknown, stockholm: false, outside: false };
  if (countries.includes('SE')) return { ...signal('STRONG', text, record), stockholm: inStockholm, outside: false };
  const europe = markets.includes('EUROPE') || countries.some((code) => marketOf(code) === 'EUROPE');
  return { ...signal(europe ? 'SOME' : 'NEGATIVE', text, record), stockholm: false, outside: !europe };
}

// One stored discovery posting, as read from the database.
export interface DigestInput {
  id: string; record: NormalizedRecord; companyId: string | null; companyName: string | null;
  // Listed in an earlier digest.
  reported: boolean;
  // Still listed by its source in the latest complete collection.
  current: boolean;
}
export type LeftOut = 'title' | 'outsideEurope' | 'unclear' | 'noSponsorship' | 'jvmWithoutSponsorship' | 'expired' | 'repeated';

export interface DigestOpening {
  id: string; title: string; role: string; url: string; postedAt: string | null; location: Signal & { stockholm: boolean }; fit: Signal;
  sponsorship: Signal; skills: string[]; swedish: string | null; mayRepeat: { title: string; employer: string; tracked: boolean } | null;
}
export interface DigestCompany {
  key: string; name: string; isNew: boolean; identified: boolean; health: Signal; sponsorship: Signal; other: OtherEmployer | null;
  board: { provider: string; name: string } | null; openings: DigestOpening[];
}
export interface Digest { companies: DigestCompany[]; leftOut: Record<LeftOut, number>; considered: number }

const rank: Record<Level, number> = { STRONG: 3, SOME: 2, UNKNOWN: 1, NEGATIVE: 0 };
const compare = (left: number[], right: number[]) => { const index = left.findIndex((value, at) => value !== right[at]); return index < 0 ? 0 : right[index]! - left[index]!; };
const posted = (opening: DigestOpening) => opening.postedAt ? Date.parse(opening.postedAt) : 0;
const openingRank = (opening: DigestOpening) => [rank[opening.location.level], rank[opening.fit.level], rank[opening.sponsorship.level], Number(!opening.swedish), Number(opening.location.stockholm), posted(opening)];
// Sweden first, then fit, sponsorship and stability, each compared in turn. There is no combined score. Among equals,
// ads that do not seem to need Swedish come first.
const companyRank = (company: DigestCompany) => {
  const [location, fit, , english, inStockholm, date] = openingRank(company.openings[0]!);
  return [Number(!company.other), location!, fit!, rank[company.sponsorship.level], rank[company.health.level], english!, inStockholm!, date!];
};
const strongest = (signals: Signal[]) => [...signals].sort((a, b) => Number(b.level !== 'UNKNOWN') - Number(a.level !== 'UNKNOWN') || rank[b.level] - rank[a.level])[0] ?? unknown;

// Chooses the openings not reported before, and says how many were left out and why.
export function buildDigest(inputs: DigestInput[], tracked: Opening[], profile: SearchProfile, now: Date): Digest {
  const leftOut: Record<LeftOut, number> = { title: 0, outsideEurope: 0, unclear: 0, noSponsorship: 0, jvmWithoutSponsorship: 0, expired: 0, repeated: 0 };
  // A post without a known company stands alone: several anonymous posts call themselves "Stealth" or "Confidential".
  const keyOf = (input: DigestInput) => input.companyId ?? `posting:${input.id}`;
  const asOpening = (input: DigestInput) => ({ id: input.id, title: input.record.job.title, employer: input.record.job.employer, companyId: input.companyId,
    urls: [input.record.job.canonicalUrl, input.record.job.applyUrl], discovery: true });
  const chosen: { input: DigestInput; opening: DigestOpening }[] = [];
  const fresh = inputs.filter((input) => !input.reported && input.current);
  for (const input of fresh) {
    const { record } = input;
    const fit = openingFit(record, profile);
    if (!fit) { leftOut.title++; continue; }
    const deadline = record.raw.application_deadline;
    const closes = typeof deadline === 'string' ? swedishTime(deadline) ?? deadline : null;
    if (closes && Date.parse(closes) < now.getTime()) { leftOut.expired++; continue; }
    const location = locationSignal(record);
    if (location.outside) { leftOut.outsideEurope++; continue; }
    if (location.level === 'UNKNOWN' && fit.level === 'UNKNOWN') { leftOut.unclear++; continue; }
    const sponsorship = sponsorshipSignal(record);
    // The same owner rules as Europe matches: no refusals, and Java or Kotlin roles only with visa support.
    if (sponsorship.level === 'NEGATIVE') { leftOut.noSponsorship++; continue; }
    if (titleLanguage(record.job.title) === 'JVM' && sponsorship.level === 'UNKNOWN') { leftOut.jvmWithoutSponsorship++; continue; }
    chosen.push({ input, opening: {
      id: input.id, title: record.job.title, role: fit.role, url: record.job.canonicalUrl, postedAt: record.job.postedAt, location,
      fit: fit.level === 'UNKNOWN' ? unknown : signal(fit.level, fit.role, record), sponsorship,
      skills: skillsMentioned(record.job.description ?? '', profile.candidate.skills.strongProduction), swedish: swedishLikelyNeeded(record), mayRepeat: null,
    } });
  }
  // Compared only with what the owner can already see: tracked feeds, earlier digests and this one.
  const newestFirst = [...chosen].sort((a, b) => posted(b.opening) - posted(a.opening)).map((item) => item.input);
  const seen = [...inputs.filter((input) => input.reported), ...newestFirst];
  const compared = seen.map(asOpening);
  const source = new Map(seen.map((input) => [input.id, input]));
  // A company posts the same roles in each monthly thread. That is one opening, although each post has its own page.
  // Without a known company, only an identical header counts.
  const monthly = (input: DigestInput, of: string) => {
    const other = source.get(of);
    if (!other || !isHiringThread(input.record) || !isHiringThread(other.record) || other.record.raw.thread === input.record.raw.thread) return false;
    const sameHeader = JSON.stringify(other.record.raw.header) === JSON.stringify(input.record.raw.header);
    return sameHeader || (input.companyId !== null && other.companyId === input.companyId && other.record.job.title === input.record.job.title);
  };
  const repeats = findRepeats([...tracked.map((row) => ({ ...row, discovery: false })), ...compared]);
  const byId = new Map([...tracked, ...compared].map((row) => [row.id, row]));
  const evidence = new Map<string, DigestInput[]>();
  for (const input of inputs) evidence.set(keyOf(input), [...evidence.get(keyOf(input)) ?? [], input]);
  const companies = new Map<string, DigestCompany>();
  for (const { input, opening } of chosen) {
    const repeat = repeats.get(input.id);
    if (repeat && (repeat.match === 'SAME' || monthly(input, repeat.of))) { leftOut.repeated++; continue; }
    const other = repeat && byId.get(repeat.of);
    if (other) opening.mayRepeat = { title: other.title, employer: other.employer, tracked: repeat.tracked };
    const key = keyOf(input);
    let company = companies.get(key);
    if (!company) {
      const ads = evidence.get(key)!;
      company = { key, name: input.companyName ?? input.record.job.employer, isNew: !ads.some((ad) => ad.reported), identified: input.companyId !== null,
        health: strongest(ads.map((ad) => healthSignal(ad.record))), sponsorship: strongest(ads.map((ad) => sponsorshipSignal(ad.record))),
        other: ads.map((ad) => otherEmployer(ad.record)).find((item) => item !== null) ?? null,
        board: ads.map((ad) => jobBoard(ad.record.job.applyUrl)).find((board) => board !== null) ?? null, openings: [] };
      companies.set(key, company);
    }
    company.openings.push(opening);
  }
  const ordered = [...companies.values()];
  for (const company of ordered) company.openings.sort((a, b) => compare(openingRank(a), openingRank(b)));
  return { companies: ordered.sort((a, b) => compare(companyRank(a), companyRank(b)) || (a.name < b.name ? -1 : 1)), leftOut, considered: fresh.length };
}

// "detail" replaces the usual wording where one line stands for many sources.
export interface SourceStatus { name: string; status: string; lastSuccessAt: string | null; detail?: string }
const DETAILED = 15;
const boardNames: Record<string, string> = { ashby: 'Ashby', greenhouse: 'Greenhouse', lever: 'Lever', workable: 'Workable', teamtailor: 'Teamtailor' };

// Ad text is untrusted: it must not be able to add links, headings or markup to the digest.
const plain = (value: string, max = 160) => {
  const text = value.replace(/[\s\p{Cc}\p{Cf}]+/gu, ' ').trim();
  return (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text).replace(/[\\`*_[\]<>#|~]/g, '\\$&').replace(/https?:\/\//gi, '');
};
const link = (label: string, url: string) => `[${plain(label, 110)}](<${new URL(url).href.replace(/[<>]/g, encodeURIComponent)}>)`;
const day = (value: string | Date) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(value));
const quoted = (item: Signal) => `“${plain(item.quote!)}” (${link('source', item.url!)})`;
const mostly = (company: DigestCompany) => company.openings[0]!;

// One line, built only from signals that have evidence.
export function whyItFits(company: DigestCompany): string {
  const { location, fit } = mostly(company);
  return [
    location.level === 'STRONG' ? location.stockholm ? 'in the Stockholm area' : 'in Sweden' : location.level === 'SOME' ? 'elsewhere in Europe' : 'location not clear',
    fit.level === 'STRONG' ? 'title matches your target roles' : fit.level === 'SOME' ? 'title matches your stretch roles' : 'no specific role named, so read the post',
    ...(company.sponsorship.level === 'STRONG' ? ['says it sponsors visas'] : company.sponsorship.level === 'SOME' ? ['hints at visa support'] : []),
    ...(company.health.level === 'STRONG' ? ['says it is profitable or well funded'] : company.health.level === 'SOME' ? ['says it has raised money'] : []),
  ].join('; ').replace(/^./, (first) => first.toUpperCase());
}

function cautions(company: DigestCompany): string[] {
  return [
    ...(company.sponsorship.level === 'NEGATIVE' ? [`Another ad from this company rules out sponsorship or needs citizenship: ${quoted(company.sponsorship)}`] : []),
    ...(company.health.level === 'NEGATIVE' ? [`Early stage${['STRONG', 'SOME'].includes(company.sponsorship.level) ? '' : ', and nothing about sponsorship: risky for a first move'}: ${quoted(company.health)}`] : []),
    ...(company.identified ? [] : ['The post names no website or job board that could confirm which company this is']),
  ];
}

function openingLine(opening: DigestOpening): string {
  return [link(opening.title, opening.url), opening.location.quote ? plain(opening.location.quote, 80) : 'location not clear', opening.postedAt ? `posted ${day(opening.postedAt)}` : 'posting date unknown',
    ...(opening.swedish ? ['Swedish likely needed'] : []),
    ...(opening.mayRepeat ? [`may repeat “${plain(opening.mayRepeat.title, 80)}” at ${plain(opening.mayRepeat.employer, 60)}${opening.mayRepeat.tracked ? ', which you already track' : ''}`] : [])].join(' · ');
}

function detailed(company: DigestCompany, index: number): string[] {
  const skills = [...new Set(company.openings.flatMap((opening) => opening.skills))];
  return [`### ${index}. ${plain(company.name)}`, '', `**Why it fits:** ${whyItFits(company)}.`, '',
    ...company.openings.map((opening) => `- ${openingLine(opening)}`),
    `- Sponsorship: ${['STRONG', 'SOME'].includes(company.sponsorship.level) ? quoted(company.sponsorship) : 'not stated'}`,
    `- Company health: ${['STRONG', 'SOME'].includes(company.health.level) ? quoted(company.health) : company.health.level === 'NEGATIVE' ? 'see below' : 'not stated'}`,
    `- Your skills named: ${skills.length ? skills.map((skill) => plain(skill)).join(', ') : 'none'}`,
    ...(company.board ? [`- Job board: ${boardNames[company.board.provider]}, \`${company.board.name}\``] : []),
    ...cautions(company).map((text) => `- **Check:** ${text}`), ''];
}

function brief(company: DigestCompany): string[] {
  const known = [company.sponsorship, company.health].filter((item) => item.level === 'STRONG' || item.level === 'SOME').map(quoted);
  return [`- **${plain(company.name)}** · ${whyItFits(company)}${known.length ? `. ${known.join(' ')}` : ''}${company.other ? `. ${company.other.kind === 'PUBLIC_BODY' ? 'Public body' : 'Places people with clients'}: “${plain(company.other.quote, 100)}”` : ''}`,
    ...company.openings.map((opening) => `  - ${openingLine(opening)}`), ...cautions(company).map((text) => `  - Check: ${text}`)];
}

const leftOutText: Record<LeftOut, string> = {
  title: 'title outside your target and stretch roles', outsideEurope: 'outside Europe', unclear: 'neither a role nor a place could be read',
  noSponsorship: 'refuses sponsorship, or needs existing work rights or citizenship', jvmWithoutSponsorship: 'Java or Kotlin role without stated visa support',
  expired: 'application deadline has passed', repeated: 'same opening as one already listed or tracked',
};

export function renderDigest(digest: Digest, sources: SourceStatus[], now: Date, first: boolean): string {
  const main = digest.companies.filter((company) => !company.other && mostly(company).location.level !== 'UNKNOWN');
  const unclear = digest.companies.filter((company) => !company.other && mostly(company).location.level === 'UNKNOWN');
  const other = digest.companies.filter((company) => company.other);
  const openings = digest.companies.reduce((sum, company) => sum + company.openings.length, 0);
  const section = (title: string, companies: DigestCompany[]) => companies.length ? [`## ${title} (${companies.length})`, '', ...companies.flatMap(brief), ''] : [];
  return [`# Company discovery digest, ${day(now)}`, '',
    `${openings} ${openings === 1 ? 'opening' : 'openings'} at ${digest.companies.length} ${digest.companies.length === 1 ? 'company' : 'companies'}${first ? '. This is the first digest, so it covers everything collected so far' : `, ${digest.companies.filter((company) => company.isNew).length} of them not seen in an earlier digest`}. Each opening is reported once.`, '',
    ...sources.map((source) => `- ${plain(source.name)}: ${source.detail ? plain(source.detail) : source.status === 'SUCCEEDED' ? 'collected in full' : `**latest collection was not complete (${source.status.toLowerCase()})**, so some openings may be missing`}${source.lastSuccessAt && !source.detail ? `, last full collection ${day(source.lastSuccessAt)}` : ''}`), '',
    'Order: Sweden first, then title fit, stated sponsorship and stated company health. Among equals, ads that need Swedish come later. Quotes are the company’s own words and have not been checked. “Not stated” means unknown, not no.', '',
    ...(main.length ? ['## Start here', '', ...main.slice(0, DETAILED).flatMap((company, index) => detailed(company, index + 1))] : []),
    ...section('More companies', main.slice(DETAILED)), ...section('Location not clear', unclear), ...section('Consultancies, recruiters and public bodies', other),
    '## Left out', '', ...Object.entries(digest.leftOut).filter(([, count]) => count).map(([reason, count]) => `- ${count}: ${leftOutText[reason as LeftOut]}`), ''].join('\n');
}
