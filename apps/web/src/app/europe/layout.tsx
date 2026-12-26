import type { ReactNode } from 'react';
import localFont from 'next/font/local';
import './europe.css';

// Served from this app, so the browser never contacts a font host.
const schibsted = localFont({ src: '../../fonts/schibsted-grotesk-latin.woff2', weight: '400 800', display: 'swap', variable: '--review-font', fallback: ['Segoe UI', 'system-ui', 'sans-serif'] });

export default function ReviewLayout({ children }: { children: ReactNode }) {
  return <div className={`review-root ${schibsted.variable}`}>{children}</div>;
}
