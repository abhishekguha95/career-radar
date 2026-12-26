import type { ReactNode } from 'react';
import Link from 'next/link';
import { RefreshButton } from '../../components/navigation';
import { formatDate } from '../../lib/presentation';

const indiaJobs = '/?market=INDIA&listing=current';

export function Sidebar({ children, collectedAt = null, merged }: { children?: ReactNode; collectedAt?: string | null; merged?: number }) {
  return <aside className="review-side">
    <Link href="/" className="review-brand" aria-label="Career Radar home" prefetch={false}>Career Radar</Link>
    <nav className="place-switch" aria-label="Where">
      <Link href={indiaJobs} prefetch={false}>India</Link>
      <Link href="/europe" prefetch={false} aria-current="page">Abroad</Link>
    </nav>
    {children}
    <div className="side-foot">
      <nav aria-label="Main navigation">
        <Link href="/" prefetch={false}>All jobs</Link>
        <Link href="/sources" prefetch={false}>Sources</Link>
        <Link href="/guide" prefetch={false}>Help</Link>
      </nav>
      {merged !== undefined && <details>
        <summary>How jobs are chosen</summary>
        <p>Each job has a location in one of your European destinations and a title from your profile. Jobs that refuse sponsorship are left out.
          Copies of one job in several countries appear once ({merged} merged).</p>
        <p>Companies with the newest jobs come first. Your skills don’t affect the order. <Link href="/trial" prefetch={false}>See the test behind that</Link>.</p>
      </details>}
      {collectedAt && <p>Collected {formatDate(collectedAt)}</p>}
      <RefreshButton />
    </div>
  </aside>;
}
