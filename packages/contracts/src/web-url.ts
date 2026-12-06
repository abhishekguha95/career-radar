import { z } from 'zod';

// Source URLs are untrusted: only HTTP(S) without embedded credentials may be rendered as links.
export const safeWebUrl = z.url().refine((value) => {
  const url = new URL(value);
  return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
}, 'Expected an HTTP(S) URL without credentials');
