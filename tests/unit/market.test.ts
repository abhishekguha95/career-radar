import { describe, expect, it } from 'vitest';
import { assessLocationMarket, normalizeAshby, normalizeLever } from '../../packages/core/src/index.js';

const provenance = (mappingVersion: string) => ({ mode: 'FIXTURE' as const, page: 0, requestUrl: 'fixture://market', mappingVersion, observedAt: '2026-11-08T00:00:00.000Z' });
function lever(location?: string, extra: Record<string, unknown> = {}) {
  return normalizeLever({ id: 'market', text: 'Backend Engineer', hostedUrl: 'https://jobs.example.com/market', categories: { location }, ...extra },
    { provider: 'LEVER', region: 'global', site: 'fixture-market', employer: 'Fictional Co' }, provenance('lever-v1'));
}
const assess = (location?: string, extra?: Record<string, unknown>) => assessLocationMarket(lever(location, extra));

describe('location market signal', () => {
  it.each([
    ['Bengaluru', ['INDIA'], ['IN']],
    ['India, Delhi NCR', ['INDIA'], ['IN']],
    ['India (Remote)', ['INDIA'], ['IN']],
    ['Cardiff, London or Remote (UK)', ['EUROPE'], ['GB']],
    ['Coventry (GB)', ['EUROPE'], ['GB']],
    ['München (DE)', ['EUROPE'], ['DE']],
    ['OSLO, Norway', ['EUROPE'], ['NO']],
    ['Belgrade - Savski Venac, Serbia', ['EUROPE'], ['RS']],
    ['United States - Boston Office', ['OTHER'], ['US']],
    ['Tel Aviv, Israel', ['OTHER'], ['IL']],
    ['Berlin, Germany; India, Bengaluru; United Kingdom', ['INDIA', 'EUROPE'], ['DE', 'GB', 'IN']],
    ['Athens, Greece; Tel Aviv, Israel', ['EUROPE', 'OTHER'], ['GR', 'IL']],
  ])('places %s', (location, markets, countries) => {
    expect(assess(location)).toMatchObject({ context: 'LOCATION_MARKET', markets, countries, reasonCodes: ['LOCATION_TEXT'], classifierVersion: 'location-market-v2' });
  });

  it('records one evidence item per field and country with the matched text', () => {
    expect(assess('Cardiff, London or Remote (UK)').evidence).toEqual([{ field: 'location', text: 'Cardiff', country: 'GB', market: 'EUROPE' }]);
  });

  it('does not treat ambiguous names or state/province codes as countries', () => {
    expect(assess('Atlanta, Georgia')).toMatchObject({ markets: ['OTHER'], countries: ['US'] });
    expect(assess('Tbilisi, Georgia')).toMatchObject({ markets: ['OTHER'], countries: ['GE'] });
    expect(assess('Cagliari (CA)')).toMatchObject({ markets: ['EUROPE'], countries: ['IT'] });
    expect(assess('Springfield (IN)')).toMatchObject({ markets: [], reasonCodes: ['UNRECOGNIZED_LOCATION'] });
    expect(assess('Arlington, TX')).toMatchObject({ markets: [], countries: [] });
  });

  it.each([
    ['London, Canada', ['OTHER'], ['CA']],
    ['London, Ontario', ['OTHER'], ['CA']],
    ['Dublin, California, United States', ['OTHER'], ['US']],
    ['Dublin, California', ['OTHER'], ['US']],
    ['Paris, Texas', ['OTHER'], ['US']],
  ])('lets an explicit country or state decide which city is meant: %s', (location, markets, countries) => {
    expect(assess(location)).toMatchObject({ markets, countries, reasonCodes: ['CITY_CONSTRAINED_BY_COUNTRY', 'LOCATION_TEXT'] });
  });

  it('applies country context per listed place, not across the whole string', () => {
    expect(assess('Dublin, Ireland; Toronto, Canada')).toMatchObject({ markets: ['EUROPE', 'OTHER'], countries: ['CA', 'IE'], reasonCodes: ['LOCATION_TEXT'] });
    expect(assess('Berlin, Vienna, Barcelona')).toMatchObject({ markets: ['EUROPE'], countries: ['AT', 'DE', 'ES'] });
  });

  it.each([['Remote'], ['Worldwide'], ['Anywhere (APAC)']])('keeps %s unknown', (location) => {
    expect(assess(location)).toMatchObject({ markets: [], countries: [], evidence: [], reasonCodes: ['UNRECOGNIZED_LOCATION'] });
  });

  it('keeps a missing location unknown', () => {
    expect(assess(undefined)).toMatchObject({ markets: [], reasonCodes: ['NO_LOCATION'] });
  });

  it('marks a Europe-wide location as Europe without inventing a country', () => {
    expect(assess('Remote Europe')).toMatchObject({ markets: ['EUROPE'], countries: [], reasonCodes: ['EUROPE_REGION_ONLY'] });
  });

  it('uses the Lever country code and every listed location', () => {
    const signal = assess('London', { country: 'GB', categories: { location: 'London', allLocations: ['London', 'Pune'] } });
    expect(signal).toMatchObject({ markets: ['INDIA', 'EUROPE'], countries: ['GB', 'IN'], reasonCodes: ['LOCATION_TEXT', 'SOURCE_COUNTRY_CODE'] });
    expect(signal.evidence).toContainEqual({ field: 'allLocations', text: 'Pune', country: 'IN', market: 'INDIA' });
  });

  it('reads Ashby structured address countries defensively', () => {
    const source = { provider: 'ASHBY' as const, region: 'global' as const, site: 'fixture.market', employer: 'Fictional Co' };
    const record = normalizeAshby({
      id: 'a1', title: 'Engineer', jobUrl: 'https://jobs.example.com/a1', location: 'Harbor Office',
      address: { postalAddress: { addressCountry: 'India' } },
      secondaryLocations: [{ location: 'Remote', address: { postalAddress: { addressCountry: 'Remote in Europe' } } }, { location: 'Elsewhere', address: 7 }],
    }, source, provenance('ashby-v1'));
    expect(assessLocationMarket(record)).toMatchObject({ markets: ['INDIA', 'EUROPE'], countries: ['IN'], reasonCodes: ['EUROPE_REGION_ONLY', 'SOURCE_ADDRESS_COUNTRY', 'UNRECOGNIZED_LOCATION'] });
    // The same raw shape under another mapping is not read.
    expect(assessLocationMarket({ ...record, provenance: provenance('lever-v1') })).toMatchObject({ markets: [], countries: [] });
  });
});
