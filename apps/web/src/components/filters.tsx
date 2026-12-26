'use client';

import { datasetOptions, freshnessOptions, listingOptions, marketOptions, resetSearchHref } from '../lib/presentation';
import type { DatasetOption, Filters } from '../lib/presentation';

export function SearchFilters({ filters, sourceScope }: { filters: Filters; sourceScope?: DatasetOption | undefined }) {
  const active = { workplace: filters.workplace, dataset: filters.dataset !== 'real', market: filters.market,
    sponsorship: filters.sponsorship, freshness: filters.freshness, listing: filters.listing !== 'all' };
  const hasSearch = filters.title || filters.location || filters.source || active.workplace || active.market
    || active.sponsorship || active.freshness || active.listing;
  return <form className="filters" action="/" method="get" aria-label="Filter jobs" key={JSON.stringify(filters)}>
    <div className="search-fields">
      <input className="field" name="title" aria-label="Job title" placeholder="Job title" defaultValue={filters.title} maxLength={200} />
      <input className="field" name="location" aria-label="Location keyword" placeholder="City, country or region" defaultValue={filters.location} maxLength={200} />
      <button className="button go" type="submit">Search</button>
    </div>
    <div className="filter-options">
      <select className="field" data-active={Boolean(active.workplace)} name="workplace" aria-label="Workplace" defaultValue={filters.workplace} onChange={(event) => event.currentTarget.form?.requestSubmit()}><option value="">All workplaces</option><option value="REMOTE">Remote</option><option value="REMOTE,UNKNOWN">Remote or unspecified</option><option value="HYBRID">Hybrid</option><option value="HYBRID,UNKNOWN">Hybrid or unspecified</option><option value="ON_SITE">On-site</option><option value="ON_SITE,UNKNOWN">On-site or unspecified</option><option value="UNKNOWN">Unspecified</option></select>
      <select className="field" data-active={Boolean(active.dataset)} name="dataset" aria-label="Dataset" defaultValue={filters.dataset}
        onChange={({ currentTarget }) => {
          const form = currentTarget.form;
          const source = form?.elements.namedItem('source');
          if (source instanceof HTMLInputElement) {
            source.disabled = currentTarget.value !== 'all' && currentTarget.value !== sourceScope;
          }
          form?.requestSubmit();
        }}>{Object.entries(datasetOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      <select className="field" data-active={Boolean(active.market)} name="market" aria-label="Market" defaultValue={filters.market} onChange={(event) => event.currentTarget.form?.requestSubmit()}><option value="">All markets</option>{Object.entries(marketOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      <select className="field" data-active={Boolean(active.sponsorship)} name="sponsorship" aria-label="Sponsorship" defaultValue={filters.sponsorship} onChange={(event) => event.currentTarget.form?.requestSubmit()}><option value="">Any sponsorship</option><option value="OFFERED">Sponsorship offered</option><option value="INDICATED">Visa support indicated</option><option value="NOT_OFFERED">No sponsorship / right to work required</option><option value="UNKNOWN">Not stated or unclear</option></select>
      <select className="field" data-active={Boolean(active.freshness)} name="freshness" aria-label="New or changed" defaultValue={filters.freshness} onChange={(event) => event.currentTarget.form?.requestSubmit()}><option value="">Any time</option>{Object.entries(freshnessOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      <select className="field" data-active={Boolean(active.listing)} name="listing" aria-label="Listing" defaultValue={filters.listing} onChange={(event) => event.currentTarget.form?.requestSubmit()}>{Object.entries(listingOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      {sourceScope && filters.source && <input type="hidden" name="source" value={filters.source} />}
      <input type="hidden" name="limit" value={filters.limit} />
      {hasSearch && <a href={resetSearchHref(filters)} className="link">Clear filters</a>}
      {active.dataset && <a href="/" className="link">Reset to employer jobs</a>}
    </div>
  </form>;
}
