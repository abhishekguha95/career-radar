'use client';

import { useActionState, useEffect, useRef } from 'react';
import type { TrialItem } from '@career-radar/contracts';
import { saveDecision } from './actions';
import { KeyFacts } from '../../components/key-facts';

export function ReviewCard({ id, item }: { id: string; item: TrialItem }) {
  const [error, action, pending] = useActionState(saveDecision, '');
  const elapsed = useRef(0);
  const visibleSince = useRef<number | null>(null);
  const seconds = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function visibility() {
      const now = performance.now();
      if (visibleSince.current !== null) elapsed.current += now - visibleSince.current;
      visibleSince.current = document.hidden ? null : now;
    }
    visibility();
    document.addEventListener('visibilitychange', visibility);
    return () => { document.removeEventListener('visibilitychange', visibility); visibleSince.current = null; };
  }, []);
  return <article className="trial-card"><h2>{item.title}</h2><p>{item.employer} · {item.location ?? 'Location unspecified'}</p>
    <small>Revision {item.revision} · Observed {item.observedAt.slice(0,10)}</small>
    {item.facts && <KeyFacts facts={item.facts} />}
    <h3 className="trial-description-heading">Full posting</h3>
    <div className="trial-description">{item.description || 'No description supplied.'}</div>
    <form action={action} onSubmit={() => {
      const current = visibleSince.current === null ? 0 : performance.now() - visibleSince.current;
      if (seconds.current) seconds.current.value = String(Math.min(86400, Math.round((elapsed.current + current) / 1000)));
    }}>
      <input type="hidden" name="trial" value={id} /><input type="hidden" name="snapshot" value={item.snapshotId} />
      <input ref={seconds} type="hidden" name="seconds" defaultValue="0" />
      <p>Choose the next step you would take for this role.</p>
      <div className="trial-actions">{([['SAVE','Save'],['VERIFY','Needs verification'],['DISMISS','Dismiss']] as const)
        .map(([value,label]) => <button className="button button-white" key={value} name="decision" value={value} disabled={pending}>{label}</button>)}</div>
      {error && <p role="alert">{error}</p>}
    </form></article>;
}
