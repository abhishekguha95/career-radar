import type { SearchProfile, PostingFacts } from '@career-radar/contracts';
import { postingFactsSchema } from '@career-radar/contracts';
import { skillsMentioned } from './shortlist.js';
import type { TrialCandidate } from './shortlist.js';

// Facts for a posting card, drawn from the posting by fixed rules and computed identically for every card.
// Each is a pointer into the text, not a verdict: the reviewer reads the posting to confirm.

// LPA is lakhs of rupees a year, as in "25-40 LPA".
const currency = String.raw`(?:£|€|₹|\$|\b(?:GBP|EUR|USD|SEK|DKK|NOK|CHF|PLN|INR|LPA)\b)`;
const amount = String.raw`\d[\d,.]*\s?[kK]?`;
const hasCurrency = new RegExp(`${currency}\\s?\\d|\\d[\\d,.]*\\s?[kK]?\\s?${currency}`);
const currencyRange = new RegExp(`${currency}?\\s?${amount}\\s?${currency}?\\s*(?:-|–|—|to)\\s*${currency}?\\s?${amount}`);
const payWords = /\b(?:salary|compensation|pay|OTE|base)\b|💰/i;
// Observed in stored postings: company funding, payment volumes, insurance cover and small benefits also carry amounts.
const notPay = /\b(?:funding|raised|valuation|ARR|processed|deployed|investors?|budget|allowance|per week|retainer|installation|attending|accident|floater)\b/i;

const languages = /\b(?:German|Dutch|Swedish|Danish|Norwegian|Finnish|French|Spanish|Italian|Portuguese|Polish|Lithuanian|Estonian|Czech)\b/;
// A language name alone often means a market ("French SMEs"); a proficiency word makes it a requirement or preference.
const proficiency = /\b(?:fluen\w*|native|bilingual|speak\w*|spoken|written|proficien\w*|language|level|[ABC][12])\b/i;

function lines(text: string): string[] {
  return text.split(/\n|(?<=[.!?])\s+/).map(line => line.replace(/^[\s*•·-]+/, '').replace(/\s+/g, ' ').trim()).filter(Boolean);
}

// Keep the first distinct lines, dropping one that repeats a longer kept line (a header and its own salary line).
function distinct(found: string[], limit: number): string[] {
  const kept: string[] = [];
  for (const line of found) {
    const short = line.length > 400 ? `${line.slice(0, 397)}...` : line;
    if (kept.some(other => other.includes(short) || short.includes(other))) continue;
    kept.push(short);
    if (kept.length === limit) break;
  }
  return kept;
}

export function payLines(description: string): string[] {
  return distinct(lines(description).filter(line => hasCurrency.test(line) && !notPay.test(line) &&
    (payWords.test(line) || currencyRange.test(line))), 4);
}

export function languageLines(description: string): string[] {
  return distinct(lines(description).filter(line => languages.test(line) && proficiency.test(line)), 3);
}

function iso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

export function postingFacts(candidate: TrialCandidate, profile: SearchProfile): PostingFacts {
  const description = candidate.description ?? '';
  const sponsorship = candidate.sponsorship;
  return postingFactsSchema.parse({
    countries: candidate.countries,
    locations: candidate.allLocations ?? [],
    workplace: candidate.workplace ?? 'UNKNOWN',
    postedAt: iso(candidate.postedAt), firstSeenAt: iso(candidate.firstSeenAt),
    sponsorship: {
      result: sponsorship === 'OFFERED' || sponsorship === 'INDICATED' || sponsorship === 'NOT_OFFERED' ? sponsorship : 'UNKNOWN',
      evidence: (candidate.sponsorshipEvidence ?? []).map(item => item.text.slice(0, 400)).slice(0, 5),
    },
    skills: skillsMentioned(description, profile.candidate.skills.strongProduction),
    growth: skillsMentioned(description, [...profile.candidate.skills.developing, ...profile.candidate.skills.learningOrPortfolio]),
    pay: payLines(description),
    language: languageLines(description),
  });
}
