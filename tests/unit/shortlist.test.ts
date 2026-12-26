import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { searchProfileSchema } from '../../packages/contracts/src/index.js';
import { assessEuropeCandidate, europeMatches, indiaCoverageBy, indiaMatches, roleFit, skillMentioned, skillsMentioned, trialLists } from '../../packages/core/src/shortlist.js';
import type { TrialCandidate } from '../../packages/core/src/shortlist.js';

const profile = searchProfileSchema.parse(JSON.parse(await readFile('fixtures/profiles/example.json','utf8')));
const base: TrialCandidate = {
  id: 'one', snapshotId: 'a', title: 'Backend Engineer', description: 'We build with Python and PostgreSQL.',
  employer: 'Fictional Co', countries: [profile.tracks.europeRelocation.countryPriorityTiers[0]![0]!], indiaRemote: null, sponsorship: null,
};

it('counts India coverage once per posting, separates source identity and retains zero-yield feeds', () => {
  const rows = [
    { ...base, id: 'one', source: 'first', countries: ['IN', 'DE'], indiaRemote: 'ELIGIBLE' },
    { ...base, id: 'two', source: 'first', countries: [], indiaRemote: 'ELIGIBLE', title: 'Staff Backend Engineer' },
    { ...base, id: 'three', source: 'first', countries: ['IN'], title: 'Sales Director' },
    { ...base, id: 'four', source: 'second', countries: [], indiaRemote: 'UNKNOWN' },
  ];
  const { totals, groups } = indiaCoverageBy(rows, profile, row => row.source);
  expect(totals).toEqual({ current: 4, locatedOrExplicitRemote: 3, explicitRemote: 2, targetOrStretchTitle: 2, target: 1, stretch: 1 });
  expect(groups.get('first')).toEqual({ ...totals, current: 3 });
  expect(groups.get('second')).toMatchObject({ current: 1, locatedOrExplicitRemote: 0, targetOrStretchTitle: 0 });
  expect(indiaCoverageBy(rows, profile, row => row.employer).groups.get(base.employer)).toEqual(totals);
});

it('orders the same eligible roles newest first for the baseline and by profile evidence for the shortlist', () => {
  const unrelated = { ...base, id: 'two', snapshotId: 'b', title: 'Office Manager', postedAt: '2026-12-01T00:00:00Z' };
  const refused = { ...base, id: 'three', snapshotId: 'c', sponsorship: 'NOT_OFFERED' };
  const newer = { ...base, id: 'four', snapshotId: 'd', title: 'Backend Engineer, Payments', description: 'Fictional text only.', postedAt: '2026-11-30T00:00:00Z' };
  const older = { ...base, postedAt: null, firstSeenAt: new Date('2026-11-01T00:00:00Z') };
  const result = trialLists([unrelated, refused, older, newer, { ...base, id: 'five', countries: ['IN'] }], profile);
  expect(result.destinationSize).toBe(4);
  expect(result.poolSize).toBe(2);
  expect(result.baseline.map(row => row.id)).toEqual(['four', 'one']);
  expect(result.ranked.map(row => row.candidate.id)).toEqual(['one', 'four']);
  expect(assessEuropeCandidate(base, profile)?.reasons.join(' ')).toContain('PostgreSQL');
});

it('lists every eligible role newest first without the trial cap, keeping each caller field', () => {
  const roles = Array.from({ length: profile.briefing.maximumResultsPerTrack + 2 }, (_, index) => ({
    ...base, id: `role-${index}`, snapshotId: `s${index}`, title: `Backend Engineer ${'I'.repeat(index + 1)} | Team ${index}`,
    postedAt: `2026-11-${String(10 + index).padStart(2, '0')}T00:00:00Z`, location: `Fictional City ${index}`,
  }));
  const copy = { ...roles[0]!, id: 'copy', snapshotId: 'copy' };
  const result = europeMatches([...roles, copy, { ...base, id: 'refused', sponsorship: 'NOT_OFFERED', location: 'Nowhere', postedAt: null }], profile);
  expect(result.duplicateCopies).toBe(1);
  expect(result.roles.map(role => role.id)).toEqual(roles.map(role => role.id).reverse());
  expect(result.roles[0]!.location).toBe(`Fictional City ${roles.length - 1}`);
});

it('lists jobs in India and remote jobs that say they are open to India, newest first', () => {
  const india = { ...base, countries: ['IN'] };
  const jobs = [
    { ...india, id: 'pune', postedAt: '2026-11-01T00:00:00Z' },
    // Same employer and title: in the stored India jobs these were different openings, so both stay.
    { ...india, id: 'other-team', postedAt: '2026-12-01T00:00:00Z' },
    { ...base, id: 'open', countries: [], indiaRemote: 'ELIGIBLE', postedAt: '2026-11-20T00:00:00Z' },
    { ...base, id: 'open-in-sweden', countries: ['SE'], indiaRemote: 'ELIGIBLE', postedAt: '2026-11-10T00:00:00Z' },
    // Neither a visa refusal nor an unclear remote statement removes a job that is in India.
    { ...india, id: 'no-visa', sponsorship: 'NOT_OFFERED', indiaRemote: 'UNKNOWN', postedAt: '2026-10-01T00:00:00Z' },
    { ...base, id: 'remote-unclear', countries: [], indiaRemote: 'UNKNOWN', workplace: 'REMOTE' as const },
    { ...base, id: 'remote-excluded', countries: ['US'], indiaRemote: 'INELIGIBLE' },
    { ...india, id: 'wrong-title', title: 'Office Manager' },
  ];
  expect(indiaMatches(jobs, profile).map(job => job.id)).toEqual(['other-team', 'open', 'open-in-sweden', 'pune', 'no-visa']);
});

it('reports the same skills in one pass as one at a time', () => {
  const text = 'Services in Go and Python on PostgreSQL; the rest of the team uses Kubernetes.';
  const skills = ['Go', 'Python', 'REST', 'PostgreSQL', 'Kubernetes', 'Rust'];
  expect(skillsMentioned(text, skills)).toEqual(skills.filter(skill => skillMentioned(text, skill)));
  expect(skillsMentioned(text, skills)).toEqual(['Go', 'Python', 'PostgreSQL', 'Kubernetes']);
});

it('counts skill names that are ordinary words only in their technical spelling', () => {
  expect(skillMentioned('Services are written in Go and Kotlin.', 'Go')).toBe(true);
  expect(skillMentioned('Experience with Golang.', 'Go')).toBe(true);
  expect(skillMentioned('Work with our Go-to-market team, go beyond and plan the go-live.', 'Go')).toBe(false);
  expect(skillMentioned('Design RESTful APIs.', 'REST')).toBe(true);
  expect(skillMentioned('Work with the rest of the team.', 'REST')).toBe(false);
  expect(skillMentioned('Node.js, Express, PostgreSQL', 'Express')).toBe(true);
  expect(skillMentioned('Express interest; we accept American Express, too.', 'Express')).toBe(false);
  expect(skillMentioned('We use PostgreSQL.', 'postgresql')).toBe(true);
});

it('applies the owner title rules and reads role families from the role, not the team name', () => {
  expect(roleFit('Backend Engineer - Data Platform', profile)).toBe('target');
  expect(roleFit('Staff Backend Engineer', profile)).toBe('stretch');
  expect(roleFit('Backend Engineer (Go)', profile)).toBe('stretch');
  expect(roleFit('Data Engineer - Backend Platform', profile)).toBeNull();
  expect(roleFit('Senior C# Backend Engineer', profile)).toBeNull();
  expect(roleFit('Backend Engineer (Full-Stack)', profile)).toBeNull();
  expect(roleFit('Graduate Backend Engineer', profile)).toBeNull();
  expect(roleFit('Software Engineer, New Grad', profile)).toBeNull();
  expect(roleFit('Backend Engineer - University Grads 2027', profile)).toBeNull();
  expect(roleFit('Backend Engineer - Upgrade Platform', profile)).toBe('target');
});

it('excludes mobile and management roles but keeps backend work for a mobile or sales product', () => {
  const generic = { ...profile, sharedSearch: { ...profile.sharedSearch, targetRoles: ['Senior Software Engineer - Backend', 'Senior Platform Engineer'] } };
  expect(roleFit('Senior Software Engineer', generic)).toBe('target');
  expect(roleFit('Senior Software Engineer, iOS', generic)).toBeNull();
  expect(roleFit('Senior Software Engineer (Android)', generic)).toBeNull();
  expect(roleFit('Software Engineer - Mobile Banking', generic)).toBeNull();
  expect(roleFit('Android Platform Engineer', generic)).toBeNull();
  expect(roleFit('Senior Software Engineer (Backend) - Mobile Banking', generic)).toBe('target');
  expect(roleFit('Platform Engineer - Mobile Payments', generic)).toBe('target');
  expect(roleFit('Backend Engineer - Mobile Banking', profile)).toBe('target');
  expect(roleFit('Mobile Backend Engineer', profile)).toBe('target');
  expect(roleFit('Backend Engineer - Sales Platform', profile)).toBe('target');
  expect(roleFit('Backend Engineering Manager', profile)).toBeNull();
  expect(roleFit('Engineering Manager, Backend', profile)).toBeNull();
});

it('keeps a Java or Kotlin role only with a sponsorship statement, as a stretch', () => {
  const jvm = { ...base, title: 'Backend Engineer (Kotlin)' };
  expect(assessEuropeCandidate(jvm, profile)).toBeNull();
  expect(assessEuropeCandidate({ ...jvm, sponsorship: 'INDICATED' }, profile)?.reasons[0]).toContain('stretch');
});

it('merges same-title jobs only when their descriptions match too', () => {
  const text = 'We run the billing platform and turn customer usage into invoices for every region that we serve today.';
  const jobs = [
    { ...base, id: 'billing', description: text },
    // A copy for another office changes a line, not the job.
    { ...base, id: 'copy', description: `${text} Based in Berlin.` },
    { ...base, id: 'search', description: 'We are building a new search team that makes vector search easier to understand and to operate.' },
    { ...base, id: 'no-text', description: null },
    { ...base, id: 'also-no-text', description: '' },
  ];
  const result = europeMatches(jobs, profile);
  expect(result.roles.map(role => role.id)).toEqual(['billing', 'search', 'no-text', 'also-no-text']);
  expect(result.duplicateCopies).toBe(1);
});

it('treats per-country copies and same-title reposts as one card, keeping the preferred destination', () => {
  const [first, second] = profile.tracks.europeRelocation.countryPriorityTiers.map(tier => tier[0]!);
  const preferred = { ...base, id: 'uk', snapshotId: 'u', title: 'Backend Engineer | First | Remote', countries: [first!] };
  const copy = { ...base, id: 'de', snapshotId: 'g', title: 'Backend Engineer | Second | Remote', countries: [second!], postedAt: '2026-12-01T00:00:00Z' };
  const result = trialLists([copy, preferred, { ...base, id: 'other', employer: 'Another Fictional Co' }], profile);
  expect(result.duplicateCopies).toBe(1);
  expect(result.ranked.map(row => row.candidate.id)).toEqual(['uk', 'other']);
  expect(result.baseline.map(row => row.id)).not.toContain('de');
});
