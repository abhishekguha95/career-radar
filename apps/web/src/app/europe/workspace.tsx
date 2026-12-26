'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useActionState, useEffect, useRef, useState } from 'react';
import type { EuropeMatch, MatchReviewAction } from '@career-radar/contracts';
import { country as countryName } from '../../components/key-facts';
import { shortPlace } from '../../lib/places';
import { visaAnswer, visaFilters } from '../../lib/visa';
import type { VisaKind } from '../../lib/visa';
import { reviewMatch } from './actions';
import { Reader } from './reader';
import { Sidebar } from './sidebar';
import { views } from './views';
import type { MatchIndex, View } from './views';

const choices = [['SAVE', 'Save'], ['VERIFY', 'Verify later'], ['DISMISS', 'Dismiss']] as const;
const done = { CLEAR: 'Moved back to review', SAVE: 'Saved', VERIFY: 'Moved to Verify later', DISMISS: 'Dismissed' } as const;
const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const oldDate = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const visibleCountries = 8;

interface Receipt { posting: string; snapshot: string; message: string; undo: boolean; error: string }
interface Group { employer: string; matches: EuropeMatch[]; location: string; tag: string }

function navigate(changes: Record<string, string>, replace = false) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(changes)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  if (replace) window.history.replaceState(null, '', url);
  else window.history.pushState(null, '', url);
}

// Matches arrive newest first. A company takes the position of its newest job, and its jobs keep that order.
function byEmployer(matches: EuropeMatch[]): Group[] {
  const groups = new Map<string, EuropeMatch[]>();
  for (const match of matches) groups.set(match.employer, [...groups.get(match.employer) ?? [], match]);
  const shared = (values: string[]) => new Set(values).size === 1 ? values[0]! : '';
  return [...groups].map(([employer, items]) => ({ employer, matches: items,
    location: shared(items.map(item => shortPlace(item))), tag: shared(items.map(item => visaAnswer(item).tag)) }));
}

// A date from before the collection year names its year, so an old posting never looks recent.
function rowDate({ facts }: EuropeMatch, collectedAt: string | null): string {
  const value = facts.postedAt ?? facts.firstSeenAt;
  if (!value) return 'no date';
  const date = new Date(value);
  const format = collectedAt && date.getUTCFullYear() !== new Date(collectedAt).getUTCFullYear() ? oldDate : shortDate;
  return `${facts.postedAt ? '' : 'seen '}${format.format(date)}`;
}

function Tag({ match }: { match: EuropeMatch }) {
  const { tag, answer } = visaAnswer(match);
  return tag ? <span className="tag" data-answer={answer}>{tag}</span> : null;
}

function Countries({ index, view, visa, selected, disabled }: { index: MatchIndex[]; view: View; visa: VisaKind | ''; selected: string; disabled: boolean }) {
  const [all, setAll] = useState(false);
  const inView = index.filter(item => item.view === view && (!visa || item.answer === visa));
  const count = (code: string) => inView.filter(item => item.countries.includes(code)).length;
  // Ordered by jobs still to review, so countries keep their place when the list or visa filter changes.
  const waiting = (code: string) => index.filter(item => item.view === 'review' && item.countries.includes(code)).length;
  const codes = [...new Set(index.flatMap(item => item.countries))]
    .sort((a, b) => waiting(b) - waiting(a) || countryName(a).localeCompare(countryName(b)));
  const shown = codes.filter((code, position) => all || position < visibleCountries || code === selected);
  const option = (code: string, label: string, jobs: number) => <button key={code} type="button" aria-pressed={selected === code} disabled={disabled}
    onClick={() => navigate({ country: code, job: '' })}><span>{label}</span><span>{jobs}</span></button>;
  return <div className="countries" role="group" aria-label="Country">
    {option('', 'All countries', inView.length)}
    {shown.map(code => option(code, countryName(code), count(code)))}
    {codes.length > visibleCountries && <button type="button" className="more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Fewer countries' : 'More countries'}</button>}
  </div>;
}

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
  const groups = byEmployer(matches.filter(match => passes({ countries: match.facts.countries, answer: visaAnswer(match).answer })));
  const ordered = groups.flatMap(group => group.matches);
  const position = Math.max(0, ordered.findIndex(match => match.postingId === params.get('job')));
  const selected = ordered[position];
  const heading = country ? countryName(country) : 'Abroad';

  // Scroll the list alone. A selection should never move the page or the reader.
  useEffect(() => {
    const box = list.current;
    const row = box?.querySelector<HTMLButtonElement>('[aria-current=true]');
    if (!box || !row) return;
    const top = row.offsetTop - 44;
    if (top < box.scrollTop) box.scrollTop = position ? top : 0;
    else if (row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = row.offsetTop + row.offsetHeight - box.clientHeight;
    if (focusSelection.current) row.focus({ preventScroll: true });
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
    navigate({ job: undo ? posting : next?.postingId ?? '' }, true);
    return { posting, snapshot, error: '', message: done[action], undo: view === 'review' && !undo };
  }, null);

  function move(to: number) {
    const next = ordered[to];
    if (!next || pending || to === position) return;
    focusSelection.current = true;
    navigate({ job: next.postingId });
  }

  function open(at: number) {
    move(at);
    // On a narrow window the reader sits below the list, so bring it into view.
    if (window.matchMedia('(max-width: 960px)').matches) reader.current?.scrollIntoView();
  }

  function viewHref(key: View) {
    const query = new URLSearchParams();
    if (key !== 'review') query.set('show', key);
    if (country) query.set('country', country);
    if (visa) query.set('visa', visa);
    return query.size ? `/europe?${query}` : '/europe';
  }

  const receiptLine = receipt && <div className="receipt" role={receipt.error ? 'alert' : 'status'}>
    {receipt.error || receipt.message}
    {receipt.undo && <form action={submit}>
      <input type="hidden" name="posting" value={receipt.posting} />
      <input type="hidden" name="snapshot" value={receipt.snapshot} />
      <input type="hidden" name="undo" value="1" />
      <button name="action" value="CLEAR" disabled={pending}>Undo</button>
    </form>}
  </div>;

  return <div className="review-app">
    <Sidebar collectedAt={collectedAt} merged={merged}><Countries index={index} view={view} visa={visa} selected={country} disabled={pending} /></Sidebar>
    <section className="review-list" aria-label="Jobs">
      <div className="list-head">
        <h1>{heading}</h1>
        <select aria-label="Visa" value={visa} disabled={pending} onChange={event => navigate({ visa: event.target.value, job: '' })}>
          <option value="">Any visa answer</option>
          {Object.entries(visaFilters).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <nav className="list-views" aria-label="Your decisions">{(Object.keys(views) as View[]).map(key =>
        <Link key={key} href={viewHref(key)} prefetch={false} aria-current={key === view ? 'page' : undefined}>
          {views[key]} {index.filter(item => item.view === key && passes(item)).length}</Link>)}</nav>
      <div className="list-scroll" ref={list}>
        {groups.map(group => <section key={group.employer} aria-label={group.employer}>
          <div className="company"><h2>{group.employer}</h2>{group.location && <span>{group.location}</span>}{group.tag && <Tag match={group.matches[0]!} />}</div>
          {group.matches.map(match => {
            const at = ordered.indexOf(match);
            return <button type="button" key={match.postingId} className="job" aria-current={at === position ? 'true' : undefined}
              tabIndex={at === position ? 0 : -1} disabled={pending} onClick={() => open(at)}
              onKeyDown={event => {
                if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
                event.preventDefault();
                move(at + (event.key === 'ArrowDown' ? 1 : -1));
              }}>
              <span className="job-title">{match.title}</span><span className="job-date">{rowDate(match, collectedAt)}</span>
              {(!group.location || (!group.tag && visaAnswer(match).tag)) && <span className="job-more">
                {!group.location && <span className="job-place">{shortPlace(match)}</span>}{!group.tag && <Tag match={match} />}</span>}
            </button>;
          })}
        </section>)}
      </div>
    </section>
    <article className="review-reader" ref={reader}>
      {selected ? <>
        <Reader key={selected.snapshotId} match={selected} />
        <footer>
          <form action={submit} aria-label={`Decision for ${selected.title}`} aria-busy={pending}>
            <input type="hidden" name="posting" value={selected.postingId} />
            <input type="hidden" name="snapshot" value={selected.snapshotId} />
            {choices.filter(([value]) => value !== selected.review?.decision).map(([value, label]) =>
              <button key={value} name="action" value={value} disabled={pending} className={value === 'SAVE' ? 'primary' : undefined}>{label}</button>)}
            {selected.review && <button name="action" value="CLEAR" disabled={pending}>Move back to review</button>}
          </form>
          {receiptLine}
        </footer>
      </> : <div className="review-notice">
        <h2>{!index.length ? 'No matching jobs yet' : visa || country ? `Nothing left in ${views[view]} here` : view === 'review' ? 'You’ve reviewed every job' : `Nothing in ${views[view]} yet`}</h2>
        <p>{!index.length ? 'No stored job passes your filter. Check Sources, or collect again later.'
          : visa || country ? 'Pick another country or visa answer to keep going.' : 'Choose another list, or collect new jobs later.'}</p>
        {(visa || country) && index.length > 0 && <button type="button" onClick={() => navigate({ country: '', visa: '', job: '' })}>Show all countries</button>}
        {receiptLine}
      </div>}
    </article>
  </div>;
}
