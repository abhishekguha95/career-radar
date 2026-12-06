'use client';

import { useActionState } from 'react';
import type { EuropeMatch } from '@career-radar/contracts';
import { reviewMatch } from './actions';

const choices = [['SAVE', 'Save'], ['VERIFY', 'Needs verification'], ['DISMISS', 'Dismiss']] as const;

export function MatchActions({ match }: { match: EuropeMatch }) {
  const [error, action, pending] = useActionState(reviewMatch, '');
  const current = match.review?.decision;
  return <form action={action} className="match-actions" aria-label={`Decision for ${match.title}`}>
    <input type="hidden" name="posting" value={match.postingId} /><input type="hidden" name="snapshot" value={match.snapshotId} />
    {choices.filter(([value]) => value !== current).map(([value, label]) =>
      <button className="button button-white" key={value} name="action" value={value} disabled={pending}>{label}</button>)}
    {current && <button className="button button-white" name="action" value="CLEAR" disabled={pending}>Undo</button>}
    {error && <p role="alert">{error}</p>}
  </form>;
}
