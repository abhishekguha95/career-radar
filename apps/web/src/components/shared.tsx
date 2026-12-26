import Link from 'next/link';
import type { ReactNode } from 'react';
import type { JobSummary } from '@career-radar/contracts';
import type { Filters } from '../lib/presentation';
import { datasetOptions, resetSearchHref, workplaceLabel } from '../lib/presentation';

export function Workplace({ location, workplace }: Pick<JobSummary, 'location' | 'workplace'>) {
  const label = workplaceLabel(workplace);
  return location?.trim().toLowerCase() === label.toLowerCase() ? null : <span>{label}</span>;
}

const tones: Record<string, string> = { positive: 'ok', caution: 'warn', negative: 'bad', neutral: 'none' };
export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: string }) {
  return <span className="badge" data-tone={tones[tone]}>{children}</span>;
}
export function Offline({ requestId }: { requestId?: string | null }) {
  return <section className="card fill notice" role="alert"><h1>Workspace unavailable</h1><p>The stored jobs couldn’t be loaded. Check that PostgreSQL and the backend are running, then refresh this page.</p><p><code>npm run db:start</code> <code>npm run backend</code></p>{requestId && <small>Request reference: {requestId}</small>}</section>;
}
export function EmptyJobs({ hasStoredJobs, filters }: { hasStoredJobs: boolean; filters: Filters }) {
  const { dataset } = filters;
  if (hasStoredJobs) return <div className="notice"><h2>No jobs match these filters</h2><p>Try a broader title or another location, or clear the filters.</p><Link href={resetSearchHref(filters)} className="button" prefetch={false}>Show all {datasetOptions[dataset].toLowerCase()}</Link></div>;
  return <div className="notice"><h2>No jobs collected yet</h2><p>{dataset === 'real' ? 'No employer feed has been collected yet. Collect a verified employer board, or switch to demo data to look around.' : 'Collect jobs from an employer, or load the fictional sample to look around.'}</p><Link href="/guide" className="button" prefetch={false}>See how to get started</Link></div>;
}
export function FilterProblem() {
  return <section className="card fill notice"><h1>These filters couldn’t be read</h1><p>Use the search controls to choose a valid title, location, workplace or source.</p><Link href="/" className="button go" prefetch={false}>Reset filters</Link></section>;
}
