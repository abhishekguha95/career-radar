import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import type { EmployerLicence, PostingFacts, SponsorMapping, VisaOutlook } from '@career-radar/contracts';
import { sponsorMappingSchema } from '@career-radar/contracts';

// D038: the GOV.UK register of licensed sponsors (Worker and Temporary Worker routes). Only these two fixed hosts are
// contacted; the file address comes from GOV.UK's own content API and must point at its asset host.
export const registerContentUrl = new URL('https://www.gov.uk/api/content/government/publications/register-of-licensed-sponsors-workers');
const assetHost = 'assets.publishing.service.gov.uk';
const header = ['Organisation Name', 'Town/City', 'County', 'Type & Rating', 'Route'];

export class RegisterError extends Error {
  constructor(readonly code: 'FETCH_FAILED' | 'TIMEOUT' | 'TOO_LARGE' | 'NO_ATTACHMENT' | 'UNEXPECTED_HEADER' | 'TOO_FEW_ROWS' | 'MAPPING_INVALID') {
    super(code);
  }
}

export interface RegisterRow { name: string; town: string | null; county: string | null; typeRating: string; route: string }

// Exact names compared without case or repeated spaces; the register pads some names with spaces.
export function registerKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

// RFC 4180 fields: quoted fields may hold commas, doubled quotes and line breaks.
function csvRecords(text: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index]!;
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') { field += '"'; index++; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field === '') quoted = true;
    else if (char === ',') { record.push(field); field = ''; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index++;
      record.push(field); records.push(record); record = []; field = '';
    } else field += char;
  }
  if (field !== '' || record.length) { record.push(field); records.push(record); }
  return records.filter(cells => cells.some(cell => cell.trim() !== ''));
}

// A truncated or reshaped file must not pass for a register: the header must match and the row count be plausible.
export function parseRegister(text: string, minimumRows = 10_000): { rows: RegisterRow[]; malformed: number } {
  const [first, ...rest] = csvRecords(text.replace(/^﻿/, ''));
  if (!first || first.map(cell => cell.trim()).join('|') !== header.join('|')) throw new RegisterError('UNEXPECTED_HEADER');
  const rows: RegisterRow[] = [];
  let malformed = 0;
  for (const cells of rest) {
    const [name, town, county, typeRating, route] = cells.map(cell => cell.trim());
    if (cells.length !== header.length || !name || !typeRating || !route) { malformed++; continue; }
    rows.push({ name, town: town || null, county: county || null, typeRating, route });
  }
  if (rows.length < minimumRows) throw new RegisterError('TOO_FEW_ROWS');
  return { rows, malformed };
}

const contentSchema = z.object({
  public_updated_at: z.string(),
  details: z.object({ attachments: z.array(z.object({ title: z.string(), url: z.string(), content_type: z.string().optional() }).loose()) }).loose(),
}).loose();

// The register attachment: a CSV on the GOV.UK asset host. Its file name carries the publication date.
export function registerAttachment(content: unknown): { url: URL; publishedOn: string } {
  const parsed = contentSchema.safeParse(content);
  if (!parsed.success) throw new RegisterError('NO_ATTACHMENT');
  for (const attachment of parsed.data.details.attachments) {
    let url: URL;
    try { url = new URL(attachment.url); } catch { continue; }
    if (url.protocol !== 'https:' || url.hostname !== assetHost || url.username || url.password || !url.pathname.endsWith('.csv')) continue;
    if (!/worker/i.test(attachment.title)) continue;
    const dated = /(\d{4}-\d{2}-\d{2})\.csv$/.exec(url.pathname)?.[1];
    const publishedOn = dated ?? parsed.data.public_updated_at.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(publishedOn)) continue;
    return { url, publishedOn };
  }
  throw new RegisterError('NO_ATTACHMENT');
}

async function boundedText(fetcher: typeof globalThis.fetch, url: URL, timeoutMs: number, maxBytes: number, accept: string): Promise<{ text: string; bytes: Buffer }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetcher(url, { method: 'GET', redirect: 'error', signal: controller.signal, headers: { Accept: accept, 'User-Agent': 'CareerRadar/0.1' } });
    if (!response.ok || !response.body) { await response.body?.cancel(); throw new RegisterError('FETCH_FAILED'); }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        size += chunk.value.byteLength;
        if (size > maxBytes) throw new RegisterError('TOO_LARGE');
        chunks.push(chunk.value);
      }
    } finally { await reader.cancel(); reader.releaseLock(); }
    const bytes = Buffer.concat(chunks);
    return { text: new TextDecoder('utf-8').decode(bytes), bytes };
  } catch (error) {
    if (error instanceof RegisterError) throw error;
    throw new RegisterError(controller.signal.aborted ? 'TIMEOUT' : 'FETCH_FAILED');
  } finally { clearTimeout(timer); }
}

const maxFileBytes = 40 * 1024 * 1024;

export async function fetchRegister(options: { fetch?: typeof globalThis.fetch; minimumRows?: number; maxFileBytes?: number } = {}) {
  const fetcher = options.fetch ?? globalThis.fetch;
  const fileLimit = Math.min(options.maxFileBytes ?? maxFileBytes, maxFileBytes);
  const content = await boundedText(fetcher, registerContentUrl, 15_000, 1024 * 1024, 'application/json');
  let json: unknown;
  try { json = JSON.parse(content.text); } catch { throw new RegisterError('NO_ATTACHMENT'); }
  const { url, publishedOn } = registerAttachment(json);
  const file = await boundedText(fetcher, url, 120_000, fileLimit, 'text/csv');
  const { rows, malformed } = parseRegister(file.text, options.minimumRows);
  return { sourceUrl: url.toString(), publishedOn, sha256: createHash('sha256').update(file.bytes).digest('hex'), rows, malformed };
}

export async function readSponsorMapping(path: string): Promise<SponsorMapping> {
  let text: string;
  try { text = await readFile(path, 'utf8'); } catch { throw new RegisterError('MAPPING_INVALID'); }
  let json: unknown;
  try { json = JSON.parse(text.replace(/^﻿/, '')); } catch { throw new RegisterError('MAPPING_INVALID'); }
  const parsed = sponsorMappingSchema.safeParse(json);
  if (!parsed.success) throw new RegisterError('MAPPING_INVALID');
  return parsed.data;
}

export interface RegisterStatus {
  publishedOn: string; checkedKeys: Set<string>;
  listed: Map<string, RegisterRow[]>; lastListedOn: Map<string, string>;
}

// The employer fact for one role. Only roles with a UK location get one. A licence says the employer may sponsor
// Skilled Worker visas; it never changes the posting's own sponsorship statement.
export function ukLicence(role: { employer: string; countries: string[] }, mapping: SponsorMapping | null, register: RegisterStatus | null): EmployerLicence | null {
  if (!role.countries.includes('GB')) return null;
  const entry = mapping?.employers.find(item => item.employer === role.employer);
  const base = { mapping: entry?.status ?? null, registerDate: register?.publishedOn ?? null, organisations: [], lastListedOn: null };
  // An unresolved employer has no name to check. Only a checked name can be absent.
  if (!entry?.registerNames.length) return { ...base, status: 'NOT_MAPPED', mapping: null };
  if (!register) return { ...base, status: 'NO_REGISTER' };
  const keys = entry.registerNames.map(registerKey);
  if (keys.some(key => !register.checkedKeys.has(key))) return { ...base, status: 'NOT_CHECKED' };
  const organisations = new Map<string, { name: string; town: string | null; ratings: Set<string>; routes: Set<string> }>();
  for (const row of keys.flatMap(key => register.listed.get(key) ?? [])) {
    const organisation = organisations.get(row.name) ?? organisations.set(row.name, { name: row.name, town: row.town, ratings: new Set(), routes: new Set() }).get(row.name)!;
    organisation.ratings.add(row.typeRating);
    organisation.routes.add(row.route);
  }
  if (organisations.size) {
    return { ...base, status: 'LISTED', organisations: [...organisations.values()].map(item => ({ ...item, ratings: [...item.ratings], routes: [...item.routes] })) };
  }
  const earlier = keys.map(key => register.lastListedOn.get(key)).filter((date): date is string => Boolean(date)).sort().at(-1) ?? null;
  return { ...base, status: 'NOT_LISTED', lastListedOn: earlier };
}

// D039: the one sponsorship tag a card leads with. The posting's refusal always wins; a posting that offers support
// but whose employer is missing from the register is a conflict to check, not a yes. A licence with a silent posting
// says the employer can sponsor, not that this role will. Roles without a register (non-UK, unmapped) stay unknown.
export function visaOutlook(sponsorship: PostingFacts['sponsorship']['result'], licence: EmployerLicence | null): VisaOutlook {
  const proposedMapping = licence?.mapping === 'PROPOSED' && (licence.status === 'LISTED' || licence.status === 'NOT_LISTED');
  const listed = licence?.status === 'LISTED';
  const notListed = licence?.status === 'NOT_LISTED';
  if (sponsorship === 'NOT_OFFERED') return { kind: 'NO_SPONSORSHIP', proposedMapping: false };
  if (sponsorship === 'OFFERED' || sponsorship === 'INDICATED') return { kind: notListed ? 'CONFLICT' : 'SPONSORS', proposedMapping };
  if (listed) return { kind: 'LICENSED', proposedMapping };
  if (notListed) return { kind: 'NOT_LICENSED', proposedMapping };
  return { kind: 'UNKNOWN', proposedMapping: false };
}
