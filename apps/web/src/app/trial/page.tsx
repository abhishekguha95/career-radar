import type { TrialItem } from '@career-radar/contracts';
import { readTrial } from '../../lib/api.server';
import { KeyFacts } from '../../components/key-facts';
import { ReviewCard } from './review-card';
import './trial.css';

export const dynamic = 'force-dynamic';

function Results({ items }: { items: TrialItem[] }) {
  const useful = (item: TrialItem) => item.decision === 'SAVE' || item.decision === 'VERIFY';
  const denominator = items.filter(useful).length;
  return <><h2>Comparison</h2><div className="trial-scroll"><table className="trial-table"><thead><tr>
    {['Ordering','Reviewed','Saved','Verify','Useful roles found in judged pool','Visible review time'].map(label => <th key={label}>{label}</th>)}
  </tr></thead><tbody>{(['shortlistRank','baselineRank'] as const).map(key => {
    const group = items.filter(item => item[key] !== null);
    return <tr key={key}><th>{key === 'shortlistRank' ? 'Profile shortlist' : 'Newest first'}</th>
      <td>{group.length}</td><td>{group.filter(item => item.decision === 'SAVE').length}</td><td>{group.filter(item => item.decision === 'VERIFY').length}</td>
      <td>{denominator ? `${group.filter(useful).length} of ${denominator}` : 'No useful roles in pool'}</td>
      <td>{group.reduce((sum,item) => sum + (item.seconds ?? 0),0)} s</td></tr>;
  })}</tbody></table></div><p>Useful includes saved roles and roles worth verifying. A role in both lists contributes to each list’s time.</p>
  <h2>Reviewed roles</h2>{[...items].sort((a,b) => (a.shortlistRank ?? 99) - (b.shortlistRank ?? 99)).map(item =>
    <details className="trial-card" key={item.snapshotId}><summary>{item.title}, {item.employer}{item.decision && <> <span className="badge" data-tone={item.decision === 'SAVE' ? 'ok' : item.decision === 'VERIFY' ? 'warn' : 'none'}>{{ SAVE: 'Saved', VERIFY: 'Verify', DISMISS: 'Dismissed' }[item.decision]}</span></>}</summary>
      <p>Profile rank {item.shortlistRank ?? 'outside list'} · Newest-first rank {item.baselineRank ?? 'outside list'}</p>
      {item.reasons.map(reason => <p key={reason}>{reason}</p>)}{item.facts && <KeyFacts facts={item.facts} />}<div className="trial-description">{item.description}</div>
    </details>)}</>;
}

export default async function TrialPage({ searchParams }: { searchParams: Promise<{id?: string}> }) {
  const { id } = await searchParams;
  let response;
  try { response = await readTrial(id); } catch { return <section className="card fill notice" role="alert"><h1>Trial unavailable</h1><p>Check the local API and trial ID, then reload.</p></section>; }
  const trial = response.trial;
  if (!trial) return <section className="card fill notice"><h1>Europe shortlist trial</h1><p>Prepare a comparison from stored employer postings with <code>npm run trial:prepare</code>.</p></section>;
  const pending = trial.items.find(item => item.decision === null);
  return <section className="card doc"><h1>Europe shortlist trial</h1>
    <p>{trial.poolSize} matching Europe roles in the comparison pool. Latest source observation {trial.collectedAt.slice(0,10)}.</p>
    {pending ? <><p>{trial.items.filter(item => item.decision !== null).length} of {trial.items.length} reviewed. The two orderings are hidden until you finish.</p>
      <ReviewCard key={pending.snapshotId} id={trial.id} item={pending} /></> : <Results items={trial.items} />}
  </section>;
}
