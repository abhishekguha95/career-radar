'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useActionState, useEffect, useRef } from 'react';
import type { EuropeMatch, MatchReviewAction } from '@career-radar/contracts';
import { EmployerMark } from '../../components/employer-mark';
import { country as countryName } from '../../components/key-facts';
import { SortHeader } from '../../components/sort-header';
import { shortPlace } from '../../lib/places';
import { dayLabel, formatDate } from '../../lib/presentation';
import { readSort, setUrl } from '../../lib/url-state';
import { visaAnswer, visaFilters } from '../../lib/visa';
import type { VisaKind } from '../../lib/visa';
import { reviewMatch } from './actions';
import { defaultSort, orderJobs, sortColumns } from './order';
import { Reader } from './reader';
import { views } from './views';
import type { MatchIndex, View } from './views';

const choices = [['SAVE', 'Save'], ['VERIFY', 'Verify later'], ['DISMISS', 'Dismiss']] as const;
const done = { CLEAR: 'Moved back to review', SAVE: 'Saved', VERIFY: 'Moved to Verify later', DISMISS: 'Dismissed' } as const;
const states = { yes: 'ok', check: 'warn', silent: 'plain' } as const;
const headHeight = 36;

interface Receipt { posting: string; snapshot: string; message: string; undo: boolean; error: string }

export function Workspace({ matches, index, view, collectedAt, merged }: {
  matches: EuropeMatch[]; index: MatchIndex[]; view: View; collectedAt: string | null; merged: number;
}) {
  const params = useSearchParams();
  const list = useRef<HTMLDivElement>(null);
  const reader = useRef<HTMLElement>(null);
  const focusSelection = useRef(false);
  // An unknown country or visa value in a pasted link is ignored, so it can never hide jobs silently.
  const requested = params.get('country') ?? '';
  const country = index.some(item => item.countries.includes(requested)) ? requested : '';
  const visaParam = params.get('visa');
  const visa = visaParam && Object.hasOwn(visaFilters, visaParam) ? visaParam as VisaKind : '';
  const passes = (item: { countries: string[]; answer: string }) => (!country || item.countries.includes(country)) && (!visa || item.answer === visa);
  const sort = readSort(params.get('sort'), sortColumns, defaultSort);
  const grouped = params.get('group') !== 'off';
  const byId = new Map(matches.map(match => [match.postingId, match]));
  const ordered = orderJobs(index.filter(passes), view, sort, grouped).flatMap(job => byId.get(job.id) ?? []);
  const position = Math.max(0, ordered.findIndex(match => match.postingId === params.get('job')));
  const selected = ordered[position];

  // Each country counts the jobs in this list. Countries with the most jobs still to review come first and keep their place.
  const listed = index.filter(item => item.view === view && (!visa || item.answer === visa));
  const count = (items: MatchIndex[], code: string) => items.filter(item => item.countries.includes(code)).length;
  const waiting = index.filter(item => item.view === 'review');
  const countries = [...new Set(index.flatMap(item => item.countries))]
    .sort((a, b) => count(waiting, b) - count(waiting, a) || countryName(a).localeCompare(countryName(b)));

  // Scroll the list alone. A selection should never move the page or the open job.
  useEffect(() => {
    const box = list.current;
    const button = box?.querySelector<HTMLButtonElement>('[aria-current=true]');
    const row = button?.closest('tr')?.getBoundingClientRect();
    if (!box || !button || !row) return;
    const area = box.getBoundingClientRect();
    if (row.top < area.top + headHeight) box.scrollTop -= area.top + headHeight - row.top;
    else if (row.bottom > area.bottom) box.scrollTop += row.bottom - area.bottom + 8;
    if (focusSelection.current) button.focus({ preventScroll: true });
    focusSelection.current = false;
  }, [selected?.postingId, position]);

  const [receipt, submit, pending] = useActionState<Receipt | null, FormData>(async (previous, form) => {
    const posting = String(form.get('posting'));
    const snapshot = String(form.get('snapshot'));
    const action = form.get('action') as MatchReviewAction;
    const undo = form.has('undo');
    const error = await reviewMatch(form);
    if (error) return { posting, snapshot, error, message: '', undo: undo && !!previous?.undo };
    const next = ordered[position + 1] ?? ordered[position - 1];
    focusSelection.current = true;
    setUrl({ job: undo ? posting : next?.postingId ?? '' }, true);
    return { posting, snapshot, error: '', message: done[action], undo: view === 'review' && !undo };
  }, null);

  function move(to: number) {
    const next = ordered[to];
    if (!next || pending || to === position) return;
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
    if (country) query.set('country', country);
    if (visa) query.set('visa', visa);
    if (sort !== defaultSort) query.set('sort', sort);
    if (!grouped) query.set('group', 'off');
    return query.size ? `/europe?${query}` : '/europe';
  }

  // A date from before the collection year names its year, so an old posting never looks recent.
  function rowDate({ facts }: EuropeMatch): string {
    const value = facts.postedAt ?? facts.firstSeenAt;
    if (!value) return 'No date';
    return `${facts.postedAt ? '' : 'Seen '}${dayLabel(value, collectedAt ?? value)}`;
  }

  const receiptLine = receipt && <div className="receipt" role={receipt.error ? 'alert' : 'status'}>
    <span>{receipt.error || receipt.message}</span>
    {receipt.undo && <form action={submit}>
      <input type="hidden" name="posting" value={receipt.posting} />
      <input type="hidden" name="snapshot" value={receipt.snapshot} />
      <input type="hidden" name="undo" value="1" />
      <button name="action" value="CLEAR" disabled={pending}>Undo</button>
    </form>}
  </div>;
  const header = { sort, onSort: (value: string) => setUrl({ sort: value === defaultSort ? '' : value }, true) };

  return <div className={selected ? 'split' : undefined}>
    <section className="card fill" aria-label="Jobs">
      <div className="card-head">
        <h1>Jobs abroad</h1>
        <div className="pickers">
          <label className="labelled">Country <select className="field" aria-label="Country" value={country} disabled={pending} onChange={event => setUrl({ country: event.target.value, job: '' })}>
            <option value="">All countries ({listed.length})</option>
            {countries.map(code => <option key={code} value={code}>{countryName(code)} ({count(listed, code)})</option>)}
          </select></label>
          <label className="labelled">Visa <select className="field" aria-label="Visa" value={visa} disabled={pending} onChange={event => setUrl({ visa: event.target.value, job: '' })}>
            <option value="">Any answer</option>
            {Object.entries(visaFilters).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
        </div>
      </div>
      <div className="list-bar"><nav className="tabs" aria-label="Your decisions">{(Object.keys(views) as View[]).map(key =>
        <Link key={key} href={viewHref(key)} prefetch={false} aria-current={key === view ? 'page' : undefined}>
          {views[key]} <span>{index.filter(item => item.view === key && passes(item)).length}</span></Link>)}</nav>
        {selected && <label className="toggle"><input type="checkbox" checked={grouped} disabled={pending}
          onChange={event => setUrl({ group: event.target.checked ? '' : 'off' }, true)} />Group by company</label>}</div>
      <div className="table-scroll" ref={list}>
        {selected ? <table className="table matches-table">
          <colgroup><col style={{ width: '37%' }} /><col style={{ width: '17%' }} /><col style={{ width: '16%' }} /><col style={{ width: '15%' }} /><col style={{ width: '15%' }} /></colgroup>
          <thead><tr>
            <th scope="col">Job</th>
            <SortHeader name="company" label="Company" {...header} />
            <th scope="col">Place</th>
            <SortHeader name="visa" label="Visa" {...header} />
            <SortHeader name="posted" label="Posted" highFirst end {...header} />
          </tr></thead>
          <tbody>{ordered.map((match, at) => {
            const { answer, tag } = visaAnswer(match);
            const place = shortPlace(match);
            const starts = grouped && match.employer !== ordered[at - 1]?.employer;
            const size = starts ? ordered.filter(item => item.employer === match.employer).length : 0;
            return <tr key={match.postingId} data-starts={starts || undefined}>
              <th scope="row"><button type="button" className="row-link job" aria-current={at === position ? 'true' : undefined}
                tabIndex={at === position ? 0 : -1} disabled={pending} onClick={() => open(at)}
                onKeyDown={event => {
                  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
                  event.preventDefault();
                  move(at + (event.key === 'ArrowDown' ? 1 : -1));
                }}><EmployerMark employer={match.employer} /><span>{match.title}</span></button></th>
              <td><span className="clip" title={match.employer}>{match.employer}</span>{size > 1 && <span className="note">{size} jobs</span>}</td>
              <td><span className="clip" title={place}>{place}</span></td>
              <td><span className="badge" data-tone={states[answer]}>{tag}</span></td>
              <td className="end">{rowDate(match)}</td>
            </tr>;
          })}</tbody>
        </table> : <div className="notice">
          <h2>{!index.length ? 'No matching jobs yet' : visa || country ? `Nothing left in ${views[view]} here` : view === 'review' ? 'You’ve reviewed every job' : `Nothing in ${views[view]} yet`}</h2>
          <p>{!index.length ? 'No stored job passes your filter. Check Sources, or collect again later.'
            : visa || country ? 'Pick another country or visa answer to keep going.' : 'Choose another list, or collect new jobs later.'}</p>
          {(visa || country) && index.length > 0 && <button type="button" className="button" onClick={() => setUrl({ country: '', visa: '', job: '' })}>Show all countries</button>}
          {receiptLine}
        </div>}
      </div>
      <details className="card-foot">
        <summary><span className="link">How jobs are chosen</span>{collectedAt && <span>Collected {formatDate(collectedAt)}</span>}</summary>
        <p>Each job has a location in one of your European destinations and a title from your profile. Jobs that refuse sponsorship are left out.
          Copies of one job in several countries appear once ({merged} merged).</p>
        <p>{grouped ? 'Companies with the newest jobs come first, unless you sort by a column. A company keeps its place while you review its jobs.' : 'The newest jobs come first, unless you sort by a column.'} Your skills don’t affect the order. <Link className="link" href="/trial" prefetch={false}>See the test behind that</Link></p>
      </details>
    </section>
    {selected && <article className="card fill reader" ref={reader}>
      <Reader key={selected.snapshotId} match={selected} />
      <footer>
        <form action={submit} aria-label={`Decision for ${selected.title}`} aria-busy={pending}>
          <input type="hidden" name="posting" value={selected.postingId} />
          <input type="hidden" name="snapshot" value={selected.snapshotId} />
          {choices.filter(([value]) => value !== selected.review?.decision).map(([value, label]) =>
            <button key={value} name="action" value={value} disabled={pending} className={value === 'SAVE' ? 'button go' : 'button'}>{label}</button>)}
          {selected.review && <button name="action" value="CLEAR" disabled={pending} className="button">Move back to review</button>}
        </form>
        {receiptLine}
      </footer>
    </article>}
  </div>;
}
