'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { useTransition } from 'react';

const pages = [['/india', 'India'], ['/europe', 'Abroad'], ['/', 'All jobs'], ['/sources', 'Sources'], ['/guide', 'Help']] as const;

export function Navigation() {
  const path = usePathname();
  return <nav className="site-nav" aria-label="Main navigation">
    {pages.map(([href, label]) => <Link key={href} href={href} prefetch={false} aria-current={path === href ? 'page' : undefined}>{label}</Link>)}
  </nav>;
}

export function RefreshButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <button type="button" className="refresh" onClick={() => startTransition(() => router.refresh())} disabled={pending} title="Reload stored data without starting a collection">
    <RefreshCw size={15} className={pending ? 'spinning' : undefined} aria-hidden="true" />{pending ? 'Refreshing…' : 'Refresh'}
  </button>;
}
