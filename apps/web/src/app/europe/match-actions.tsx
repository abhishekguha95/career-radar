'use client';

import { Bookmark, CircleHelp, Undo2, X } from 'lucide-react';
import { useActionState } from 'react';
import type { EuropeMatch } from '@career-radar/contracts';
import { reviewMatch } from './actions';

const choices = [['SAVE', 'Save', Bookmark], ['VERIFY', 'Needs verification', CircleHelp], ['DISMISS', 'Dismiss', X]] as const;

export function MatchActions({ match }: { match: EuropeMatch }) {
  const [error, action, pending] = useActionState(reviewMatch, '');
  const current = match.review?.decision;
  return <form action={action} className="match-actions" aria-label={`Decision for ${match.title}`}>
    <input type="hidden" name="posting" value={match.postingId} /><input type="hidden" name="snapshot" value={match.snapshotId} />
    {choices.filter(([value]) => value !== current).map(([value, label, Icon]) =>
      <button className="button button-white" key={value} name="action" value={value} disabled={pending}><Icon aria-hidden="true" size={15} />{label}</button>)}
    {current && <button className="button button-white" name="action" value="CLEAR" disabled={pending}><Undo2 aria-hidden="true" size={15} />Undo</button>}
    {error && <p role="alert">{error}</p>}
  </form>;
}
