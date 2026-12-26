import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import localFont from 'next/font/local';
import Link from 'next/link';
import { Navigation, RefreshButton } from '../components/navigation';
import './globals.css';

// Served from this app, so the browser never contacts a font host.
const host = localFont({ src: '../fonts/host-grotesk-latin.woff2', weight: '400 700', display: 'swap', variable: '--font', fallback: ['Segoe UI', 'system-ui', 'sans-serif'] });

export const metadata: Metadata = { title: 'Career Radar', description: 'A local-first workspace for exploring engineering jobs with source evidence and posting history.', robots: { index: false, follow: false } };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" className={host.variable}><body>
    <a href="#main-content" className="skip-link">Skip to content</a>
    <header className="site-header">
      <Link href="/" className="brand" aria-label="Career Radar home" prefetch={false}>Career Radar</Link>
      <Navigation />
      <RefreshButton />
    </header>
    <main id="main-content" className="page-content">{children}</main>
  </body></html>;
}
