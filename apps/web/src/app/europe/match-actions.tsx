import { Bookmark, CircleHelp, Undo2, X } from 'lucide-react';
import type { EuropeMatch } from '@career-radar/contracts';

const choices = [['SAVE', 'Save', Bookmark], ['VERIFY', 'Needs verification', CircleHelp], ['DISMISS', 'Dismiss', X]] as const;

export function MatchActions({ match, submit, pending }: {
  match: EuropeMatch;
  submit: (form: FormData) => void;
  pending: boolean;
}) {
  const current = match.review?.decision;
  return <form action={submit} className="match-actions" aria-label={`Decision for ${match.title}`} aria-busy={pending}>
    <input type="hidden" name="posting" value={match.postingId} />
    <input type="hidden" name="snapshot" value={match.snapshotId} />
    {choices.filter(([value]) => value !== current).map(([value, label, Icon]) =>
      <button className={`button ${value === 'SAVE' ? 'button-green' : 'button-white'}`}
        key={value} name="action" value={value} disabled={pending}>
        <Icon aria-hidden="true" size={16} />{label}
      </button>)}
    {current && <button className="button button-white" name="action" value="CLEAR" disabled={pending}>
      <Undo2 aria-hidden="true" size={16} />Undo
    </button>}
  </form>;
}
