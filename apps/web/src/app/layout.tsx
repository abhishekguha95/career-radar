import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { LockKeyhole, Radar } from 'lucide-react';
import { Navigation } from '../components/navigation';
import './globals.css';

export const metadata: Metadata = { title: 'Career Radar', description: 'A local-first workspace for exploring engineering jobs with source evidence and posting history.', robots: { index: false, follow: false } };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>
    <a href="#main-content" className="skip-link">Skip to content</a>
    <header className="site-header">
      <div className="site-bar">
        <Link href="/" className="brand" aria-label="Career Radar home" prefetch={false}>
          <Radar size={31} aria-hidden="true" />Career Radar
        </Link>
        <Navigation />
        <span className="workspace"><LockKeyhole size={14} aria-hidden="true" />Local workspace</span>
      </div>
    </header>
    <main id="main-content" className="page-content">{children}</main>
  </body></html>;
}
