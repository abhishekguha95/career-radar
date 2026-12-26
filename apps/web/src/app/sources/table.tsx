'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { EmployerMark } from '../../components/employer-mark';
import { SortHeader } from '../../components/sort-header';
import type { CollectionState } from '../../lib/presentation';
import { readSort, setUrl } from '../../lib/url-state';

export interface SourceRow {
  id: string; employer: string; href: string; kind: 'employer' | 'discovery' | 'demo'; found: string; feed: string;
  collection: CollectionState; collected: string; jobs: number; remote: number; notSeen: number;
}

const tabs = { all: 'All', attention: 'Need attention', employer: 'Employer feeds', discovery: 'Company discovery', demo: 'Demos and samples' } as const;
type Tab = keyof typeof tabs;
const urgency = { bad: 0, warn: 1, none: 2, ok: 3 } as const;
const byName = (a: SourceRow, b: SourceRow) => a.employer.localeCompare(b.employer, 'en', { sensitivity: 'base' });
const columns: Record<string, (a: SourceRow, b: SourceRow) => number> = {
  company: byName,
  collection: (a, b) => urgency[a.collection.tone] - urgency[b.collection.tone],
  jobs: (a, b) => a.jobs - b.jobs,
  remote: (a, b) => a.remote - b.remote,
  'not-seen': (a, b) => a.notSeen - b.notSeen,
};
const defaultSort = 'collection';

export function SourceTable({ rows }: { rows: SourceRow[] }) {
  const params = useSearchParams();
  const [search, setSearch] = useState(params.get('company') ?? '');
  const show = params.get('show') ?? 'all';
  const tab: Tab = Object.hasOwn(tabs, show) ? show as Tab : 'all';
  const sort = readSort(params.get('sort'), Object.keys(columns), defaultSort);
  const words = search.trim().toLowerCase();
  const found = rows.filter(row => row.employer.toLowerCase().includes(words));
  const inTab = (key: Tab) => found.filter(row => key === 'all' || (key === 'attention' ? ['bad', 'warn'].includes(row.collection.tone) : row.kind === key));
  const direction = sort.startsWith('-') ? -1 : 1;
  const compare = columns[sort.replace(/^-/, '')]!;
  const shown = inTab(tab).sort((a, b) => direction * compare(a, b) || byName(a, b));

  function find(value: string) {
    setSearch(value);
    setUrl({ company: value.trim() }, true);
  }
  const header = { sort, onSort: (value: string) => setUrl({ sort: value === defaultSort ? '' : value }, true) };

  return <section className="card fill" aria-labelledby="sources-title">
    <div className="card-head">
      <h1 id="sources-title">Sources</h1>
      <label className="labelled">Find a company <input type="search" className="field" value={search} onChange={event => find(event.target.value)} maxLength={100} /></label>
    </div>
    <div className="tabs" role="group" aria-label="Show">{(Object.keys(tabs) as Tab[]).filter(key => key !== 'demo' || rows.some(row => row.kind === 'demo')).map(key =>
      <button key={key} type="button" aria-pressed={key === tab} onClick={() => setUrl({ show: key === 'all' ? '' : key }, true)}>{tabs[key]} <span>{inTab(key).length}</span></button>)}</div>
    <div className="table-scroll">
      {shown.length ? <table className="table sources-table" aria-label="Configured sources">
        <colgroup><col style={{ width: '25%' }} /><col style={{ width: '24%' }} /><col style={{ width: '22%' }} /><col style={{ width: '7%' }} /><col style={{ width: '8%' }} /><col style={{ width: '14%' }} /></colgroup>
        <thead><tr>
          <SortHeader name="company" label="Company" {...header} />
          <SortHeader name="collection" label="Collection" {...header} />
          <th scope="col">Found through</th>
          <SortHeader name="jobs" label="Jobs" highFirst end {...header} />
          <SortHeader name="remote" label="Remote" highFirst end {...header} />
          <SortHeader name="not-seen" label="Not seen last time" highFirst end {...header} />
        </tr></thead>
        <tbody>{shown.map(row => <tr key={row.id}>
          <th scope="row"><Link className="row-link" href={row.href} prefetch={false} aria-label={`Browse jobs at ${row.employer}`}><EmployerMark employer={row.employer} /><span>{row.employer}</span></Link></th>
          <td><span className="state"><span className="badge" data-tone={row.collection.tone}>{row.collection.label}</span>{row.collected && <span className="soft">{row.collected}</span>}</span>
            {row.collection.note && <span className="note">{row.collection.note}</span>}</td>
          <td>{row.found}, {row.feed}</td>
          <td className="end">{row.jobs.toLocaleString('en')}</td>
          <td className="end soft">{row.remote.toLocaleString('en')}</td>
          <td className="end soft">{row.notSeen.toLocaleString('en')}</td>
        </tr>)}</tbody>
      </table> : <div className="notice">
        <h2>{words ? 'No company matches' : tab === 'attention' ? 'Nothing needs attention' : 'No sources here'}</h2>
        <p>{words ? 'Check the spelling, or look in all sources.' : tab === 'attention' ? 'The latest collection from every source finished without problems.' : 'Choose another list.'}</p>
        {(words || tab !== 'all') && <button type="button" className="button" onClick={() => { setSearch(''); setUrl({ show: '', company: '' }, true); }}>Show all sources</button>}
      </div>}
    </div>
    <p className="card-foot">“Not seen last time” counts jobs missing from the latest complete collection. They may have closed or been unlisted.</p>
  </section>;
}
