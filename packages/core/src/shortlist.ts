import type { SearchProfile } from '@career-radar/contracts';

export const matcherVersion = 'europe-title-skills-v4';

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

export function skillMentioned(description: string, skill: string): boolean {
  const pattern = technicalSpelling[skill.trim().toLowerCase()];
  return pattern ? pattern.test(description) : mentions(words(description), skill);
}

const roleFamilies = ['backend', 'platform', 'distributed systems', 'infrastructure', 'site reliability', 'software engineer', 'software development engineer'];
// Owner rules in LABELING: junior and graduate roles, frontend, full-stack and mobile (iOS, Android) roles are poor fits.
// Seniority, frontend and full-stack words exclude wherever they appear in the title.
const excludedTitle = /\b(intern|internship|junior|graduate|apprentice|trainee|frontend|fullstack)\b/;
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
  const skills = profile.candidate.skills.strongProduction.filter(skill => skillMentioned(description, skill));
  const growth = [...profile.candidate.skills.developing, ...profile.candidate.skills.learningOrPortfolio].filter(skill => skillMentioned(description, skill));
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

// Both lists draw from the same eligible roles: a Europe destination, a matching title and no refusal of sponsorship.
// The baseline orders them newest first (source posting date, else first observation), as a job board would.
// The matcher orders them by profile evidence. Ties keep input order: latest observation, then posting ID.
export function trialLists(candidates: TrialCandidate[], profile: SearchProfile) {
  const destination = candidates.filter(candidate => europeTier(candidate, profile) >= 0);
  const cap = profile.briefing.maximumResultsPerTrack;
  const matches = destination.flatMap(candidate => {
    const match = assessEuropeCandidate(candidate, profile);
    return match ? [{ candidate, ...match }] : [];
  });
  const byPriority = (left: { priority: number[] }, right: { priority: number[] }) => {
    for (const [index, value] of left.priority.entries()) {
      const difference = right.priority[index]! - value;
      if (difference) return difference;
    }
    return 0;
  };
  // One role posted per country or reposted under the same title is one card, as in the labelled set.
  // Both lists use the same representative: the copy with the strongest profile evidence, such as the preferred destination.
  const roles = new Map<string, (typeof matches)[number]>();
  for (const match of [...matches].sort(byPriority)) {
    const key = `${match.candidate.employer.toLowerCase()}\n${words(match.candidate.title.split(' | ')[0]!)}`;
    if (!roles.has(key)) roles.set(key, match);
  }
  const kept = new Set(roles.values());
  const eligible = matches.filter(match => kept.has(match));
  const ranked = [...eligible].sort(byPriority);
  const baseline = [...eligible].sort((left, right) => recency(right.candidate) - recency(left.candidate)).map(row => row.candidate);
  return { destinationSize: destination.length, duplicateCopies: matches.length - eligible.length, poolSize: eligible.length,
    baseline: baseline.slice(0, cap), ranked: ranked.slice(0, cap) };
}
