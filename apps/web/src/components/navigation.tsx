'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { Suspense, useTransition } from 'react';

function Links({ market = null }: { market?: string | null }) {
  const path = usePathname();
  const india = path === '/' && market === 'INDIA';
  return <nav className="site-nav" aria-label="Main navigation">
    {[
      { href: '/?market=INDIA&listing=current', label: 'India', active: india },
      { href: '/europe', label: 'Abroad', active: path === '/europe' },
      { href: '/', label: 'All jobs', active: path === '/' && !india },
      { href: '/sources', label: 'Sources', active: path === '/sources' },
      { href: '/guide', label: 'Help', active: path === '/guide' },
    ].map(({ href, label, active }) => <Link key={label} href={href} prefetch={false} aria-current={active ? 'page' : undefined}>{label}</Link>)}
  </nav>;
}

function LinksFromUrl() { return <Links market={useSearchParams().get('market')} />; }

// Pages built ahead of time have no address to read yet, so they start with the plain links.
export function Navigation() { return <Suspense fallback={<Links />}><LinksFromUrl /></Suspense>; }

export function RefreshButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <button type="button" className="refresh" onClick={() => startTransition(() => router.refresh())} disabled={pending} title="Reload stored data without starting a collection">
    <RefreshCw size={15} className={pending ? 'spinning' : undefined} aria-hidden="true" />{pending ? 'Refreshing…' : 'Refresh'}
  </button>;
}
