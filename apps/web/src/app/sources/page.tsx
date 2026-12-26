import Link from 'next/link';
import { ApiReadError, readSources } from '../../lib/api.server';
import { collectionState, dayLabel, providerLabel, sourceBrowseHref, sourceLabel } from '../../lib/presentation';
import { Offline } from '../../components/shared';
import { SourceTable } from './table';

export const dynamic = 'force-dynamic';

const kinds = { EMPLOYER: 'employer', DISCOVERY: 'discovery', PROVIDER_DEMO: 'demo', SAMPLE: 'demo' } as const;

export default async function Sources() {
  let data;
  try { ({ data } = await readSources()); }
  catch (error) { return <Offline requestId={error instanceof ApiReadError ? error.requestId : null} />; }
  if (!data.length) return <section className="card fill notice"><h1>No sources yet</h1><p>Collect your first employer feed or load the sample data.</p><Link className="button go" href="/guide" prefetch={false}>See how to add one</Link></section>;
  const now = new Date().toISOString();
  return <SourceTable rows={data.map(source => ({
    id: source.id, employer: source.employer, href: sourceBrowseHref(source), kind: kinds[source.purpose],
    found: sourceLabel(source), feed: `${providerLabel(source.provider)}${source.region === 'global' ? '' : ` ${source.region.toUpperCase()}`}`,
    collection: collectionState(source), collected: source.latestRun ? dayLabel(source.latestRun.finishedAt ?? source.latestRun.startedAt, now) : '',
    jobs: source.jobCount, remote: source.remoteCount, notSeen: source.notSeenCount,
  }))} />;
}
