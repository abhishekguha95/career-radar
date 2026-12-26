'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useActionState, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronUp, FileText, ListChecks, MapPin, Undo2, X } from 'lucide-react';
import type { EuropeMatch, MatchReviewAction } from '@career-radar/contracts';
import { country, KeyFacts, outlook, VisaTag } from '../../components/key-facts';
import { Badge, EmployerMark, Workplace } from '../../components/shared';
import { formatDate } from '../../lib/presentation';
import { reviewMatch } from './actions';
import { MatchActions } from './match-actions';

const decisions = { CLEAR: 'Decision cleared', SAVE: 'Saved', VERIFY: 'Needs verification', DISMISS: 'Dismissed' } as const;

type QueueProps = { matches: EuropeMatch[]; view: string; label: string; total: number };
type Receipt = { posting: string; snapshot: string; message: string; undo: boolean; error: string };

function navigate(changes: Record<string, string>, replace = false) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(changes)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  if (replace) window.history.replaceState(null, '', url);
  else window.history.pushState(null, '', url);
}

function dateLabel({ facts }: EuropeMatch) {
  if (facts.postedAt) return `Posted ${formatDate(facts.postedAt)}`;
  return facts.firstSeenAt ? `First seen ${formatDate(facts.firstSeenAt)}` : 'Posting date unknown';
}

function MatchRow({ match }: { match: EuropeMatch }) {
  const { kind, proposedMapping } = match.visaOutlook;
  const [label, tone] = outlook[kind];
  return <>
    <span className="row-company"><EmployerMark employer={match.employer} />{match.employer}</span>
    <strong>{match.title}</strong>
    <span className="row-location">{match.location || 'Location not provided'} · {dateLabel(match)}</span>
    <span className="badge-row">
      <Badge tone={proposedMapping ? 'caution' : tone}>{proposedMapping ? `${label} · provisional` : label}</Badge>
      {match.review && <Badge>{decisions[match.review.decision]}</Badge>}
    </span>
  </>;
}

function Reader({ match, pending, submit }: {
  match: EuropeMatch; pending: boolean; submit: (data: FormData) => void;
}) {
  const [full, setFull] = useState(false);
  return <article className="match-reader" aria-label={`${match.title} at ${match.employer}`}>
    <header>
      <div className="reader-employer">
        <EmployerMark employer={match.employer} /><strong>{match.employer}</strong>
        {match.review && <Badge>{decisions[match.review.decision]}{match.review.origin === 'TRIAL' ? ' in trial' : ''}</Badge>}
      </div>
      <h2>{match.title}</h2>
      <div className="job-meta">
        <span><MapPin size={14} aria-hidden="true" />{match.location || 'Location not provided'}</span>
        <Workplace location={match.location} workplace={match.facts.workplace} />
        <span>{dateLabel(match)}</span>
      </div>
    </header>
    <div className="reader-switch" role="group" aria-label="Reading view">
      <button aria-pressed={!full} onClick={() => setFull(false)}><ListChecks size={16} />Key facts</button>
      <button aria-pressed={full} onClick={() => setFull(true)}><FileText size={16} />Full posting</button>
    </div>
    <div className="reader-body" key={String(full)} tabIndex={0}>
      <VisaTag value={match.visaOutlook} />
      {full ? <div className="match-description">{match.description || 'No description supplied.'}</div>
        : <KeyFacts inReader facts={match.facts} licence={match.employerLicence} />}
    </div>
    <footer>
      <MatchActions match={match} submit={submit} pending={pending} />
      {match.canonicalUrl && <a href={match.canonicalUrl} target="_blank" rel="noopener noreferrer">
        View original posting<ArrowUpRight size={16} aria-hidden="true" />
      </a>}
    </footer>
  </article>;
}

export function MatchQueue({ matches, view, label, total }: QueueProps) {
  const params = useSearchParams();
  const list = useRef<HTMLDivElement>(null);
  const focusSelection = useRef(false);
  const countries = [...new Set(matches.flatMap(match => match.facts.countries))].sort((a, b) => country(a).localeCompare(country(b)));
  const region = params.get('country') || '';
  const visa = params.get('visa') || '';
  const filtered = matches.filter(match =>
    (!region || match.facts.countries.includes(region)) && (!visa || match.visaOutlook.kind === visa));
  const index = Math.max(0, filtered.findIndex(match => match.postingId === params.get('job')));
  const selected = filtered[index];

  // Scroll the queue alone. A selection should never move the document or the reader header.
  useEffect(() => {
    const box = list.current;
    const row = box?.querySelector<HTMLButtonElement>('[aria-current=true]');
    if (!box || !row) return;
    if (row.offsetTop < box.scrollTop) box.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTop = row.offsetTop + row.offsetHeight - box.clientHeight;
    }
    if (focusSelection.current) row.focus({ preventScroll: true });
    focusSelection.current = false;
  }, [selected?.postingId, index]);

  function move(to: number) {
    const next = filtered[to];
    if (!next || pending || to === index) return;
    focusSelection.current = true;
    navigate({ job: next.postingId });
  }

  // Keep the receipt mounted when the last pending role leaves the queue.
  const [dismissed, setDismissed] = useState<Receipt | null>(null);
  const [receipt, submit, pending] = useActionState<Receipt | null, FormData>(async (previous, form) => {
    const posting = String(form.get('posting'));
    const snapshot = String(form.get('snapshot'));
    const action = form.get('action') as MatchReviewAction;
    const undo = form.has('undo');
    const error = await reviewMatch(form);
    if (error) return { posting, snapshot, error, message: '', undo: undo && !!previous?.undo };
    const next = filtered[index + 1] ?? filtered[index - 1];
    const job = undo || view === 'all' ? posting : next?.postingId ?? '';
    focusSelection.current = view !== 'all';
    navigate({ job }, true);
    const message = decisions[action];
    return { posting, snapshot, error: '', message: selected && !undo ? `${message} · ${selected.title} at ${selected.employer}` : message,
      undo: view === 'review' && !undo };
  }, null);

  return <>
    {matches.length > 0 && <div className="queue-tools">
      <label>Country
        <select aria-label="Country" disabled={pending} value={region} onChange={event => navigate({ country: event.target.value, job: '' })}>
          <option value="">All countries</option>
          {region && !countries.includes(region) && <option value={region}>Unavailable country</option>}
          {countries.map(code => <option key={code} value={code}>{country(code)}</option>)}
        </select>
      </label>
      <label>Sponsorship
        <select aria-label="Sponsorship" disabled={pending} value={visa} onChange={event => navigate({ visa: event.target.value, job: '' })}>
          <option value="">All outlooks</option>
          {visa && !Object.hasOwn(outlook, visa) && <option value={visa}>Unavailable outlook</option>}
          {Object.entries(outlook).map(([kind, [name]]) => <option key={kind} value={kind}>{name}</option>)}
        </select>
      </label>
      {(region || visa) && <button className="text-button" disabled={pending} onClick={() => navigate({ country: '', visa: '', job: '' })}>Clear filters</button>}
      {selected && <div className="queue-position">
        <span aria-live="polite">{index + 1} of {filtered.length}</span>
        <button className="page-button" disabled={pending || !index} aria-label="Previous role" onClick={() => move(index - 1)}><ChevronUp size={16} /></button>
        <button className="page-button" disabled={pending || index === filtered.length - 1} aria-label="Next role" onClick={() => move(index + 1)}><ChevronDown size={16} /></button>
      </div>}
    </div>}
    {selected ? <div className="results-layout review-grid">
      <div className="match-list" ref={list} role="group" aria-label={`Roles in ${label}`}>
        {filtered.map((match, i) => <button type="button" key={match.postingId}
          className="match-row" aria-current={i === index ? 'true' : undefined}
          tabIndex={i === index ? 0 : -1} disabled={pending} onClick={() => move(i)}
          onKeyDown={event => {
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
            event.preventDefault();
            move(i + (event.key === 'ArrowDown' ? 1 : -1));
          }}>
          <MatchRow match={match} />
        </button>)}
      </div>
      <Reader key={selected.snapshotId} match={selected} pending={pending} submit={submit} />
    </div> : <div className="empty-panel">
      <h2>{matches.length ? 'No roles match these filters' : total ? `Nothing in “${label}”` : 'No matches yet'}</h2>
      {matches.length ? <p>Clear the country or sponsorship filter to see more roles.</p>
        : total ? <Link className="button button-green" href="/europe?show=all" prefetch={false}>View all matches</Link>
        : <p>No stored role passes the filter yet. Check source coverage or collect again later.</p>}
    </div>}
    {receipt && receipt !== dismissed && <div className="review-receipt" role={receipt.error ? 'alert' : 'status'}>
      {receipt.error || receipt.message}
      {receipt.undo && <form action={submit}>
        <input type="hidden" name="posting" value={receipt.posting} />
        <input type="hidden" name="snapshot" value={receipt.snapshot} />
        <input type="hidden" name="undo" value="1" />
        <button className="text-button" name="action" value="CLEAR" disabled={pending}><Undo2 size={15} />Undo</button>
      </form>}
      <button className="text-button" aria-label="Close notification" onClick={() => setDismissed(receipt)}><X size={16} /></button>
    </div>}
  </>;
}
