import type { Market, MarketEvidence, MarketSignal, NormalizedRecord } from '@career-radar/contracts';

import { activeDetectorVersions } from '@career-radar/contracts';

export const LOCATION_MARKET_CLASSIFIER_VERSION = activeDetectorVersions.LOCATION_MARKET;
const DISCLAIMER = 'Derived from source location fields only. A market is where the source places the role, not where you may legally work or be hired from.';

// UK & Europe: EU, EEA, Switzerland, the UK and other states wholly in Europe. Transcontinental or
// Middle Eastern states (Türkiye, Georgia, Azerbaijan, Kazakhstan, Israel) are OTHER.
const europe = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
  'IS', 'LI', 'NO', 'CH', 'GB', 'AL', 'BA', 'ME', 'MK', 'RS', 'XK', 'MD', 'UA', 'BY', 'AD', 'MC', 'SM',
]);
export function marketOf(country: string): Market { return country === 'IN' ? 'INDIA' : europe.has(country) ? 'EUROPE' : 'OTHER'; }

// Unambiguous names only. Ambiguous ones (Georgia, Birmingham, Cambridge, Washington, bare state codes) are omitted.
const countryNames: Record<string, string> = {
  india: 'IN', bharat: 'IN',
  'united kingdom': 'GB', uk: 'GB', 'great britain': 'GB', britain: 'GB', england: 'GB', scotland: 'GB', wales: 'GB', 'northern ireland': 'GB',
  ireland: 'IE', 'republic of ireland': 'IE', germany: 'DE', deutschland: 'DE', france: 'FR', netherlands: 'NL', 'the netherlands': 'NL', holland: 'NL',
  spain: 'ES', portugal: 'PT', italy: 'IT', sweden: 'SE', denmark: 'DK', norway: 'NO', finland: 'FI', iceland: 'IS', estonia: 'EE', latvia: 'LV', lithuania: 'LT',
  poland: 'PL', czechia: 'CZ', 'czech republic': 'CZ', slovakia: 'SK', slovenia: 'SI', croatia: 'HR', hungary: 'HU', romania: 'RO', bulgaria: 'BG', greece: 'GR',
  cyprus: 'CY', malta: 'MT', austria: 'AT', switzerland: 'CH', belgium: 'BE', luxembourg: 'LU', serbia: 'RS', albania: 'AL', 'north macedonia': 'MK',
  'bosnia and herzegovina': 'BA', montenegro: 'ME', kosovo: 'XK', moldova: 'MD', ukraine: 'UA',
  'united states': 'US', 'united states of america': 'US', usa: 'US', us: 'US', canada: 'CA', mexico: 'MX', brazil: 'BR', colombia: 'CO', argentina: 'AR', chile: 'CL',
  australia: 'AU', 'new zealand': 'NZ', singapore: 'SG', japan: 'JP', china: 'CN', 'hong kong': 'HK', taiwan: 'TW', malaysia: 'MY', indonesia: 'ID', thailand: 'TH',
  vietnam: 'VN', philippines: 'PH', 'south korea': 'KR', israel: 'IL', 'united arab emirates': 'AE', uae: 'AE', 'saudi arabia': 'SA', qatar: 'QA', egypt: 'EG',
  'south africa': 'ZA', nigeria: 'NG', kenya: 'KE', mauritius: 'MU', kazakhstan: 'KZ', azerbaijan: 'AZ', armenia: 'AM', turkey: 'TR', turkiye: 'TR', pakistan: 'PK',
  bangladesh: 'BD', 'sri lanka': 'LK',
};
const cities: Record<string, string> = {
  // India
  bengaluru: 'IN', bangalore: 'IN', hyderabad: 'IN', mumbai: 'IN', pune: 'IN', chennai: 'IN', kolkata: 'IN', delhi: 'IN', 'new delhi': 'IN', 'delhi ncr': 'IN',
  gurgaon: 'IN', gurugram: 'IN', noida: 'IN', lucknow: 'IN', ahmedabad: 'IN', jaipur: 'IN', kochi: 'IN', coimbatore: 'IN', indore: 'IN', chandigarh: 'IN',
  // UK
  london: 'GB', 'greater london': 'GB', 'south east london': 'GB', manchester: 'GB', edinburgh: 'GB', glasgow: 'GB', cardiff: 'GB', bristol: 'GB', leeds: 'GB',
  sheffield: 'GB', liverpool: 'GB', nottingham: 'GB', leicester: 'GB', coventry: 'GB', brighton: 'GB', belfast: 'GB', 'milton keynes': 'GB', 'the midlands': 'GB',
  // Rest of Europe
  dublin: 'IE', cork: 'IE', galway: 'IE', berlin: 'DE', munich: 'DE', munchen: 'DE', hamburg: 'DE', cologne: 'DE', koln: 'DE', frankfurt: 'DE', 'frankfurt am main': 'DE',
  dusseldorf: 'DE', stuttgart: 'DE', leipzig: 'DE', dortmund: 'DE', essen: 'DE', bonn: 'DE', munster: 'DE', nuremberg: 'DE', nurnberg: 'DE', bielefeld: 'DE',
  mainz: 'DE', wiesbaden: 'DE', amsterdam: 'NL', rotterdam: 'NL', utrecht: 'NL', eindhoven: 'NL', 'the hague': 'NL', paris: 'FR', lyon: 'FR', lille: 'FR', toulouse: 'FR',
  rennes: 'FR', nantes: 'FR', marseille: 'FR', madrid: 'ES', barcelona: 'ES', bilbao: 'ES', malaga: 'ES', lisbon: 'PT', lisboa: 'PT', porto: 'PT', milan: 'IT', rome: 'IT',
  roma: 'IT', turin: 'IT', verona: 'IT', cagliari: 'IT', fermo: 'IT', teramo: 'IT', ancarano: 'IT', 'ascoli piceno': 'IT', 'san benedetto del tronto': 'IT', stockholm: 'SE', solna: 'SE', gothenburg: 'SE', malmo: 'SE', copenhagen: 'DK', aarhus: 'DK', aalborg: 'DK', odense: 'DK', oslo: 'NO',
  bergen: 'NO', trondheim: 'NO', stavanger: 'NO', helsinki: 'FI', espoo: 'FI', tampere: 'FI', tallinn: 'EE', riga: 'LV', vilnius: 'LT', warsaw: 'PL', krakow: 'PL',
  wroclaw: 'PL', gdansk: 'PL', prague: 'CZ', brno: 'CZ', bratislava: 'SK', kosice: 'SK', trnava: 'SK', ljubljana: 'SI', zagreb: 'HR', split: 'HR', rijeka: 'HR',
  budapest: 'HU', bucharest: 'RO', 'cluj-napoca': 'RO', cluj: 'RO', timisoara: 'RO', sofia: 'BG', athens: 'GR', vienna: 'AT', wien: 'AT', zurich: 'CH', geneva: 'CH',
  basel: 'CH', brussels: 'BE', antwerp: 'BE', reykjavik: 'IS', belgrade: 'RS', 'novi sad': 'RS', kragujevac: 'RS', tirana: 'AL', skopje: 'MK', nicosia: 'CY',
  limassol: 'CY', larnaca: 'CY', paphos: 'CY', valletta: 'MT', birkirkara: 'MT', kyiv: 'UA',
  // Elsewhere
  'new york': 'US', 'new york city': 'US', nyc: 'US', 'san francisco': 'US', 'los angeles': 'US', seattle: 'US', chicago: 'US', boston: 'US', austin: 'US',
  atlanta: 'US', houston: 'US', denver: 'US', 'washington d.c.': 'US', 'washington dc': 'US', toronto: 'CA', vancouver: 'CA', montreal: 'CA', ottawa: 'CA',
  'mexico city': 'MX', 'sao paulo': 'BR', bogota: 'CO', sydney: 'AU', melbourne: 'AU', tokyo: 'JP', shanghai: 'CN', beijing: 'CN', jakarta: 'ID', bangkok: 'TH',
  'kuala lumpur': 'MY', dubai: 'AE', 'abu dhabi': 'AE', riyadh: 'SA', 'tel aviv': 'IL', 'tel aviv-yafo': 'IL', haifa: 'IL', 'ramat gan': 'IL', ebene: 'MU',
  irvine: 'US', charlotte: 'US', baltimore: 'US',
  almaty: 'KZ', astana: 'KZ', 'nur-sultan': 'KZ', tbilisi: 'GE', batumi: 'GE', baku: 'AZ', istanbul: 'TR',
};
// States and provinces act as country context ("Dublin, California" is not Ireland). Georgia is omitted: it is also a country.
const subdivisions: Record<string, string> = {
  california: 'US', texas: 'US', illinois: 'US', massachusetts: 'US', colorado: 'US', 'north carolina': 'US', 'new jersey': 'US', florida: 'US',
  oregon: 'US', pennsylvania: 'US', virginia: 'US', ohio: 'US', michigan: 'US', minnesota: 'US', arizona: 'US', utah: 'US',
  ontario: 'CA', quebec: 'CA', 'british columbia': 'CA', alberta: 'CA', 'new south wales': 'AU',
};
// A trailing parenthesized ISO code, as in "Coventry (GB)". CA and IN are excluded: they are also province/state codes.
const parenthesizedCodes = new Set(['GB', 'UK', 'DE', 'FR', 'IT', 'ES', 'PT', 'NL', 'IE', 'SE', 'DK', 'NO', 'FI', 'PL', 'CZ', 'AT', 'CH', 'BE', 'JP', 'US', 'SG', 'AU']);
// Matched after noise words such as "remote" are removed.
const europeRegion = new Set(['europe', 'in europe', 'across europe', 'european union', 'eu', 'eea']);
const noise = /\b(?:remote|hybrid|office|local|home-based|based|nationwide|onsite|on-site)\b/g;

function key(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(noise, ' ').replace(/^[\s\-–—]+|[\s\-–—]+$/g, '').replace(/\s+/g, ' ').trim();
}
// COUNTRY: a country name, code or subdivision (explicit context); CITY: a city name; REGION: Europe as a whole.
interface Match { kind: 'COUNTRY' | 'CITY' | 'REGION'; country: string | null }
function lookup(segment: string): Match | null {
  const code = /\(([A-Z]{2})\)\s*$/.exec(segment)?.[1];
  if (code && parenthesizedCodes.has(code)) return { kind: 'COUNTRY', country: code === 'UK' ? 'GB' : code };
  const name = key(segment.replace(/\([^)]*\)/g, ' '));
  if (!name) return null;
  const country = countryNames[name] ?? subdivisions[name];
  if (country) return { kind: 'COUNTRY', country };
  if (cities[name]) return { kind: 'CITY', country: cities[name] };
  return europeRegion.has(name) ? { kind: 'REGION', country: null } : null;
}

// One place string may list several places: "Berlin, Germany; London, United Kingdom".
const subPlaces = (place: string): string[] => place.split(/[;|]/).map((part) => part.trim()).filter(Boolean);
// Split one place into candidate names: "Cardiff, London or Remote (UK)" -> Cardiff, London, Remote (UK), UK.
function segments(place: string): string[] {
  const parts = place.split(/[,/]|\s+or\s+|\s+[-–—]\s+/i).map((part) => part.trim()).filter(Boolean);
  const inner = [...place.matchAll(/\(([^)]{1,60})\)/g)].map((match) => match[1]!.trim());
  return [...parts, ...inner];
}

// "City, ST" with a United States state code. Codes that are also European country codes (DE, MT, MD) are left out.
const usState = /,\s*(?:CA|WA|NY|TX|MA|CO|IL|NC|NJ|VA|GA|OR|PA|AZ|UT|OH|MI|MN|FL|TN|WI|DC)$/;
// The places named in free text such as "HYBRID (Berlin) or REMOTE (US/EU)". Unrecognized text yields nothing.
export function placesNamed(text: string): string[] {
  const plain = text.replace(/\bU\.S\.(?:A\.)?/g, 'US').replace(/\b(?:(?:SF|San Francisco) )?Bay Area\b|\bSF\b/g, 'San Francisco');
  return plain.split(/[();&+:/→]|\s[–—-]\s|\b(?:in|and|or|near|from|only|based|preferred|anywhere)\b/i).map((part) => part.replace(/^[\s,.-]+|[\s,.-]+$/g, ''))
    .flatMap((part) => !part || part.length > 120 ? [] : segments(part).some(lookup) ? [part] : usState.test(part) ? [`${part}, United States`] : []);
}

function addressCountries(record: NormalizedRecord): string[] {
  // Ashby's structured addresses carry country names; read them defensively from the raw snapshot.
  if (!record.provenance.mappingVersion.startsWith('ashby-')) return [];
  const read = (value: unknown): string | null => {
    if (!value || typeof value !== 'object') return null;
    const postal = (value as { address?: { postalAddress?: { addressCountry?: unknown } } }).address?.postalAddress?.addressCountry;
    return typeof postal === 'string' && postal.trim() && postal.length <= 100 ? postal.trim() : null;
  };
  const secondary = Array.isArray(record.raw.secondaryLocations) ? record.raw.secondaryLocations.slice(0, 200) : [];
  return [read(record.raw), ...secondary.map(read)].filter((value): value is string => value !== null);
}

export function assessLocationMarket(record: NormalizedRecord): MarketSignal {
  const evidence: MarketEvidence[] = [];
  const reasons = new Set<string>();
  let regionOnly = false;
  // One evidence item per field and country keeps "Remote (UK)" and its inner "UK" from repeating.
  const note = (field: MarketEvidence['field'], text: string, country: string | null, market: Market) => {
    if (!evidence.some((item) => item.field === field && item.country === country && item.market === market)) evidence.push({ field, text: text.slice(0, 200), country, market });
  };
  if (record.job.country && /^[A-Z]{2}$/.test(record.job.country)) {
    note('country', record.job.country, record.job.country, marketOf(record.job.country));
    reasons.add('SOURCE_COUNTRY_CODE');
  }
  for (const name of addressCountries(record)) {
    const match = lookup(name);
    if (match?.country) { note('addressCountry', name, match.country, marketOf(match.country)); reasons.add('SOURCE_ADDRESS_COUNTRY'); }
    else if (match?.kind === 'REGION') { note('addressCountry', name, null, 'EUROPE'); regionOnly = true; }
  }
  const places = [...new Set([record.job.location, ...record.job.allLocations].filter((value): value is string => Boolean(value?.trim())))].slice(0, 100);
  for (const place of places) {
    const field = place === record.job.location ? 'location' : 'allLocations';
    for (const subPlace of subPlaces(place)) {
      const matches = segments(subPlace).map((segment) => ({ segment, match: lookup(segment) }));
      // An explicit country in the same place decides which city is meant ("London, Canada" is not the UK).
      const explicit = new Set(matches.filter(({ match }) => match?.kind === 'COUNTRY').map(({ match }) => match!.country));
      let recognized = false;
      for (const { segment, match } of matches) {
        if (!match) continue;
        recognized = true;
        if (match.kind === 'CITY' && explicit.size && !explicit.has(match.country)) { reasons.add('CITY_CONSTRAINED_BY_COUNTRY'); continue; }
        if (match.country) { note(field, segment, match.country, marketOf(match.country)); reasons.add('LOCATION_TEXT'); }
        else { note(field, segment, null, 'EUROPE'); regionOnly = true; }
      }
      if (!recognized) reasons.add('UNRECOGNIZED_LOCATION');
    }
  }
  const countries = [...new Set(evidence.map((item) => item.country).filter((value): value is string => value !== null))].sort();
  const markets = (['INDIA', 'EUROPE', 'OTHER'] as const).filter((market) => evidence.some((item) => item.market === market));
  if (regionOnly && !countries.some((country) => marketOf(country) === 'EUROPE')) reasons.add('EUROPE_REGION_ONLY');
  if (!places.length && !evidence.length) reasons.add('NO_LOCATION');
  return {
    context: 'LOCATION_MARKET', markets, countries, reasonCodes: [...reasons].sort(), evidence: evidence.slice(0, 30),
    classifierVersion: LOCATION_MARKET_CLASSIFIER_VERSION, disclaimer: DISCLAIMER,
  };
}
