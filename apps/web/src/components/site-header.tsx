'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

// The review page brings its own sidebar. The remaining pages keep this header until they are restyled.
export function SiteHeader({ children }: { children: ReactNode }) {
  return usePathname() === '/europe' ? null : <header className="site-header">{children}</header>;
}
