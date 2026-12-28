'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';

export function SortHeader({ name, label, after, sort, onSort, highFirst = false, end = false }: {
  name: string; label: string; after?: string; sort: string; onSort: (sort: string) => void; highFirst?: boolean; end?: boolean;
}) {
  const active = sort.replace(/^-/, '') === name;
  const descending = sort.startsWith('-');
  const next = (active ? !descending : highFirst) ? `-${name}` : name;
  const Arrow = descending ? ArrowDown : ArrowUp;
  return <th scope="col" className={end ? 'end' : undefined} aria-sort={active ? descending ? 'descending' : 'ascending' : undefined}>
    <button type="button" className="sort" onClick={() => onSort(next)}>{label}{active && <Arrow size={13} aria-hidden="true" />}</button>{after}
  </th>;
}
