import type { EuropeMatch } from '@career-radar/contracts';

// Sources often repeat a place inside a combined "A; B" value.
export const places = ({ location, facts }: EuropeMatch): string[] =>
  [...new Set([location ?? '', ...facts.locations].flatMap(value => value.split(';')).map(value => value.trim()).filter(Boolean))];

// One posting can spell a city two ways: "Dublin" and "Dublin, Ireland", or with and without a region.
function samePlace(a: string, b: string): boolean {
  const [first, second] = [a, b].map(value => value.toLowerCase().split(',').map(part => part.trim()));
  if (first![0] !== second![0]) return false;
  return first!.length === 1 || second!.length === 1 || first!.at(-1) === second!.at(-1);
}

export function shortPlace(match: EuropeMatch, limit = 1): string {
  const all = places(match).reduce<string[]>((kept, place) => kept.some(item => samePlace(item, place)) ? kept : [...kept, place], []);
  if (!all.length) return 'Location not provided';
  return all.slice(0, limit).join('; ') + (all.length > limit ? ` and ${all.length - limit} more` : '');
}
