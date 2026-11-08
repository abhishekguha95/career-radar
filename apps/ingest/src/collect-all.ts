import type { SourceConfig } from '@career-radar/contracts';
import { ingest } from '@career-radar/core';
import type { IngestionResult, IngestionStore, PostingAdapter } from '@career-radar/core';
import type { JobRepository } from '@career-radar/database';

export interface SourceOutcome {
  sourceId: string;
  employer: string;
  provider: SourceConfig['provider'];
  status: IngestionResult['status'] | 'SOURCE_BUSY' | 'ERROR';
  counters: IngestionResult['counters'] | null;
  warnings: string[];
}

// A successful feed that returns under half of its previous successful size (from at least 10) is flagged, not trusted silently.
export const SHRINK_RATIO = 0.5;
const SHRINK_MINIMUM = 10;

// Collects every live source of one purpose sequentially. One source failing never stops the others.
// Structural, so any repository with these methods works (including source-built test instances).
export type CollectionStore = IngestionStore & Pick<JobRepository, 'liveSources' | 'previousSuccessfulFetched'>;

export async function collectAll(store: CollectionStore, adapterFor: (source: SourceConfig) => PostingAdapter, signal?: AbortSignal): Promise<SourceOutcome[]> {
  const outcomes: SourceOutcome[] = [];
  for (const { id, source } of await store.liveSources('EMPLOYER')) {
    if (signal?.aborted) break;
    const base = { sourceId: id, employer: source.employer, provider: source.provider };
    try {
      const result = await ingest({ source, mode: 'LIVE', adapter: adapterFor(source), store, ...(signal ? { signal } : {}) });
      const warnings: string[] = [];
      if (result.status !== 'SUCCEEDED') warnings.push(`COLLECTION_${result.status}`);
      const previous = await store.previousSuccessfulFetched(id, result.runId);
      if (result.status === 'SUCCEEDED' && previous !== null && previous >= SHRINK_MINIMUM && result.counters.fetched < previous * SHRINK_RATIO) {
        warnings.push(`FEED_SHRANK:${previous}->${result.counters.fetched}`);
      }
      outcomes.push({ ...base, status: result.status, counters: result.counters, warnings });
    } catch (error) {
      const busy = error instanceof Error && 'code' in error && error.code === 'SOURCE_BUSY';
      outcomes.push({ ...base, status: busy ? 'SOURCE_BUSY' : 'ERROR', counters: null, warnings: [busy ? 'SOURCE_BUSY' : 'COLLECTION_ERROR'] });
    }
  }
  return outcomes;
}
