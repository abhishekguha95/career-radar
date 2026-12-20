import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { fetchRegister, parseRegister, readSponsorMapping, registerAttachment, ukLicence, visaOutlook } from '../../packages/core/src/sponsor-register.js';
import type { RegisterStatus } from '../../packages/core/src/sponsor-register.js';
import type { SponsorMapping } from '../../packages/contracts/src/index.js';

const header = 'Organisation Name,Town/City,County,Type & Rating,Route';
const csv = [
  '﻿' + header,
  ' Fictional Analytics Ltd ,London,,Worker (A rating),Skilled Worker',
  '"Comma, Quote ""Q"" Ltd",Leeds,West Yorkshire,Worker (A rating),Skilled Worker',
  'Broken row,London',
  'Fictional Analytics Ltd,London,,Worker (A rating),Global Business Mobility: Senior or Specialist Worker',
].join('\r\n');

it('parses the register CSV, including quoted names, and counts malformed rows', () => {
  const { rows, malformed } = parseRegister(csv, 3);
  expect(malformed).toBe(1);
  expect(rows.map(row => row.name)).toEqual(['Fictional Analytics Ltd', 'Comma, Quote "Q" Ltd', 'Fictional Analytics Ltd']);
  expect(rows[1]).toMatchObject({ town: 'Leeds', county: 'West Yorkshire', typeRating: 'Worker (A rating)', route: 'Skilled Worker' });
  expect(() => parseRegister(csv, 4)).toThrow('TOO_FEW_ROWS');
  expect(() => parseRegister('Name,Town\nA,B', 1)).toThrow('UNEXPECTED_HEADER');
});

const content = (url: string, title = 'Register of Worker and Temporary Worker licensed sponsors') =>
  ({ public_updated_at: '2026-12-04T09:24:07+00:00', details: { attachments: [{ title, url, content_type: 'text/csv' }] } });

it('takes the register file only from the GOV.UK asset host', () => {
  const good = 'https://assets.publishing.service.gov.uk/media/abc/SP_-_Worker_and_Temporary_Worker_Web_Register_-_2026-12-04.csv';
  expect(registerAttachment(content(good))).toMatchObject({ publishedOn: '2026-12-04' });
  expect(registerAttachment(content(good)).url.toString()).toBe(good);
  for (const bad of ['https://example.test/register.csv', 'http://assets.publishing.service.gov.uk/media/a/r.csv',
    'https://assets.publishing.service.gov.uk/media/a/register.pdf']) {
    expect(() => registerAttachment(content(bad))).toThrow('NO_ATTACHMENT');
  }
  expect(() => registerAttachment(content(good, 'Guidance notes'))).toThrow('NO_ATTACHMENT');
  expect(() => registerAttachment({ details: {} })).toThrow('NO_ATTACHMENT');
});

function fakeFetch(bodies: Record<string, string>, calls: { url: string; redirect: RequestRedirect | undefined }[]): typeof globalThis.fetch {
  return async (input, init) => {
    const url = input.toString();
    calls.push({ url, redirect: init?.redirect });
    const body = bodies[url];
    return body === undefined ? new Response('missing', { status: 404 }) : new Response(body, { status: 200 });
  };
}

it('downloads the register through the content API without following redirects, within a size limit', async () => {
  const file = 'https://assets.publishing.service.gov.uk/media/abc/Register_-_2026-12-04.csv';
  const calls: { url: string; redirect: RequestRedirect | undefined }[] = [];
  const bodies = { 'https://www.gov.uk/api/content/government/publications/register-of-licensed-sponsors-workers': JSON.stringify(content(file)), [file]: csv };
  const result = await fetchRegister({ fetch: fakeFetch(bodies, calls), minimumRows: 3 });
  expect(result).toMatchObject({ sourceUrl: file, publishedOn: '2026-12-04', malformed: 1 });
  expect(result.rows).toHaveLength(3);
  expect(result.sha256).toBe(createHash('sha256').update(csv).digest('hex'));
  expect(calls.map(call => call.redirect)).toEqual(['error', 'error']);
  await expect(fetchRegister({ fetch: fakeFetch(bodies, []), minimumRows: 3, maxFileBytes: 10 })).rejects.toThrow('TOO_LARGE');
  await expect(fetchRegister({ fetch: fakeFetch({}, []), minimumRows: 3 })).rejects.toThrow('FETCH_FAILED');
});

const mapping: SponsorMapping = { schemaVersion: 1, employers: [
  { employer: 'Fictional Analytics', registerNames: ['Fictional Analytics Ltd'], status: 'CONFIRMED' },
  { employer: 'Gone Fictional', registerNames: ['Gone Fictional Ltd'], status: 'PROPOSED' },
  { employer: 'Unlisted Fictional', registerNames: ['Unlisted Fictional Ltd'], status: 'CONFIRMED' },
  { employer: 'Unresolved Fictional', registerNames: [], status: 'PROPOSED' },
  { employer: 'New Fictional', registerNames: ['New Fictional Ltd'], status: 'PROPOSED' },
] };
const register: RegisterStatus = {
  publishedOn: '2026-12-04', checkedKeys: new Set(['fictional analytics ltd', 'gone fictional ltd', 'unlisted fictional ltd']),
  listed: new Map([['fictional analytics ltd', [
    { name: 'Fictional Analytics Ltd', town: 'London', county: null, typeRating: 'Worker (A rating)', route: 'Skilled Worker' },
    { name: 'Fictional Analytics Ltd', town: 'London', county: null, typeRating: 'Worker (A rating)', route: 'Global Business Mobility: Senior or Specialist Worker' },
  ]]]),
  lastListedOn: new Map([['gone fictional ltd', '2026-11-20']]),
};
const uk = (employer: string) => ({ employer, countries: ['GB', 'IE'] });

it('reports the employer licence for UK roles only, apart from the posting statement', () => {
  expect(ukLicence({ employer: 'Fictional Analytics', countries: ['IE'] }, mapping, register)).toBeNull();
  expect(ukLicence(uk('Fictional Analytics'), mapping, register)).toEqual({ status: 'LISTED', mapping: 'CONFIRMED', registerDate: '2026-12-04',
    lastListedOn: null, organisations: [{ name: 'Fictional Analytics Ltd', town: 'London', ratings: ['Worker (A rating)'],
      routes: ['Skilled Worker', 'Global Business Mobility: Senior or Specialist Worker'] }] });
  expect(ukLicence(uk('Gone Fictional'), mapping, register)).toMatchObject({ status: 'NOT_LISTED', mapping: 'PROPOSED', lastListedOn: '2026-11-20' });
  expect(ukLicence(uk('Unlisted Fictional'), mapping, register)).toMatchObject({ status: 'NOT_LISTED', lastListedOn: null, organisations: [] });
  expect(ukLicence(uk('New Fictional'), mapping, register)).toMatchObject({ status: 'NOT_CHECKED' });
  expect(ukLicence(uk('Someone Else'), mapping, register)).toMatchObject({ status: 'NOT_MAPPED', mapping: null });
  expect(ukLicence(uk('Fictional Analytics'), mapping, null)).toMatchObject({ status: 'NO_REGISTER' });
});

it('keeps unresolved UK employers unknown without contradicting role-level evidence', () => {
  for (const snapshot of [register, null]) {
    const unknown = ukLicence(uk('Unresolved Fictional'), mapping, snapshot);
    expect(unknown).toMatchObject({ status: 'NOT_MAPPED', mapping: null, organisations: [], lastListedOn: null });
    expect(visaOutlook('UNKNOWN', unknown)).toEqual({ kind: 'UNKNOWN', proposedMapping: false });
    expect(visaOutlook('OFFERED', unknown).kind).toBe('SPONSORS');
  }
});

it('accepts the committed employer mapping and rejects a malformed one', async () => {
  const committed = await readSponsorMapping('config/uk-sponsor-register.json');
  expect(committed.employers.length).toBeGreaterThan(0);
  await expect(readSponsorMapping('fixtures/profiles/example.json')).rejects.toThrow('MAPPING_INVALID');
  await expect(readSponsorMapping('config/absent.json')).rejects.toThrow('MAPPING_INVALID');
});

it('leads each card with one sponsorship outlook, letting the posting refuse and never letting a licence alone say yes', () => {
  const licence = (status: 'LISTED' | 'NOT_LISTED' | 'NOT_MAPPED' | 'NOT_CHECKED' | 'NO_REGISTER', mapping: 'PROPOSED' | 'CONFIRMED' | null = 'CONFIRMED') =>
    ({ status, mapping, registerDate: '2026-12-04', organisations: [], lastListedOn: null });
  expect(visaOutlook('NOT_OFFERED', licence('LISTED'))).toEqual({ kind: 'NO_SPONSORSHIP', proposedMapping: false });
  expect(visaOutlook('OFFERED', licence('LISTED'))).toEqual({ kind: 'SPONSORS', proposedMapping: false });
  expect(visaOutlook('INDICATED', null)).toEqual({ kind: 'SPONSORS', proposedMapping: false });
  expect(visaOutlook('OFFERED', licence('NOT_LISTED'))).toEqual({ kind: 'CONFLICT', proposedMapping: false });
  expect(visaOutlook('UNKNOWN', licence('LISTED', 'PROPOSED'))).toEqual({ kind: 'LICENSED', proposedMapping: true });
  expect(visaOutlook('UNKNOWN', licence('NOT_LISTED'))).toEqual({ kind: 'NOT_LICENSED', proposedMapping: false });
  // No usable register answer: unknown stays unknown, whatever the mapping says.
  for (const status of ['NOT_MAPPED', 'NOT_CHECKED', 'NO_REGISTER'] as const) {
    expect(visaOutlook('UNKNOWN', licence(status, 'PROPOSED'))).toEqual({ kind: 'UNKNOWN', proposedMapping: false });
  }
  expect(visaOutlook('UNKNOWN', null)).toEqual({ kind: 'UNKNOWN', proposedMapping: false });
});
