import type { SearchProfile } from '@career-radar/contracts';

export const matcherVersion = 'europe-title-skills-v6';

export interface TrialCandidate {
  id: string;
  snapshotId: string;
  employer: string;
  title: string;
  description: string | null;
  countries: string[];
  indiaRemote: string | null;
  sponsorship: string | null;
  // Source-supplied posting date (ISO text) when the provider gives one; first observation otherwise.
  postedAt?: string | null;
  firstSeenAt?: Date | string | null;
  // Card facts only; matching does not use them.
  allLocations?: string[];
  workplace?: 'REMOTE' | 'HYBRID' | 'ON_SITE' | 'UNKNOWN';
  sponsorshipEvidence?: { text: string }[] | null;
}

function words(text: string): string {
  return ' ' + text.toLowerCase().replace(/back[- ]end/g, 'backend').replace(/front[- ]end/g, 'frontend')
    .replace(/full[- ]stack/g, 'fullstack').replace(/[^a-z0-9+#]+/g, ' ').trim() + ' ';
}

function mentions(text: string, phrase: string): boolean {
  const needle = words(phrase);
  return needle.trim().length > 0 && text.includes(needle);
}

// Skill names that are also ordinary English words count only in their technical spelling.
// Observed in stored Europe postings: "go beyond", "Go-to-market", "go-live", "the rest of", "express interest".
const technicalSpelling: Record<string, RegExp> = {
  go: /\bGolang\b|\bGo\b(?!-[Tt]o-|-[Ll]ive\b|[ -](?:[Bb]eyond|[Aa]bove)\b)/,
  rest: /\bREST(?:ful)?\b/,
  // "Express.js", or "Express" inside a list of technologies, but not "Express interest" or "American Express".
  express: /\bExpress\.?js\b|(?<!American )\bExpress\b(?=\s*[,/)])|(?<=[,/(]\s*)\bExpress\b/i,
  ai: /\bAI\b/,
};

// The skills a description names. It is normalized once, not once per skill: descriptions run to thousands of words.
export function skillsMentioned(description: string, skills: readonly string[]): string[] {
  let normalized: string | undefined;
  return skills.filter(skill => {
    const pattern = technicalSpelling[skill.trim().toLowerCase()];
    if (pattern) return pattern.test(description);
    normalized ??= words(description);
    return mentions(normalized, skill);
  });
}

export function skillMentioned(description: string, skill: string): boolean {
  return skillsMentioned(description, [skill]).length > 0;
}

const roleFamilies = ['backend', 'platform', 'distributed systems', 'infrastructure', 'site reliability', 'software engineer', 'software development engineer'];
// Owner rules in LABELING: junior and graduate roles, frontend, full-stack and mobile (iOS, Android) roles are poor fits.
// Seniority, frontend and full-stack words exclude wherever they appear in the title.
const excludedTitle = /\b(intern|internship|junior|graduate|grad|grads|apprentice|trainee|frontend|fullstack)\b/;
// Management, sales and recruiting exclude only when they name the role ("Engineering Manager", "Sales Engineer"),
// not a team or product after a separator ("Backend Engineer - Sales Platform").
const nonEngineeringRole = /\b(manager|director|sales|recruiter)\b/;
// Mobile platforms exclude a mobile role ("Senior iOS Engineer", "Software Engineer, Android"), but not backend work for a
// mobile product: a role naming backend ("Mobile Backend Engineer") or a server-side role with a mobile team or product
// ("Backend Engineer - Mobile Banking", "Platform Engineer, Mobile Payments").
const mobileRole = /\b(mobile|ios|android)\b/;
const serverSide = /\b(backend|platform|infrastructure|site reliability|sre|distributed systems)\b/;
// Owner rule in LABELING: C#- and C++-primary roles are "Not for me".
const excludedLanguage = /(?:^|[^A-Za-z0-9])(?:C#|C\+\+|\.NET)(?![A-Za-z0-9])/i;

// A title that names its language. Owner rule in LABELING: a Go role is at best "Worth checking" and usually a stretch;
// a Java/Kotlin role stays in play only with an enabler such as credible visa support.
export function titleLanguage(title: string): 'GO' | 'JVM' | null {
  if (technicalSpelling.go!.test(title)) return 'GO';
  if (/\b(?:Java|Kotlin)\b/i.test(title)) return 'JVM';
  return null;
}

// The words before a separator name the role; later parts name the team, place or product ("Data Engineer - Platform").
function titleHead(title: string): string {
  return title.split(/\s[-–—|]\s|[,(|:]/)[0] ?? title;
}

export function roleFit(title: string, profile: SearchProfile): 'target' | 'stretch' | null {
  const text = words(title);
  const role = titleHead(title);
  const head = words(role);
  const qualifier = words(title.slice(role.length));
  if (excludedTitle.test(text) || excludedLanguage.test(title) || nonEngineeringRole.test(head)) return null;
  if (mobileRole.test(head) && !/ backend /.test(head)) return null;
  if (mobileRole.test(qualifier) && !serverSide.test(head) && !/ backend /.test(qualifier)) return null;
  const engineeringTitle = /\b(engineer|developer|architect|sre)\b/.test(head);
  const specialized = engineeringTitle ? roleFamilies.filter(family => mentions(head, family)) : [];
  const matches = (roles: string[]) => roles.some(role => mentions(text, role) ||
    specialized.some(family => mentions(words(role), family)));
  const target = matches(profile.sharedSearch.targetRoles);
  const stretch = matches(profile.sharedSearch.stretchRoles);
  if (!target && !stretch) return null;
  // Owner rule in LABELING: Staff is a goal, not a current claim.
  if (!target || /\b(staff|principal|lead)\b/.test(text) || titleLanguage(title)) return 'stretch';
  return 'target';
}

// D043: located in India, or a posting that says people in India can do the job remotely. "Remote" alone is not enough.
export function openFromIndia({ countries, indiaRemote }: Pick<TrialCandidate, 'countries' | 'indiaRemote'>): boolean {
  return countries.includes('IN') || indiaRemote === 'ELIGIBLE';
}

// D032 measures title coverage, independently of Europe eligibility, ranking and trial membership.
export function indiaCoverageBy<T extends Pick<TrialCandidate, 'title' | 'countries' | 'indiaRemote'>>(
  candidates: readonly T[], profile: SearchProfile, keyOf: (candidate: T) => string,
) {
  const empty = () => ({ current: 0, locatedOrExplicitRemote: 0, explicitRemote: 0, targetOrStretchTitle: 0, target: 0, stretch: 0 });
  const totals = empty();
  const groups = new Map<string, typeof totals>();
  for (const row of candidates) {
    const key = keyOf(row);
    const counts = groups.get(key) ?? empty();
    groups.set(key, counts);
    const remote = row.indiaRemote === 'ELIGIBLE';
    const inPool = openFromIndia(row);
    const fit = inPool ? roleFit(row.title, profile) : null;
    for (const bucket of [counts, totals]) {
      bucket.current++;
      if (inPool) bucket.locatedOrExplicitRemote++;
      if (remote) bucket.explicitRemote++;
      if (fit) {
        bucket[fit]++;
        bucket.targetOrStretchTitle++;
      }
    }
  }
  return { totals, groups, empty };
}

export function europeTier(candidate: TrialCandidate, profile: SearchProfile): number {
  return profile.tracks.europeRelocation.countryPriorityTiers.findIndex(tier => tier.some(code => candidate.countries.includes(code)));
}

export function assessEuropeCandidate(candidate: TrialCandidate, profile: SearchProfile) {
  const tier = europeTier(candidate, profile);
  const role = roleFit(candidate.title, profile);
  const support = candidate.sponsorship ?? 'UNKNOWN';
  if (tier < 0 || !role || support === 'NOT_OFFERED') return null;
  if (titleLanguage(candidate.title) === 'JVM' && support !== 'OFFERED' && support !== 'INDICATED') return null;
  const description = candidate.description ?? '';
  const skills = skillsMentioned(description, profile.candidate.skills.strongProduction);
  const growth = skillsMentioned(description, [...profile.candidate.skills.developing, ...profile.candidate.skills.learningOrPortfolio]);
  const reasons = [
    `Title matches a ${role} role family: ${candidate.title}`,
    skills.length ? `Production skills mentioned: ${skills.join(', ')}` : 'Production skill overlap needs verification.',
    growth.length ? `Growth interests mentioned: ${growth.join(', ')}` : 'Career-growth scope needs verification.',
    `Destination preference tier ${tier + 1}. Role-specific sponsorship statement: ${support}.`,
    'Verify employment route, hiring from India, language, work model and actual responsibilities.',
  ];
  // Compare independent signals lexicographically. A longer list of keywords cannot outweigh role fit.
  const priority = [role === 'target' ? 1 : 0, skills.length >= profile.briefing.minimumConcreteTechnicalMatches ? 1 : 0,
    support === 'OFFERED' ? 2 : support === 'INDICATED' ? 1 : 0, -tier, Math.min(skills.length, 4), growth.length ? 1 : 0];
  return { reasons, priority };
}

function recency(candidate: TrialCandidate): number {
  const posted = candidate.postedAt ? Date.parse(candidate.postedAt) : Number.NaN;
  if (Number.isFinite(posted)) return posted;
  const seen = candidate.firstSeenAt ? new Date(candidate.firstSeenAt).getTime() : Number.NaN;
  return Number.isFinite(seen) ? seen : 0;
}

// Every run of three words in a text, or the whole text when it is shorter.
function phrases(text: string): Set<string> {
  const all = words(text).trim().split(' ').filter(Boolean);
  if (all.length < 3) return new Set(all.length ? [all.join(' ')] : []);
  return new Set(all.slice(2).map((_, at) => all.slice(at, at + 3).join(' ')));
}

// Two postings with one title are copies only if at least 70% of their phrases are shared. In the stored Europe jobs, copies
// shared 81% or more and different openings 56% or less. A missing description proves nothing, so that posting stays.
function sameText(left: Set<string>, right: Set<string>): boolean {
  const shared = [...left].filter(phrase => right.has(phrase)).length;
  return shared > 0 && shared / (left.size + right.size - shared) >= 0.7;
}

// The eligible Europe roles: a Europe destination, a matching title and no refusal of sponsorship.
// One role posted per country or reposted, with the same title and text, is one role; the representative is
// the copy with the strongest profile evidence, such as the preferred destination. Ties keep input order.
// Only eligible candidates need a description: every exclusion is decided from title, location and sponsorship.
export function europeRoles<T extends TrialCandidate>(candidates: T[], profile: SearchProfile) {
  const destination = candidates.filter(candidate => europeTier(candidate, profile) >= 0);
  const matches = destination.flatMap(candidate => {
    const match = assessEuropeCandidate(candidate, profile);
    return match ? [{ candidate, ...match }] : [];
  });
  const kept = new Set<(typeof matches)[number]>();
  const texts = new Map<string, Set<string>[]>();
  for (const match of [...matches].sort(byPriority)) {
    const key = `${match.candidate.employer.toLowerCase()}
${words(match.candidate.title.split(' | ')[0]!)}`;
    const text = phrases(match.candidate.description ?? '');
    const seen = texts.get(key) ?? [];
    if (seen.some(other => sameText(other, text))) continue;
    texts.set(key, [...seen, text]);
    kept.add(match);
  }
  const eligible = matches.filter(match => kept.has(match));
  return { destinationSize: destination.length, duplicateCopies: matches.length - eligible.length, eligible };
}

function byPriority(left: { priority: number[] }, right: { priority: number[] }) {
  for (const [index, value] of left.priority.entries()) {
    const difference = right.priority[index]! - value;
    if (difference) return difference;
  }
  return 0;
}

const newestFirst = (left: TrialCandidate, right: TrialCandidate) => recency(right) - recency(left);

// D037: every eligible role, newest first. The trial found profile ordering no better than recency on this pool.
export function europeMatches<T extends TrialCandidate>(candidates: T[], profile: SearchProfile) {
  const { destinationSize, duplicateCopies, eligible } = europeRoles(candidates, profile);
  return { destinationSize, duplicateCopies, roles: eligible.map(match => match.candidate).sort(newestFirst) };
}

// D043: every matching title open from India, newest first. Visa statements do not matter here. Same-title postings stay
// separate, because in the stored India jobs most of them were different openings on different teams.
export function indiaMatches<T extends TrialCandidate>(candidates: T[], profile: SearchProfile): T[] {
  return candidates.filter(candidate => openFromIndia(candidate) && roleFit(candidate.title, profile)).sort(newestFirst);
}

// Both trial lists draw from the same eligible roles. The baseline orders them newest first (source posting date,
// else first observation), as a job board would. The matcher orders them by profile evidence.
export function trialLists<T extends TrialCandidate>(candidates: T[], profile: SearchProfile) {
  const { destinationSize, duplicateCopies, eligible } = europeRoles(candidates, profile);
  const cap = profile.briefing.maximumResultsPerTrack;
  const ranked = [...eligible].sort(byPriority);
  const baseline = eligible.map(match => match.candidate).sort(newestFirst);
  return { destinationSize, duplicateCopies, poolSize: eligible.length, baseline: baseline.slice(0, cap), ranked: ranked.slice(0, cap) };
}
