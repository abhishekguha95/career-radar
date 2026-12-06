import type { SearchProfile } from '@career-radar/contracts';

export const matcherVersion = 'europe-title-skills-v1';

export interface TrialCandidate {
  id: string;
  snapshotId: string;
  employer: string;
  title: string;
  description: string | null;
  countries: string[];
  indiaRemote: string | null;
  sponsorship: string | null;
}

function words(text: string): string {
  return ' ' + text.toLowerCase().replace(/back[- ]end/g, 'backend').replace(/front[- ]end/g, 'frontend')
    .replace(/[^a-z0-9+#]+/g, ' ').trim() + ' ';
}

function mentions(text: string, phrase: string): boolean {
  const needle = words(phrase);
  return needle.trim().length > 0 && text.includes(needle);
}

const roleFamilies = ['backend', 'platform', 'distributed systems', 'infrastructure', 'site reliability', 'software engineer', 'software development engineer'];

export function roleFit(title: string, profile: SearchProfile): 'target' | 'stretch' | null {
  const text = words(title);
  if (/\b(manager|director|intern|internship|frontend|sales|recruiter|junior)\b/.test(text)) return null;
  const engineeringTitle = /\b(engineer|developer|architect|sre)\b/.test(text);
  const specialized = engineeringTitle ? roleFamilies.filter(family => mentions(text, family)) : [];
  const matches = (roles: string[]) => roles.some(role => mentions(text, role) ||
    specialized.some(family => mentions(words(role), family)));
  const target = matches(profile.sharedSearch.targetRoles);
  const stretch = matches(profile.sharedSearch.stretchRoles);
  if (!target && !stretch) return null;
  if (!target || (/\b(staff|principal|lead)\b/.test(text) && stretch)) return 'stretch';
  return 'target';
}

export function europeTier(candidate: TrialCandidate, profile: SearchProfile): number {
  return profile.tracks.europeRelocation.countryPriorityTiers.findIndex(tier => tier.some(code => candidate.countries.includes(code)));
}

export function assessEuropeCandidate(candidate: TrialCandidate, profile: SearchProfile) {
  const tier = europeTier(candidate, profile);
  const role = roleFit(candidate.title, profile);
  if (tier < 0 || !role || candidate.sponsorship === 'NOT_OFFERED') return null;
  const text = words(candidate.description ?? '');
  const skills = profile.candidate.skills.strongProduction.filter(skill => mentions(text, skill));
  const growth = [...profile.candidate.skills.developing, ...profile.candidate.skills.learningOrPortfolio].filter(skill => mentions(text, skill));
  const support = candidate.sponsorship ?? 'UNKNOWN';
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

// Input order is the dashboard's last-seen order, with posting ID as a stable tie-breaker.
export function trialLists(candidates: TrialCandidate[], profile: SearchProfile) {
  const pool = candidates.filter(candidate => europeTier(candidate, profile) >= 0);
  const cap = profile.briefing.maximumResultsPerTrack;
  const ranked = pool.flatMap(candidate => {
    const match = assessEuropeCandidate(candidate, profile);
    return match ? [{ candidate, ...match }] : [];
  }).sort((left, right) => {
    for (const [index, value] of left.priority.entries()) {
      const difference = right.priority[index]! - value;
      if (difference) return difference;
    }
    return 0;
  });
  return { poolSize: pool.length, baseline: pool.slice(0, cap), ranked: ranked.slice(0, cap) };
}
