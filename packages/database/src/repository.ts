import { createHash, randomUUID } from 'node:crypto';
import { sourceConfigSchema } from '@career-radar/contracts';
import type { AssessmentSignal, IngestionError, LiveSourcePurpose, NormalizedRecord, RunCounters, RunStatus, SourceConfig, SourcePurpose } from '@career-radar/contracts';
import type { Pool, PoolClient } from 'pg';

export class PersistenceError extends Error {
  constructor(readonly code: string, message: string) { super(message); this.name = 'PersistenceError'; }
}

function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0).map(([key, item]) => [key, stable(item)]));
  }
  return value;
}

function contentHash(record: NormalizedRecord): string {
  return createHash('sha256').update(JSON.stringify(stable({ raw: record.raw, normalized: record.job, mappingVersion: record.provenance.mappingVersion }))).digest('hex');
}

export const emptyCounters = (): RunCounters => ({ fetched: 0, accepted: 0, created: 0, updated: 0, unchanged: 0, rejected: 0 });

const providerPolicy = {
  LEVER: { documentationUrl: 'https://github.com/lever/postings-api', reviewedAt: '2026-10-21' },
  GREENHOUSE: { documentationUrl: 'https://docs.greenhouse.io/job-board.html', reviewedAt: '2026-10-22' },
  ASHBY: { documentationUrl: 'https://developers.ashbyhq.com/docs/public-job-posting-api', reviewedAt: '2026-11-07' },
  JOBTECH: { documentationUrl: 'https://jobsearch.api.jobtechdev.se/', reviewedAt: '2026-12-26' },
  HACKERNEWS: { documentationUrl: 'https://hn.algolia.com/api', reviewedAt: '2026-12-26' },
  TEAMTAILOR: { documentationUrl: 'https://support.teamtailor.com/en/articles/11171756-rss-feed-how-to-guide', reviewedAt: '2026-12-27' },
} as const;

export class JobRepository {
  constructor(readonly pool: Pool) {}

  async upsertSource(source: SourceConfig, mode: 'FIXTURE' | 'LIVE', purpose?: LiveSourcePurpose): Promise<string> {
    const config = sourceConfigSchema.parse(source);
    if (mode === 'FIXTURE' && purpose) throw new PersistenceError('INVALID_SOURCE_PURPOSE', 'Fixture sources are always sample data');
    if (purpose && !['EMPLOYER', 'DISCOVERY', 'PROVIDER_DEMO'].includes(purpose)) throw new PersistenceError('INVALID_SOURCE_PURPOSE', 'Unsupported source purpose');
    const result = await this.pool.query<{ id: string; purpose: SourcePurpose }>(`
      INSERT INTO job_sources (provider, region, site, mode, employer, configuration, policy, purpose)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      ON CONFLICT (provider, region, site, mode) DO UPDATE
        SET employer=EXCLUDED.employer, configuration=EXCLUDED.configuration
      RETURNING id, purpose`, [config.provider, config.region, config.site, mode, config.employer, config, {
      ...providerPolicy[config.provider],
      requestIntervalMs: 250, maxAttempts: 3, timeoutMs: 10_000, maxResponseBytes: 8 * 1024 * 1024,
      closurePolicy: 'NO_AUTOMATIC_CLOSURE',
    }, mode === 'FIXTURE' ? 'SAMPLE' : purpose ?? 'EMPLOYER']);
    const row = result.rows[0]!;
    // Never silently reclassify an existing source between real and demonstration data.
    if (purpose && row.purpose !== purpose) throw new PersistenceError('SOURCE_PURPOSE_MISMATCH', 'Source already exists with a different purpose');
    return row.id;
  }

  // Live sources to collect on a schedule, from their stored, validated configuration.
  async liveSources(purpose: LiveSourcePurpose = 'EMPLOYER'): Promise<{ id: string; source: SourceConfig }[]> {
    const result = await this.pool.query<{ id: string; configuration: unknown }>(`SELECT id,configuration FROM job_sources
      WHERE mode='LIVE' AND purpose=$1 ORDER BY employer,id`, [purpose]);
    return result.rows.map((row) => ({ id: row.id, source: sourceConfigSchema.parse(row.configuration) }));
  }

  // Records fetched by the source's previous successful run, for detecting a sharply shrunken feed.
  async previousSuccessfulFetched(sourceId: string, excludeRunId: string): Promise<number | null> {
    const result = await this.pool.query<{ fetched: number }>(`SELECT (counters->>'fetched')::int AS fetched FROM ingestion_runs
      WHERE source_id=$1 AND id<>$2 AND status='SUCCEEDED' ORDER BY started_at DESC,id DESC LIMIT 1`, [sourceId, excludeRunId]);
    return result.rows[0]?.fetched ?? null;
  }

  async acquireSource(sourceId: string): Promise<() => Promise<void>> {
    const client = await this.pool.connect();
    try {
      const result = await client.query<{ acquired: boolean }>('SELECT pg_try_advisory_lock(hashtextextended($1,0)) AS acquired', [`source:${sourceId}`]);
      if (!result.rows[0]?.acquired) throw new PersistenceError('SOURCE_BUSY', 'Another ingestion run holds this source');
      let released = false;
      return async () => {
        if (released) return;
        released = true;
        let releaseError: Error | undefined;
        try { await client.query('SELECT pg_advisory_unlock(hashtextextended($1,0))', [`source:${sourceId}`]); }
        catch { releaseError = new Error('Source lock connection lost'); }
        finally { client.release(releaseError); }
      };
    } catch (error) { client.release(); throw error; }
  }

  async startRun(sourceId: string): Promise<string> {
    // Caller must hold the source lock. A leftover RUNNING run cannot still own it.
    await this.pool.query(`UPDATE ingestion_runs SET status='ABORTED', finished_at=now(),
      errors=errors || '[{"code":"INTERRUPTED","message":"Previous run ended without finalization","page":null,"recordIndex":null,"externalId":null}]'::jsonb
      WHERE source_id=$1 AND status='RUNNING'`, [sourceId]);
    const result = await this.pool.query<{ id: string }>('INSERT INTO ingestion_runs (source_id) VALUES ($1) RETURNING id', [sourceId]);
    return result.rows[0]!.id;
  }

  async finishRun(runId: string, status: Exclude<RunStatus, 'RUNNING'>, complete: boolean, counters: RunCounters, errors: IngestionError[]): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query<{ source_id: string }>(`UPDATE ingestion_runs
        SET finished_at=now(), status=$2, complete=$3, counters=$4, errors=$5
        WHERE id=$1 AND status='RUNNING' RETURNING source_id`, [runId, status, complete, counters, JSON.stringify(errors.slice(0, 50))]);
      const sourceId = result.rows[0]?.source_id;
      if (!sourceId) throw new PersistenceError('RUN_NOT_ACTIVE', 'Run is not active');
      await client.query(`UPDATE job_sources SET health=$2,
        last_success_at=CASE WHEN $3 THEN now() ELSE last_success_at END WHERE id=$1`,
      [sourceId, status === 'SUCCEEDED' ? 'HEALTHY' : status === 'PARTIAL' ? 'DEGRADED' : 'UNAVAILABLE', status === 'SUCCEEDED']);
      await client.query('COMMIT');
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  }

  async persist(sourceId: string, runId: string, record: NormalizedRecord, assessments?: AssessmentSignal | AssessmentSignal[]): Promise<'created' | 'updated' | 'unchanged'> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      // Exact posting lock also protects direct/concurrent callers from orphan opportunities.
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`posting:${sourceId}:${record.job.externalId}`]);
      const run = await client.query<{ mode: string }>(`SELECT s.mode FROM ingestion_runs r JOIN job_sources s ON s.id=r.source_id
        WHERE r.id=$1 AND r.source_id=$2 AND r.status='RUNNING'`, [runId, sourceId]);
      if (run.rows[0]?.mode !== record.provenance.mode) throw new PersistenceError('RUN_SOURCE_MISMATCH', 'Posting does not belong to the active source run');
      const previous = await client.query<{ id: string; content_hash: string; current_snapshot_id: string; last_seen_at: Date; revision: number }>(`
        SELECT p.id,p.content_hash,p.current_snapshot_id,p.last_seen_at,s.revision
        FROM job_postings p JOIN job_snapshots s ON s.id=p.current_snapshot_id
        WHERE p.source_id=$1 AND p.external_id=$2 FOR UPDATE OF p`, [sourceId, record.job.externalId]);
      const existing = previous.rows[0];
      const hash = contentHash(record);
      const observedAt = record.provenance.observedAt;
      const changed = existing?.content_hash !== hash;
      if (existing && changed && new Date(observedAt).getTime() < existing.last_seen_at.getTime()) {
        throw new PersistenceError('STALE_OBSERVATION', 'Older source content cannot replace a newer observation');
      }
      let snapshotId = existing?.current_snapshot_id ?? randomUUID();
      const postingId = existing?.id ?? randomUUID();
      if (!existing) {
        const opportunity = await client.query<{ id: string }>('INSERT INTO opportunities DEFAULT VALUES RETURNING id');
        await client.query(`INSERT INTO job_postings
          (id,source_id,opportunity_id,external_id,title,employer,location,workplace,normalized,first_seen_at,last_seen_at,content_hash,current_snapshot_id,last_run_id,last_provenance)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10,$11,$12,$13,$14)`,
        [postingId, sourceId, opportunity.rows[0]!.id, record.job.externalId, record.job.title, record.job.employer, record.job.location, record.job.workplace, record.job, observedAt, hash, snapshotId, runId, record.provenance]);
      } else {
        if (changed) snapshotId = randomUUID();
        await client.query(`UPDATE job_postings SET title=$2,employer=$3,location=$4,workplace=$5,normalized=$6,
          first_seen_at=LEAST(first_seen_at,$7),last_seen_at=GREATEST(last_seen_at,$7),content_hash=$8,current_snapshot_id=$9,
          last_run_id=CASE WHEN $7 >= last_seen_at THEN $10 ELSE last_run_id END,
          last_provenance=CASE WHEN $7 >= last_seen_at THEN $11 ELSE last_provenance END
          WHERE id=$1`, [postingId, record.job.title, record.job.employer, record.job.location, record.job.workplace, record.job, observedAt, hash, snapshotId, runId, record.provenance]);
      }
      if (changed) {
        await client.query(`INSERT INTO job_snapshots
          (id,posting_id,run_id,revision,content_hash,raw,normalized,provenance,mapping_version,observed_at)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [snapshotId, postingId, runId, (existing?.revision ?? 0) + 1, hash, record.raw, record.job, record.provenance, record.provenance.mappingVersion, observedAt]);
      }
      for (const assessment of assessments === undefined ? [] : Array.isArray(assessments) ? assessments : [assessments]) {
        await this.saveAssessment(client, snapshotId, assessment, observedAt);
      }
      await client.query('COMMIT');
      return existing ? changed ? 'updated' : 'unchanged' : 'created';
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  }

  // Adds assessments of newly introduced contexts or classifier versions to current snapshots, without
  // fetching sources or creating versions. Existing (snapshot, context, version) rows are left unchanged.
  async reassessCurrent(assess: (record: NormalizedRecord) => AssessmentSignal[], batchSize = 200): Promise<{ snapshots: number; added: number }> {
    let after = '00000000-0000-0000-0000-000000000000';
    let snapshots = 0;
    let added = 0;
    for (;;) {
      const batch = await this.pool.query<{ posting_id: string; snapshot_id: string; normalized: NormalizedRecord['job']; raw: Record<string, unknown>; provenance: NormalizedRecord['provenance'] }>(`
        SELECT p.id AS posting_id,s.id AS snapshot_id,s.normalized,s.raw,s.provenance
        FROM job_postings p JOIN job_snapshots s ON s.id=p.current_snapshot_id
        WHERE p.id > $1 ORDER BY p.id LIMIT $2`, [after, batchSize]);
      if (!batch.rows.length) return { snapshots, added };
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        for (const row of batch.rows) {
          for (const assessment of assess({ job: row.normalized, raw: row.raw, provenance: row.provenance })) {
            added += await this.saveAssessment(client, row.snapshot_id, assessment, row.provenance.observedAt);
          }
        }
        await client.query('COMMIT');
      } catch (error) { await client.query('ROLLBACK'); throw error; }
      finally { client.release(); }
      snapshots += batch.rows.length;
      after = batch.rows.at(-1)!.posting_id;
    }
  }

  private async saveAssessment(client: PoolClient, snapshotId: string, assessment: AssessmentSignal, observedAt: string): Promise<number> {
    if (assessment.context === 'LOCATION_MARKET') {
      const result = await client.query(`INSERT INTO location_market_assessments
        (snapshot_id,markets,countries,reason_codes,evidence,classifier_version,disclaimer,checked_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
        ON CONFLICT (snapshot_id,classifier_version) DO NOTHING`,
      [snapshotId, assessment.markets, assessment.countries, JSON.stringify(assessment.reasonCodes), JSON.stringify(assessment.evidence), assessment.classifierVersion, assessment.disclaimer, observedAt]);
      return result.rowCount ?? 0;
    }
    const result = await client.query(`INSERT INTO eligibility_assessments
      (snapshot_id,context,result,reason_codes,evidence,classifier_version,disclaimer,checked_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      ON CONFLICT (snapshot_id,context,classifier_version) DO NOTHING`,
    [snapshotId, assessment.context, assessment.result, JSON.stringify(assessment.reasonCodes), JSON.stringify(assessment.evidence), assessment.classifierVersion, assessment.disclaimer, observedAt]);
    return result.rowCount ?? 0;
  }
}
