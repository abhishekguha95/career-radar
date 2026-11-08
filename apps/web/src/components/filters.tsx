'use client';

import { Search, SlidersHorizontal } from 'lucide-react';
import { datasetOptions, freshnessOptions, listingOptions, marketOptions } from '../lib/presentation';
import type { Filters } from '../lib/presentation';

export function SearchFilters({ filters }: { filters: Filters }) {
  return <form className="filters" action="/" method="get" aria-label="Filter opportunities" key={JSON.stringify(filters)}>
    <div className="search-fields"><label className="input-shell"><Search size={17} aria-hidden="true" /><input name="title" aria-label="Job title" placeholder="Search job titles…" defaultValue={filters.title} maxLength={200} /></label><label className="input-shell location-input"><span className="field-caption">Location</span><input name="location" aria-label="Location keyword" placeholder="Anywhere" defaultValue={filters.location} maxLength={200} /></label><button className="button button-green" type="submit">Search<ArrowIcon /></button></div>
    <div className="filter-options"><span className="filter-caption"><SlidersHorizontal size={14} aria-hidden="true" />Refine</span>
      <label><span className="sr-only">Workplace</span><select name="workplace" aria-label="Workplace" defaultValue={filters.workplace} onChange={(event) => event.currentTarget.form?.requestSubmit()}><option value="">All workplaces</option><option value="REMOTE">Remote</option><option value="REMOTE,UNKNOWN">Remote or unspecified</option><option value="HYBRID">Hybrid</option><option value="HYBRID,UNKNOWN">Hybrid or unspecified</option><option value="ON_SITE">On-site</option><option value="ON_SITE,UNKNOWN">On-site or unspecified</option><option value="UNKNOWN">Unspecified</option></select></label>
      <label><span className="sr-only">Dataset</span><select name="dataset" aria-label="Dataset" defaultValue={filters.dataset} onChange={(event) => event.currentTarget.form?.requestSubmit()}>{Object.entries(datasetOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label><span className="sr-only">Market</span><select name="market" aria-label="Market" defaultValue={filters.market} onChange={(event) => event.currentTarget.form?.requestSubmit()}><option value="">All markets</option>{Object.entries(marketOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label><span className="sr-only">Sponsorship</span><select name="sponsorship" aria-label="Sponsorship" defaultValue={filters.sponsorship} onChange={(event) => event.currentTarget.form?.requestSubmit()}><option value="">Any sponsorship statement</option><option value="OFFERED">Sponsorship offered</option><option value="INDICATED">Visa support indicated</option><option value="NOT_OFFERED">No sponsorship / right to work required</option><option value="UNKNOWN">Not stated or unclear</option></select></label>
      <label><span className="sr-only">New or changed</span><select name="freshness" aria-label="New or changed" defaultValue={filters.freshness} onChange={(event) => event.currentTarget.form?.requestSubmit()}><option value="">Any time</option>{Object.entries(freshnessOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label><span className="sr-only">Listing</span><select name="listing" aria-label="Listing" defaultValue={filters.listing} onChange={(event) => event.currentTarget.form?.requestSubmit()}>{Object.entries(listingOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      {filters.source && <input type="hidden" name="source" value={filters.source} />}
      <input type="hidden" name="limit" value={filters.limit} />
      {(filters.title || filters.location || filters.workplace || filters.dataset !== 'real' || filters.listing !== 'all' || filters.market || filters.sponsorship || filters.freshness || filters.source) && <a href="/" className="clear-filters">Clear filters</a>}
    </div>
  </form>;
}
function ArrowIcon() { return <span aria-hidden="true">↗</span>; }
