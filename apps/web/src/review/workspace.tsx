'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useActionState, useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { MatchReviewAction, MatchTrack } from '@career-radar/contracts';
import { EmployerMark } from '../components/employer-mark';
import { SortHeader } from '../components/sort-header';
import { shortPlace } from '../lib/places';
import { dayLabel, formatDate } from '../lib/presentation';
import { readSort, setUrl } from '../lib/url-state';
import { visaAnswer, visaFilters } from '../lib/visa';
import type { VisaKind } from '../lib/visa';
import { reviewMatch } from './actions';
import { defaultSort, orderJobs, sortColumns } from './order';
import { Reader } from './reader';
import { tracks } from './tracks';
import type { JobMatch } from './tracks';
import { views } from './views';
import type { MatchIndex, View } from './views';

const choices = [['SAVE', 'Save'], ['VERIFY', 'Verify later'], ['DISMISS', 'Dismiss']] as const;
const done: Record<MatchReviewAction, (job: string) => string> = {
  CLEAR: job => `Moved ${job} back to review`, SAVE: job => `Saved ${job}`,
  VERIFY: job => `Moved ${job} to Verify later`, DISMISS: job => `Dismissed ${job}`,
};
const states = { yes: 'ok', check: 'warn', silent: 'plain' } as const;
const headHeight = 36;
// Column widths. Grouped, the company moves out of its own column and the job titles get the space.
const columns = { grouped: { visa: '50% 18% 17% 15%', plain: '60% 23% 17%' }, flat: { visa: '37% 17% 16% 15% 15%', plain: '44% 20% 20% 16%' } } as const;

interface Receipt { posting: string; snapshot: string; job: string; message: string; undo: boolean; error: string }

// The table says what the place alone leaves out: a job abroad that accepts people in India, or a remote one.
function placeNote(match: JobMatch, place: string): string {
  if (!('openToIndia' in match)) return '';
  if (!match.inIndia) return 'Open to India';
  return match.facts.workplace === 'REMOTE' && !/remote/i.test(place) ? 'Remote' : '';
}

export function Workspace({ track, matches, index, view, collectedAt, rules, more }: {
  track: MatchTrack; matches: JobMatch[]; index: MatchIndex[]; view: View; collectedAt: string | null; rules: ReactNode; more: ReactNode;
}) {
  const { path, title, param, placeName, visa: hasVisa, ...words } = tracks[track];
  const params = useSearchParams();
  const list = useRef<HTMLDivElement>(null);
  const reader = useRef<HTMLElement>(null);
  const focusSelection = useRef(false);
  // An unknown place or visa value in a pasted link is ignored, so it can never hide jobs silently.
  const requested = params.get(param) ?? '';
  const place = index.some(item => item.places.includes(requested)) ? requested : '';
  const visaParam = hasVisa ? params.get('visa') : null;
  const visa = visaParam && Object.hasOwn(visaFilters, visaParam) ? visaParam as VisaKind : '';
  const passes = (item: MatchIndex) => (!place || item.places.includes(place)) && (!visa || item.answer === visa);
  const sort = readSort(params.get('sort'), sortColumns.filter(column => hasVisa || column !== 'visa'), defaultSort);
  const grouped = params.get('group') !== 'off';
  const byId = new Map(matches.map(match => [match.postingId, match]));
  const ordered = orderJobs(index.filter(passes), view, sort, grouped).flatMap(job => byId.get(job.id) ?? []);
  const position = Math.max(0, ordered.findIndex(match => match.postingId === params.get('job')));
  const selected = ordered[position];
  // One group per company, or a single group when grouping is off. A company with one job needs no heading.
  const groups: { match: JobMatch; at: number }[][] = [];
  ordered.forEach((match, at) => {
    const group = groups.at(-1);
    if (group && (!grouped || group[0]?.match.employer === match.employer)) group.push({ match, at });
    else groups.push([{ match, at }]);
  });

  // Each place counts the jobs in this list. Places with the most jobs still to review come first and keep their position.
  const listed = index.filter(item => item.view === view && (!visa || item.answer === visa));
  const count = (items: MatchIndex[], value: string) => items.filter(item => item.places.includes(value)).length;
  const waiting = index.filter(item => item.view === 'review');
  const options = [...new Set(index.flatMap(item => item.places))]
    .sort((a, b) => count(waiting, b) - count(waiting, a) || placeName(a).localeCompare(placeName(b)));

  // Scroll the list alone. A selection should never move the page or the open job.
  useEffect(() => {
    const box = list.current;
    const button = box?.querySelector<HTMLButtonElement>('[aria-current=true]');
    const row = button?.closest('tr')?.getBoundingClientRect();
    if (!box || !button || !row) return;
    const area = box.getBoundingClientRect();
    // The column names and the company heading stay at the top and would cover the row.
    const top = area.top + headHeight + (button.closest('tbody')?.querySelector<HTMLElement>('.company-row')?.offsetHeight ?? 0);
    if (row.top < top) box.scrollTop -= top - row.top;
    else if (row.bottom > area.bottom) box.scrollTop += row.bottom - area.bottom + 8;
    if (focusSelection.current) button.focus({ preventScroll: true });
    focusSelection.current = false;
  }, [selected?.postingId, position]);

  const [receipt, submit, pending] = useActionState<Receipt | null, FormData>(async (previous, form) => {
    const posting = String(form.get('posting'));
    const snapshot = String(form.get('snapshot'));
    const action = form.get('action') as MatchReviewAction;
    const undo = form.has('undo');
    const match = byId.get(posting);
    const job = match ? `${match.title} at ${match.employer}` : previous?.job ?? 'this job';
    const error = await reviewMatch(track, form);
    // An undo can fail while another job is open, so its error names the job too.
    if (error) return { posting, snapshot, job, error: undo ? `${job}: ${error}` : error, message: '', undo: undo && !!previous?.undo };
    const next = ordered[position + 1] ?? ordered[position - 1];
    focusSelection.current = true;
    setUrl({ job: undo ? posting : next?.postingId ?? '' }, true);
    return { posting, snapshot, job, error: '', message: done[action](job), undo: view === 'review' && !undo };
  }, null);

  // The confirmation stays while a decision opens the next job. Choosing another job, list or filter, or going Back, closes it.
  const [closed, setClosed] = useState<Receipt | null>(null);
  const shown = receipt === closed ? null : receipt;
  useEffect(() => {
    const close = () => setClosed(receipt);
    window.addEventListener('popstate', close);
    return () => window.removeEventListener('popstate', close);
  }, [receipt]);

  function filter(changes: Record<string, string>) {
    setClosed(receipt);
    setUrl({ ...changes, job: '' });
  }

  function move(to: number) {
    const next = ordered[to];
    if (!next || pending || to === position) return;
    setClosed(receipt);
    focusSelection.current = true;
    setUrl({ job: next.postingId });
  }

  function open(at: number) {
    move(at);
    // On a narrow window the job sits below the list, so bring it into view.
    if (window.matchMedia('(max-width: 960px)').matches) reader.current?.scrollIntoView();
  }

  function viewHref(key: View) {
    const query = new URLSearchParams();
    if (key !== 'review') query.set('show', key);
    if (place) query.set(param, place);
    if (visa) query.set('visa', visa);
    if (sort !== defaultSort) query.set('sort', sort);
    if (!grouped) query.set('group', 'off');
    return query.size ? `${path}?${query}` : path;
  }

  // A date from before the collection year names its year, so an old posting never looks recent.
  function rowDate({ facts }: JobMatch): string {
    const value = facts.postedAt ?? facts.firstSeenAt;
    if (!value) return 'No date';
    return `${facts.postedAt ? '' : 'Seen '}${dayLabel(value, collectedAt ?? value)}`;
  }

  const receiptLine = shown && <div className="receipt" role={shown.error ? 'alert' : 'status'}>
    <span id="receipt">{shown.error || shown.message}</span>
    {shown.undo && <form action={submit}>
      <input type="hidden" name="posting" value={shown.posting} />
      <input type="hidden" name="snapshot" value={shown.snapshot} />
      <input type="hidden" name="undo" value="1" />
      <button name="action" value="CLEAR" aria-describedby="receipt" disabled={pending}>Undo</button>
    </form>}
  </div>;

  function jobRow(match: JobMatch, at: number, alone: boolean) {
    const visa = 'visaOutlook' in match ? visaAnswer(match) : null;
    const where = shortPlace(match);
    const note = placeNote(match, where);
    return <tr key={match.postingId}>
      <th scope="row"><button type="button" className="row-link job" aria-current={at === position ? 'true' : undefined}
        tabIndex={at === position ? 0 : -1} disabled={pending} onClick={() => open(at)}
        onKeyDown={event => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
          event.preventDefault();
          move(at + (event.key === 'ArrowDown' ? 1 : -1));
        }}>{(alone || !grouped) && <EmployerMark employer={match.employer} />}
        <span>{match.title}{alone && <span className="note">{match.employer}</span>}</span></button></th>
      {!grouped && <td><span className="clip" title={match.employer}>{match.employer}</span></td>}
      <td><span className="clip" title={where}>{where}</span>{note && <span className="note">{note}</span>}</td>
      {visa && <td><span className="badge" data-tone={states[visa.answer]}>{visa.tag}</span></td>}
      <td className="end">{rowDate(match)}</td>
    </tr>;
  }

  const header = { sort, onSort: (value: string) => setUrl({ sort: value === defaultSort ? '' : value }, true) };

  return <div className={selected ? 'split' : undefined}>
    <section className="card fill" aria-label="Jobs">
      <div className="card-head">
        <h1>{title}</h1>
        <div className="pickers">
          <label className="labelled">{words.place} <select className="field" aria-label={words.place} value={place} disabled={pending} onChange={event => filter({ [param]: event.target.value })}>
            <option value="">{words.all} ({listed.length})</option>
            {options.map(value => <option key={value} value={value}>{placeName(value)} ({count(listed, value)})</option>)}
          </select></label>
          {hasVisa && <label className="labelled">Visa <select className="field" aria-label="Visa" value={visa} disabled={pending} onChange={event => filter({ visa: event.target.value })}>
            <option value="">Any answer</option>
            {Object.entries(visaFilters).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>}
        </div>
      </div>
      <div className="list-bar"><nav className="tabs" aria-label="Your decisions">{(Object.keys(views) as View[]).map(key =>
        <Link key={key} href={viewHref(key)} prefetch={false} onNavigate={() => setClosed(receipt)} aria-current={key === view ? 'page' : undefined}>
          {views[key]} <span>{index.filter(item => item.view === key && passes(item)).length}</span></Link>)}</nav>
        {selected && <label className="toggle"><input type="checkbox" checked={grouped} disabled={pending}
          onChange={event => setUrl({ group: event.target.checked ? '' : 'off' }, true)} />Group by company</label>}</div>
      <div className="table-scroll" ref={list}>
        {selected ? <table className="table matches-table" style={{ '--columns': columns[grouped ? 'grouped' : 'flat'][hasVisa ? 'visa' : 'plain'] } as CSSProperties}>
          <thead><tr>
            {grouped ? <SortHeader name="company" label="Company" after="/ Job" {...header} />
              : <><th scope="col">Job</th><SortHeader name="company" label="Company" {...header} /></>}
            <th scope="col">Place</th>
            {hasVisa && <SortHeader name="visa" label="Visa" {...header} />}
            <SortHeader name="posted" label="Posted" highFirst end {...header} />
          </tr></thead>
          {groups.map(group => {
            const { employer } = group[0]!.match;
            const heading = grouped && group.length > 1;
            return <tbody key={grouped ? employer : 'all'} data-company={heading || undefined}>
              {heading && <tr className="company-row"><th scope="rowgroup" colSpan={hasVisa ? 4 : 3}>
                <EmployerMark employer={employer} /><span>{employer}</span><span className="note">{group.length} jobs</span></th></tr>}
              {group.map(({ match, at }) => jobRow(match, at, grouped && !heading))}
            </tbody>;
          })}
        </table> : <div className="notice">
          <h2>{!index.length ? 'No matching jobs yet' : visa || place ? `Nothing left in ${views[view]} here` : view === 'review' ? 'You’ve reviewed every job' : `Nothing in ${views[view]} yet`}</h2>
          <p>{!index.length ? 'No stored job passes your filter. Check Sources, or collect again later.'
            : visa || place ? `Pick another ${words.place.toLowerCase()}${hasVisa ? ' or visa answer' : ''} to keep going.` : 'Choose another list, or collect new jobs later.'}</p>
          {(visa || place) && index.length > 0 && <button type="button" className="button" onClick={() => filter({ [param]: '', visa: '' })}>Show {words.all.toLowerCase()}</button>}
          {receiptLine}
        </div>}
      </div>
      <details className="card-foot">
        <summary><span className="link">How jobs are chosen</span>{collectedAt && <span>Collected {formatDate(collectedAt)}</span>}</summary>
        <p>{rules}</p>
        <p>{grouped ? 'Companies with the newest jobs come first, unless you sort by a column. A company keeps its place while you review its jobs.' : 'The newest jobs come first, unless you sort by a column.'} Your skills don’t affect the order. {more}</p>
      </details>
    </section>
    {selected && <article className="card fill reader" ref={reader}>
      <Reader key={selected.snapshotId} match={selected} />
      <footer>
        {receiptLine}
        <form action={submit} aria-label={`Decision for ${selected.title}`} aria-busy={pending}>
          <input type="hidden" name="posting" value={selected.postingId} />
          <input type="hidden" name="snapshot" value={selected.snapshotId} />
          {choices.filter(([value]) => value !== selected.review?.decision).map(([value, label]) =>
            <button key={value} name="action" value={value} disabled={pending} className={value === 'SAVE' ? 'button go' : 'button'}>{label}</button>)}
          {selected.review && <button name="action" value="CLEAR" disabled={pending} className="button">Move back to review</button>}
        </form>
      </footer>
    </article>}
  </div>;
}
