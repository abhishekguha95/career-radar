import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { searchProfileSchema } from '../../packages/contracts/src/index.js';
import { assessEuropeCandidate, trialLists } from '../../packages/core/src/shortlist.js';
import type { TrialCandidate } from '../../packages/core/src/shortlist.js';

const profile = searchProfileSchema.parse(JSON.parse(await readFile('fixtures/profiles/example.json','utf8')));
const base: TrialCandidate = {
  id: 'one', snapshotId: 'a', title: 'Backend Engineer', description: 'We build with Python and PostgreSQL.',
  employer: 'Fictional Co', countries: [profile.tracks.europeRelocation.countryPriorityTiers[0]![0]!], indiaRemote: null, sponsorship: null,
};

it('compares the same destination pool and retains a technically relevant role with missing sponsorship', () => {
  const unrelated = { ...base, id: 'two', title: 'Office Manager' };
  const refused = { ...base, id: 'three', sponsorship: 'NOT_OFFERED' };
  const result = trialLists([unrelated,refused,base,{...base,countries:['IN']}],profile);
  expect(result.poolSize).toBe(3);
  expect(result.baseline[0]).toBe(unrelated);
  expect(result.ranked.map(row => row.candidate.id)).toEqual(['one']);
  expect(assessEuropeCandidate(base, profile)?.reasons.join(' ')).toContain('PostgreSQL');
});
