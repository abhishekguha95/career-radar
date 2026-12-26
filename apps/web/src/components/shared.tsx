import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowUpRight, Database, Radio, SearchX, TriangleAlert } from 'lucide-react';
import type { JobSummary } from '@career-radar/contracts';
import type { Filters } from '../lib/presentation';
import { datasetOptions, resetSearchHref, workplaceLabel } from '../lib/presentation';
import { RefreshButton } from './navigation';

export function PageHeading({ title, description }: { title: string; description: string }) {
  return <header className="page-heading">
    <div><h1>{title}</h1><p>{description}</p></div>
    <RefreshButton />
  </header>;
}

export function EmployerMark({ employer }: { employer: string }) {
  const words = employer.trim().split(/\s+/u);
  const initials = words.slice(0, 2).map(word => Array.from(word)[0]).join('');
  const hue = Array.from(employer).reduce((sum, char) => sum + char.charCodeAt(0), 0) % 5;
  return <span aria-hidden="true" className={`company-avatar mark-${hue}`}>{initials.toUpperCase()}</span>;
}

export function Workplace({ location, workplace }: Pick<JobSummary, 'location' | 'workplace'>) {
  const label = workplaceLabel(workplace);
  return location?.trim().toLowerCase() === label.toLowerCase() ? null : <span>{label}</span>;
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: string }) {
  return <span className={`badge badge-${tone}`}><span className="badge-dot" />{children}</span>;
}
export function Offline({ requestId }: { requestId?: string | null }) {
  return <><section className="empty-panel offline-panel" role="alert"><div className="empty-icon"><Database size={30} /></div><h1>Workspace unavailable</h1><p>The stored jobs couldn’t be loaded. Check that PostgreSQL and the backend are running, then refresh this page.</p><div className="command-row"><code>npm run db:start</code><code>npm run backend</code></div><RefreshButton />{requestId && <small>Request reference: {requestId}</small>}</section></>;
}
export function EmptyJobs({ hasStoredJobs, filters }: { hasStoredJobs: boolean; filters: Filters }) {
  const { dataset } = filters;
  const emptyHint = dataset === 'real' ? 'No employer feed has been collected yet. Collect a verified employer board, or switch to demo data to explore the workspace.' : 'Collect jobs from an employer, or load the fictional sample to explore the workspace.';
  return <div className="empty-panel"><div className="empty-icon"><SearchX size={30} /></div><h2>{hasStoredJobs ? 'No matches in this part of the radar' : 'A fresh start for your search'}</h2><p>{hasStoredJobs ? 'Try a broader title, another location, or clear your filters to see all stored opportunities.' : emptyHint}</p><Link href={hasStoredJobs ? resetSearchHref(filters) : '/guide'} className="button button-green" prefetch={false}>{hasStoredJobs ? `Show all ${datasetOptions[dataset].toLowerCase()}` : 'See how to get started'}<ArrowUpRight size={15} /></Link></div>;
}
export function NoSelection() {
  return <aside className="inspector no-selection"><Radio size={30} /><h3>Posting details</h3><p>Select an opportunity to inspect its description, geography evidence, and posting history.</p></aside>;
}
export function FilterProblem() {
  return <><div className="empty-panel"><TriangleAlert size={32} /><h1>These filters couldn’t be read</h1><p>Use the search controls to choose a valid title, location, workplace or source.</p><Link href="/" className="button button-green">Reset filters</Link></div></>;
}
