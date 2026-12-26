import type { EuropeMatch, IndiaMatch } from '@career-radar/contracts';

type Located = Pick<EuropeMatch, 'location' | 'facts'>;

// Sources often repeat a place inside a combined "A; B" value.
export const places = ({ location, facts }: Located): string[] =>
  [...new Set([location ?? '', ...facts.locations].flatMap(value => value.split(';')).map(value => value.trim()).filter(Boolean))];

// Sources use old and new names for the same city. Every name here belongs to the India market (location-market-v2).
const indianCities: Record<string, string> = {
  bengaluru: 'Bengaluru', bangalore: 'Bengaluru', hyderabad: 'Hyderabad', mumbai: 'Mumbai', pune: 'Pune', chennai: 'Chennai', kolkata: 'Kolkata',
  delhi: 'Delhi', gurugram: 'Gurugram', gurgaon: 'Gurugram', noida: 'Noida', lucknow: 'Lucknow', ahmedabad: 'Ahmedabad', jaipur: 'Jaipur',
  kochi: 'Kochi', coimbatore: 'Coimbatore', indore: 'Indore', chandigarh: 'Chandigarh',
};
const cityName = new RegExp(`\\b(?:${Object.keys(indianCities).join('|')})\\b`, 'gi');
const citiesIn = (text: string): string[] => [...new Set((text.match(cityName) ?? []).map(name => indianCities[name.toLowerCase()]!))];

// The places an India job is counted under in the filter. A remote job in Bengaluru counts under both.
export function indiaPlaces(match: IndiaMatch): string[] {
  const cities = citiesIn(places(match).join('; '));
  return [
    ...(cities.length || !match.inIndia ? cities : ['Other places in India']),
    ...(match.facts.workplace === 'REMOTE' || !match.inIndia ? ['Remote'] : []),
  ];
}

// One posting can spell a city two ways: "Dublin" and "Dublin, Ireland", "Bangalore, IN" and "Bengaluru, Karnataka, India".
function samePlace(kept: string, next: string): boolean {
  const [first, second] = [kept, next].map(value => value.toLowerCase().split(',').map(part => part.trim()));
  const [city] = citiesIn(kept);
  if (city && (citiesIn(next).join() === city || next.toLowerCase() === 'india')) return true;
  if (first![0] !== second![0]) return false;
  return first!.length === 1 || second!.length === 1 || first!.at(-1) === second!.at(-1);
}

export function shortPlace(match: Located, limit = 1): string {
  const all = places(match).reduce<string[]>((kept, place) => kept.some(item => samePlace(item, place)) ? kept : [...kept, place], []);
  if (!all.length) return 'Location not provided';
  return all.slice(0, limit).join('; ') + (all.length > limit ? ` and ${all.length - limit} more` : '');
}
