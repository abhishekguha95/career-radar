import type { EuropeMatch, IndiaMatch, MatchTrack } from '@career-radar/contracts';
import { country } from '../components/key-facts';

export type JobMatch = EuropeMatch | IndiaMatch;

// What differs between the two review lists. `place` is the first picker, whose choice lives in the address under `param`.
export const tracks = {
  europe: { path: '/europe', title: 'Jobs abroad', place: 'Country', param: 'country', all: 'All countries', placeName: country, visa: true },
  india: { path: '/india', title: 'India jobs', place: 'Place', param: 'place', all: 'All places', placeName: (name: string) => name, visa: false },
} satisfies Record<MatchTrack, { path: string; title: string; place: string; param: string; all: string; placeName: (value: string) => string; visa: boolean }>;
