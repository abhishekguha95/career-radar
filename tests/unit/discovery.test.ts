import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NormalizedRecord } from '../../packages/contracts/src/index.js';
import { buildDigest, englishTitle, healthSignal, openingFit, otherEmployer, renderDigest, sponsorshipSignal, validateSearchProfile } from '../../packages/core/src/index.js';
import type { DigestInput } from '../../packages/core/src/index.js';

const { profile } = validateSearchProfile(JSON.parse(readFileSync('fixtures/profiles/example.json', 'utf8')));
const now = new Date('2026-12-26T12:00:00Z');
type Options = Partial<NormalizedRecord['job']> & { raw?: Record<string, unknown>; hiring?: boolean };
function record(id: string, { raw = {}, hiring = false, ...job }: Options = {}): NormalizedRecord {
  return {
    job: { externalId: id, employer: 'Harbor Fictional AB', title: 'Backend Engineer', description: null, location: 'Stockholm, Sweden', allLocations: [job.location ?? 'Stockholm, Sweden'],
      country: null, workplace: 'UNKNOWN', workplaceRaw: null, employmentType: 'UNKNOWN', employmentTypeRaw: null, canonicalUrl: `https://ads.example.com/${id}`, applyUrl: null,
      postedAt: '2026-12-20T09:00:00.000Z', sourceUpdatedAt: null, ...job },
    raw, provenance: { requestUrl: 'fixture://x', observedAt: '2026-12-26T06:00:00.000Z', mappingVersion: hiring ? 'hackernews-v1' : 'jobtech-v1', mode: 'FIXTURE', page: 0 },
  };
}
const input = (id: string, options: Options = {}, extra: Partial<DigestInput> = {}): DigestInput =>
  ({ id, record: record(id, options), companyId: `company-${options.employer ?? 'harbor'}`, companyName: options.employer ?? 'Harbor Fictional AB', reported: false, current: true, ...extra });
const names = (inputs: DigestInput[]) => buildDigest(inputs, [], profile, now).companies.map((company) => company.name);

describe('discovery evidence', () => {
  it.each([
    ['We sponsor visas and help with relocation.', 'STRONG'], ['Visa sponsorship available', 'STRONG'], ['Visa sponsorship possible', 'SOME'],
    ['For exceptional candidates we can sponsor a UK Skilled Worker visa.', 'SOME'],
    ["We can't sponsor visas.", 'NEGATIVE'], ['Right to work in Belgium required (no visa sponsorship).', 'NEGATIVE'], ['Candidates requiring visa sponsorship will not be considered.', 'NEGATIVE'],
    ['Applicants must already have the right to work in Sweden.', 'NEGATIVE'], ['Giltigt svenskt arbetstillstånd är obligatoriskt.', 'NEGATIVE'], ['Tjänsten kräver svenskt medborgarskap.', 'NEGATIVE'],
    // The card network, the Swedish verb "visa", questions, instructions and conditions say nothing about sponsorship.
    ['Companies like Airbnb and Visa use our software, not spreadsheets.', 'UNKNOWN'], ['Tveka inte att visa ditt intresse redan idag!', 'UNKNOWN'], ['Do you need visa sponsorship?', 'UNKNOWN'],
    ['If you need visa sponsorship, tell us early.', 'UNKNOWN'], ['För vissa roller kan krav på visst medborgarskap förekomma.', 'UNKNOWN'],
    ['We sponsor visas. We cannot sponsor visas for this team.', 'UNKNOWN'],
  ])('reads "%s" as %s', (description, level) => {
    const found = sponsorshipSignal(record('1', { description }));
    expect(found.level).toBe(level);
    // No level without its sentence and address.
    if (level === 'UNKNOWN') expect(found).toEqual({ level, quote: null, url: null });
    else expect(description).toContain(found.quote);
  });

  it('treats a bare VISA tag in a hiring header as a hint only', () => {
    expect(sponsorshipSignal(record('1', { description: 'Harbor | Berlin | VISA', raw: { header: ['Harbor', 'Berlin', 'VISA'] } }))).toMatchObject({ level: 'SOME', quote: 'VISA' });
  });

  it.each([
    ['We’re profitable and growing.', 'STRONG'], ['Som lönsamt produktbolag kan vi tänka långsiktigt.', 'STRONG'], ['We recently raised a $100M Series B.', 'SOME'], ['We raised 17.2 million dollars.', 'SOME'],
    ['Since raising an $8M seed round, we have grown.', 'NEGATIVE'], ['We are pre-seed.', 'NEGATIVE'],
    ['We enable our customers to be more profitable.', 'UNKNOWN'], ['We are pacing towards profitability.', 'UNKNOWN'], ['We scale toward Series A.', 'UNKNOWN'], ['Our clients are Series C companies.', 'UNKNOWN'],
  ])('reads company health in "%s" as %s', (description, level) => { expect(healthSignal(record('1', { description })).level).toBe(level); });

  it('takes a recent start-up batch or a founding role as early stage', () => {
    expect(healthSignal(record('1', { raw: { header: ['Harbor (YC P26)', 'Berlin'] } }))).toMatchObject({ level: 'NEGATIVE', quote: 'YC P26' });
    expect(healthSignal(record('1', { raw: { header: ['Harbor (YC S19)', 'Berlin'] } })).level).toBe('UNKNOWN');
    expect(healthSignal(record('1', { raw: { header: ['Harbor', 'Founding Engineer'] } })).level).toBe('NEGATIVE');
  });

  it('puts Swedish titles through the existing title rules', () => {
    expect(['Systemutvecklare', 'Senior backend-utvecklare', 'Fullstackutvecklare', 'Plattformsingenjör', 'Systemingenjör', 'Senior .NET-utvecklare', 'Mjukvaruutvecklare', 'Juniora systemutvecklare'].map(englishTitle))
      .toEqual(['Software Engineer', 'Senior Backend Engineer', 'Fullstack Engineer', 'Platform Engineer', 'Systems Engineer', 'Senior .NET Developer', 'Software Engineer', 'junior Software Engineer']);
    const fit = (title: string) => openingFit(record('1', { title }), profile)?.level ?? null;
    expect([fit('Backendutvecklare'), fit('Fullstackutvecklare'), fit('Projektledare'), fit('Junior backendutvecklare')]).toEqual(['STRONG', null, null, null]);
  });

  it('accepts a hiring post when one of its roles fits, and keeps unnamed roles unknown', () => {
    const fit = (title: string) => openingFit(record('1', { title, hiring: true }), profile);
    expect(fit('Senior Frontend Engineer, Backend Engineers')).toMatchObject({ level: 'STRONG', role: 'Backend Engineers' });
    expect(fit('Multiple roles')).toMatchObject({ level: 'UNKNOWN' });
    expect(fit('Founding Engineer (Full-stack)')).toBeNull();
    expect(fit('Sales Lead')).toBeNull();
  });

  it('separates consultancies, recruiters and public bodies, with the reason', () => {
    expect(otherEmployer(record('1', { description: 'Du blir konsult hos vår kund i Solna.' }))).toMatchObject({ kind: 'CLIENT_WORK', quote: 'Du blir konsult hos vår kund i Solna.' });
    expect(otherEmployer(record('1', { employer: 'Quill Recruitment AB' }))).toMatchObject({ kind: 'CLIENT_WORK', quote: 'Quill Recruitment AB' });
    expect(otherEmployer(record('1', { raw: { employer: { organization_number: '2120000001' } } }))).toMatchObject({ kind: 'PUBLIC_BODY' });
    for (const description of ['Vi undanber oss kontakt med bemannings- och rekryteringsföretag.', 'We help our clients grow.', 'Harbor is a product company.']) expect(otherEmployer(record('1', { description }))).toBeNull();
  });
});

describe('discovery digest', () => {
  it('puts Sweden first, then fit, sponsorship and health, with other employers last', () => {
    expect(names([
      input('1', { employer: 'Berlin', location: 'Berlin, Germany', description: 'We sponsor visas.' }), input('2', { employer: 'Agency', description: 'Uppdrag hos vår kund.' }),
      input('7', { employer: 'Swedish', description: 'Du som söker är van att arbeta i team och har erfarenhet av att bygga tjänster som är till för alla.' }), input('3', { employer: 'Stretch', title: 'Staff Backend Engineer' }), input('4', { employer: 'Plain' }),
      input('5', { employer: 'Profitable', description: 'We are profitable.' }), input('6', { employer: 'Sponsor', description: 'We sponsor visas.' }),
    ])).toEqual(['Sponsor', 'Profitable', 'Plain', 'Swedish', 'Stretch', 'Berlin', 'Agency']);
  });

  it('counts what it leaves out and why', () => {
    const digest = buildDigest([
      input('1', { title: 'Projektledare' }), input('2', { location: 'Tokyo, Japan' }), input('3', { description: 'We cannot sponsor visas.' }), input('4', { title: 'Java Backend Engineer' }),
      input('5', { raw: { application_deadline: '2026-12-25T23:59:59' } }), input('6', { title: 'Roles not named in the header', location: null, allLocations: [], hiring: true }),
      input('7', { title: 'Backend Engineer', applyUrl: 'https://jobs.example.com/apply/1234' }), input('8', { title: 'Backend Engineer' }, { current: false }), input('9', { title: 'Backend Engineer' }, { reported: true }),
    ], [{ id: 't', title: 'Backend Engineer', employer: 'Harbor', companyId: null, urls: ['https://jobs.example.com/apply/1234'] }], profile, now);
    expect(digest).toMatchObject({ companies: [], considered: 7, leftOut: { title: 1, outsideEurope: 1, noSponsorship: 1, jvmWithoutSponsorship: 1, expired: 1, unclear: 1, repeated: 1 } });
  });

  it('shows a monthly hiring post once, and keeps anonymous posts apart', () => {
    const monthly = (id: string, thread: string, header: string[], employer: string, companyId: string | null) =>
      input(id, { hiring: true, employer, raw: { thread, header }, postedAt: thread === '2' ? '2026-12-01T00:00:00Z' : '2026-11-01T00:00:00Z' }, { companyId, companyName: companyId && employer });
    const digest = buildDigest([
      monthly('a1', '1', ['Quill', 'old'], 'Quill', 'q'), monthly('a2', '2', ['Quill', 'new'], 'Quill', 'q'),
      monthly('b1', '1', ['Stealth', 'x'], 'Stealth', null), monthly('b2', '2', ['Stealth', 'x'], 'Stealth', null), monthly('b3', '2', ['Stealth', 'other'], 'Stealth', null),
    ], [], profile, now);
    expect(digest.companies.map((company) => company.openings.map((opening) => opening.id)).flat().sort()).toEqual(['a2', 'b2', 'b3']);
    expect(digest.leftOut.repeated).toBe(2);
    expect(digest.companies.filter((company) => !company.identified)).toHaveLength(2);
  });

  it('flags a possible repeat and an early-stage company without sponsorship', () => {
    const digest = buildDigest([input('1', { description: 'We are pre-seed.' })], [{ id: 't', title: 'Backend Engineer', employer: 'Harbor Fictional', companyId: null, urls: [] }], profile, now);
    const text = renderDigest(digest, [], now, true);
    expect(text).toContain('may repeat “Backend Engineer” at Harbor Fictional, which you already track');
    expect(text).toContain('risky for a first move: “We are pre-seed.”');
  });

  it('links every quote, marks Swedish ads and says when a source was incomplete', () => {
    const digest = buildDigest([input('1', { title: 'Backendutvecklare', description: 'We sponsor visas.', raw: { must_have: { languages: ['Svenska'] } } })], [], profile, now);
    const text = renderDigest(digest, [{ name: 'Fictional source', status: 'PARTIAL', lastSuccessAt: null }], now, false);
    expect(text).toContain('**Why it fits:** In the Stockholm area; title matches your target roles; says it sponsors visas.');
    expect(text).toContain('“We sponsor visas.” ([source](<https://ads.example.com/1>))');
    expect(text).toContain('Swedish likely needed');
    expect(text).toContain('**latest collection was not complete (partial)**');
    expect(text).toContain('1 of them not seen in an earlier digest');
  });

  it('keeps ad text from adding links, headings or markup', () => {
    const text = renderDigest(buildDigest([input('1', { employer: '# [x](https://evil.example)\n# <img src=x>', title: 'Backend Engineer](https://evil.example) `x`', canonicalUrl: 'https://ads.example.com/1>)<b>' })], [], profile, now), [], now, true);
    expect(text).not.toMatch(/(?<!\\)\]\((?!<https:\/\/ads\.example\.com\/)/);
    expect(text).not.toMatch(/(^|[^\\])<img/);
    expect(text.split('\n').filter((line) => line.startsWith('#'))).toHaveLength(4);
  });
});
