import type { VisaKind } from '../lib/visa.js';
import type { MatchIndex, View } from './views.js';

// Matches arrive newest first, and that order breaks every tie.
const visaRank: Record<VisaKind, number> = { yes: 0, check: 1, silent: 2 };
const columns: Record<string, (a: MatchIndex, b: MatchIndex) => number> = {
  company: (a, b) => a.employer.localeCompare(b.employer, 'en', { sensitivity: 'base' }),
  visa: (a, b) => visaRank[a.answer ?? 'silent'] - visaRank[b.answer ?? 'silent'],
  posted: () => 0,
};
export const sortColumns = Object.keys(columns);
export const defaultSort = '-posted';

function sorted(jobs: MatchIndex[], sort: string): MatchIndex[] {
  if (sort === defaultSort) return jobs;
  if (sort === 'posted') return [...jobs].reverse();
  const direction = sort.startsWith('-') ? -1 : 1;
  return [...jobs].sort((a, b) => direction * columns[sort.replace(/^-/, '')]!(a, b));
}

// Grouped, a company takes the place of its first job in the chosen order.
// In To review, jobs already decided on still hold their company's place, so a decision never moves the rest of the list.
export function orderJobs(jobs: MatchIndex[], view: View, sort: string, grouped: boolean): MatchIndex[] {
  const ranked = sorted(jobs.filter(job => view === 'review' || job.view === view), sort);
  const companies = new Map<string, MatchIndex[]>();
  for (const job of ranked) companies.set(job.employer, [...companies.get(job.employer) ?? [], job]);
  return (grouped ? [...companies.values()].flat() : ranked).filter(job => job.view === view);
}
