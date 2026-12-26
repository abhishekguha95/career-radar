'use client';

import { ChevronDown, MapPin, Search } from 'lucide-react';
import { datasetOptions, freshnessOptions, listingOptions, marketOptions } from '../lib/presentation';
import type { Filters } from '../lib/presentation';

export function SearchFilters({ filters }: { filters: Filters }) {
  const active = { workplace: filters.workplace, dataset: filters.dataset !== 'real', market: filters.market,
    sponsorship: filters.sponsorship, freshness: filters.freshness, listing: filters.listing !== 'all' };
  return <form className="filters" action="/" method="get" aria-label="Filter opportunities" key={JSON.stringify(filters)}>
    <div className="search-fields"><label className="input-shell"><Search size={17} aria-hidden="true" /><input name="title" aria-label="Job title" placeholder="Search job titles…" defaultValue={filters.title} maxLength={200} /></label><label className="input-shell location-input"><MapPin size={17} aria-hidden="true" /><input name="location" aria-label="Location keyword" placeholder="City, country or region" defaultValue={filters.location} maxLength={200} /></label><button className="button button-green" type="submit">Search</button></div>
    <div className="filter-options">
      <label data-active={Boolean(active.workplace)}><select name="workplace" aria-label="Workplace" defaultValue={filters.workplace} onChange={(event) => event.currentTarget.form?.requestSubmit()}><option value="">All workplaces</option><option value="REMOTE">Remote</option><option value="REMOTE,UNKNOWN">Remote or unspecified</option><option value="HYBRID">Hybrid</option><option value="HYBRID,UNKNOWN">Hybrid or unspecified</option><option value="ON_SITE">On-site</option><option value="ON_SITE,UNKNOWN">On-site or unspecified</option><option value="UNKNOWN">Unspecified</option></select><ChevronDown size={14} aria-hidden="true" /></label>
      <label data-active={Boolean(active.dataset)}><select name="dataset" aria-label="Dataset" defaultValue={filters.dataset} onChange={(event) => event.currentTarget.form?.requestSubmit()}>{Object.entries(datasetOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><ChevronDown size={14} aria-hidden="true" /></label>
      <label data-active={Boolean(active.market)}><select name="market" aria-label="Market" defaultValue={filters.market} onChange={(event) => event.currentTarget.form?.requestSubmit()}><option value="">All markets</option>{Object.entries(marketOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><ChevronDown size={14} aria-hidden="true" /></label>
      <label data-active={Boolean(active.sponsorship)}><select name="sponsorship" aria-label="Sponsorship" defaultValue={filters.sponsorship} onChange={(event) => event.currentTarget.form?.requestSubmit()}><option value="">Any sponsorship</option><option value="OFFERED">Sponsorship offered</option><option value="INDICATED">Visa support indicated</option><option value="NOT_OFFERED">No sponsorship / right to work required</option><option value="UNKNOWN">Not stated or unclear</option></select><ChevronDown size={14} aria-hidden="true" /></label>
      <label data-active={Boolean(active.freshness)}><select name="freshness" aria-label="New or changed" defaultValue={filters.freshness} onChange={(event) => event.currentTarget.form?.requestSubmit()}><option value="">Any time</option>{Object.entries(freshnessOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><ChevronDown size={14} aria-hidden="true" /></label>
      <label data-active={Boolean(active.listing)}><select name="listing" aria-label="Listing" defaultValue={filters.listing} onChange={(event) => event.currentTarget.form?.requestSubmit()}>{Object.entries(listingOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><ChevronDown size={14} aria-hidden="true" /></label>
      {filters.source && <input type="hidden" name="source" value={filters.source} />}
      <input type="hidden" name="limit" value={filters.limit} />
      {(filters.title || filters.location || filters.source || Object.values(active).some(Boolean)) && <a href="/" className="clear-filters">Clear filters</a>}
    </div>
  </form>;
}
