import type { Dataset, EligibilitySignal, JobsQuery, MarketSignal, SponsorshipSignal, NormalizedJob, Provenance, SourcesQuery } from '@career-radar/contracts';
import type { Pool, PoolClient } from 'pg';
import { activeDetectorVersions } from '@career-radar/contracts';

interface JobRow<T> {
  id: string;
  opportunity_id: string;
  normalized: T;
  first_seen_at: Date;
  last_seen_at: Date;
  content_changed_at: Date;
  revision: number;
  observation: { state: string; latestCompleteCollectionAt: string | null };
  external_status: string;
  last_provenance: Provenance;
  source: { id: string; provider: string; region: string; site: string; mode: string; purpose: string; health: string; lastSuccessfulRunAt: string | null };
  run: { id: string; status: string; complete: boolean; startedAt: string; finishedAt: string | null };
  assessment: EligibilitySignal | null;
  sponsorship: SponsorshipSignal | null;
  market: MarketSignal | null;
}

// Latest assessment of one context for the posting's current snapshot. Context values are constants, never request text.
function latestAssessment(context: 'INDIA_REMOTE' | 'EUROPE_SPONSORSHIP'): string {
  return `SELECT jsonb_build_object('context',e.context,'result',e.result,'reasonCodes',e.reason_codes,
      'evidence',e.evidence,'classifierVersion',e.classifier_version,'disclaimer',e.disclaimer) AS signal
    FROM eligibility_assessments e WHERE e.snapshot_id=p.current_snapshot_id AND e.context='${context}'
    AND e.classifier_version='${activeDetectorVersions[context]}'`;
}

// The source's latest complete, successful run. PARTIAL/FAILED/ABORTED runs never establish absence.
const latestComplete = `SELECT rc.id,rc.started_at,rc.finished_at FROM ingestion_runs rc
  WHERE rc.source_id=p.source_id AND rc.status='SUCCEEDED' AND rc.complete ORDER BY rc.started_at DESC,rc.id DESC LIMIT 1`;
// Not seen: the posting's last observing run started before that run. Run start times only, never source/fixture times.
export const notSeen = `EXISTS (SELECT 1 FROM ingestion_runs lr, LATERAL (${latestComplete}) lc WHERE lr.id=p.last_run_id AND lr.started_at<lc.started_at)`;

const latestMarkets = `(SELECT m.markets FROM location_market_assessments m WHERE m.snapshot_id=p.current_snapshot_id
  AND m.classifier_version='${activeDetectorVersions.LOCATION_MARKET}')`;

const joins = `FROM job_postings p
  JOIN job_sources s ON s.id=p.source_id
  JOIN ingestion_runs r ON r.id=p.last_run_id
  JOIN job_snapshots cs ON cs.id=p.current_snapshot_id
  LEFT JOIN LATERAL (${latestComplete}) lc ON true
  LEFT JOIN LATERAL (${latestAssessment('INDIA_REMOTE')}) a ON true
  LEFT JOIN LATERAL (${latestAssessment('EUROPE_SPONSORSHIP')}) sp ON true
  LEFT JOIN LATERAL (SELECT jsonb_build_object('context','LOCATION_MARKET','markets',to_jsonb(m.markets),'countries',to_jsonb(m.countries),
      'reasonCodes',m.reason_codes,'evidence',m.evidence,'classifierVersion',m.classifier_version,'disclaimer',m.disclaimer) AS signal
    FROM location_market_assessments m WHERE m.snapshot_id=p.current_snapshot_id
    AND m.classifier_version='${activeDetectorVersions.LOCATION_MARKET}') mk ON true`;

const columns = `p.id,p.opportunity_id,p.first_seen_at,p.last_seen_at,p.external_status,p.last_provenance,
  jsonb_build_object('id',s.id,'provider',s.provider,'region',s.region,'site',s.site,'mode',s.mode,'purpose',s.purpose,
    'health',s.health,'lastSuccessfulRunAt',s.last_success_at) AS source,
  jsonb_build_object('id',r.id,'status',r.status,'complete',r.complete,'startedAt',r.started_at,'finishedAt',r.finished_at) AS run,
  a.signal AS assessment, sp.signal AS sponsorship, mk.signal AS market,
  cs.observed_at AS content_changed_at, cs.revision,
  jsonb_build_object('state',CASE WHEN lc.id IS NULL THEN 'NO_COMPLETE_COLLECTION'
      WHEN r.started_at<lc.started_at THEN 'NOT_SEEN_IN_LATEST_COMPLETE' ELSE 'SEEN_IN_LATEST_COMPLETE' END,
    'latestCompleteCollectionAt',lc.finished_at) AS observation`;

function present<T>(row: JobRow<T>) {
  return {
    ...row.normalized,
    id: row.id,
    opportunityId: row.opportunity_id,
    firstSeenAt: row.first_seen_at.toISOString(),
    lastSeenAt: row.last_seen_at.toISOString(),
    contentChangedAt: row.content_changed_at.toISOString(),
    revision: row.revision,
    observation: row.observation,
    externalStatus: row.external_status,
    source: row.source,
    latestRun: row.run,
    eligibility: row.assessment,
    sponsorship: row.sponsorship,
    market: row.market,
  };
}

async function readTransaction<T>(pool: Pool, operation: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const result = await operation(client);
    await client.query('COMMIT');
    return result;
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}

// Constant SQL fragments keyed by validated values; never interpolate request text.
const datasetCondition: Record<Dataset, string> = { REAL: "s.purpose='EMPLOYER'", DEMO: "s.purpose IN ('PROVIDER_DEMO','SAMPLE')" };

function literalPattern(value: string): string {
  return `%${value.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
}

export class JobsReader {
  constructor(private readonly pool: Pool) {}

  async sources(query: SourcesQuery = {}) {
    const where = query.dataset ? `WHERE ${datasetCondition[query.dataset]}` : '';
    const result = await this.pool.query<{
      id: string; provider: string; region: string; site: string; mode: string; purpose: string; employer: string; health: string;
      last_success_at: Date | null; job_count: number; remote_count: number; not_seen_count: number; latest_run: JobRow<never>['run'] | null;
    }>(`SELECT s.id,s.provider,s.region,s.site,s.mode,s.purpose,s.employer,s.health,s.last_success_at,
      count(p.id)::integer AS job_count,
      count(p.id) FILTER (WHERE p.workplace='REMOTE')::integer AS remote_count,
      count(p.id) FILTER (WHERE ${notSeen})::integer AS not_seen_count,
      latest.run AS latest_run
      FROM job_sources s LEFT JOIN job_postings p ON p.source_id=s.id
      LEFT JOIN LATERAL (
        SELECT jsonb_build_object('id',r.id,'status',r.status,'complete',r.complete,'startedAt',r.started_at,'finishedAt',r.finished_at) AS run
        FROM ingestion_runs r WHERE r.source_id=s.id ORDER BY r.started_at DESC,r.id DESC LIMIT 1
      ) latest ON true
      ${where}
      GROUP BY s.id,latest.run ORDER BY s.employer,s.mode,s.id`);
    return { data: result.rows.map((row) => ({
      id: row.id, provider: row.provider, region: row.region, site: row.site, mode: row.mode, purpose: row.purpose, employer: row.employer,
      health: row.health, lastSuccessfulRunAt: row.last_success_at?.toISOString() ?? null,
      jobCount: row.job_count, remoteCount: row.remote_count, notSeenCount: row.not_seen_count, latestRun: row.latest_run,
    })) };
  }

  async list(query: JobsQuery) {
    const conditions: string[] = [];
    const values: unknown[] = [];
    const add = (value: unknown) => { values.push(value); return `$${values.length}`; };
    if (query.title) conditions.push(`p.title ILIKE ${add(literalPattern(query.title))}`);
    if (query.source) conditions.push(`p.source_id=${add(query.source)}`);
    if (query.location) {
      const parameter = add(literalPattern(query.location));
      conditions.push(`(p.location ILIKE ${parameter} OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(p.normalized->'allLocations') loc(value) WHERE loc.value ILIKE ${parameter}))`);
    }
    if (query.observedSince) conditions.push(`p.last_seen_at >= ${add(query.observedSince)}::timestamptz`);
    if (query.firstSeenSince) conditions.push(`p.first_seen_at >= ${add(query.firstSeenSince)}::timestamptz`);
    if (query.changedSince) conditions.push(`(SELECT c.observed_at FROM job_snapshots c WHERE c.id=p.current_snapshot_id) >= ${add(query.changedSince)}::timestamptz`);
    if (query.listing) conditions.push(query.listing === 'NOT_SEEN' ? notSeen : `NOT ${notSeen}`);
    if (query.workplace) conditions.push(`p.workplace=ANY(${add(query.workplace)}::text[])`);
    if (query.mode) conditions.push(`s.mode=${add(query.mode)}`);
    if (query.dataset) conditions.push(datasetCondition[query.dataset]);
    if (query.sponsorship) {
      conditions.push(`(SELECT e.result FROM eligibility_assessments e WHERE e.snapshot_id=p.current_snapshot_id AND e.context='EUROPE_SPONSORSHIP'
        AND e.classifier_version='${activeDetectorVersions.EUROPE_SPONSORSHIP}')=${add(query.sponsorship)}`);
    }
    // Unknown includes postings not yet assessed and those whose locations name no recognized place.
    if (query.market === 'UNKNOWN') conditions.push(`coalesce(cardinality(${latestMarkets}),0)=0`);
    // coalesce makes ANY take an array expression; ANY over a bare subquery would compare against whole arrays.
    else if (query.market) conditions.push(`${add(query.market)}::text=ANY(coalesce(${latestMarkets},ARRAY[]::text[]))`);
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    return readTransaction(this.pool, async (client) => {
      const count = await client.query<{ total: string }>(`SELECT count(*) AS total FROM job_postings p JOIN job_sources s ON s.id=p.source_id ${where}`, values);
      const total = Number(count.rows[0]!.total);
      const rows = await client.query<JobRow<Omit<NormalizedJob, 'description'>>>(`
        SELECT ${columns},p.normalized - 'description' AS normalized ${joins} ${where}
        ORDER BY p.last_seen_at DESC,p.id DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, query.limit, (query.page - 1) * query.limit]);
      return {
        data: rows.rows.map(present),
        pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit), hasNext: query.page * query.limit < total },
      };
    });
  }

  async get(id: string) {
    return readTransaction(this.pool, async (client) => {
      const result = await client.query<JobRow<NormalizedJob>>(`SELECT ${columns},p.normalized ${joins} WHERE p.id=$1`, [id]);
      const row = result.rows[0];
      if (!row) return null;
      const snapshot = (await client.query<{ id: string; revision: number; raw: Record<string, unknown>; provenance: Provenance; content_hash: string; recorded_at: Date }>(`
        SELECT s.id,s.revision,s.raw,s.provenance,s.content_hash,s.recorded_at
        FROM job_snapshots s JOIN job_postings p ON p.current_snapshot_id=s.id WHERE p.id=$1`, [id])).rows[0]!;
      const history = await client.query<{ id: string; revision: number; title: string; observed_at: Date; mapping_version: string; content_hash: string }>(`
        SELECT id,revision,normalized->>'title' AS title,observed_at,mapping_version,content_hash
        FROM job_snapshots WHERE posting_id=$1 ORDER BY revision DESC LIMIT 20`, [id]);
      return {
        ...present(row),
        provenance: {
          latestObservation: row.last_provenance,
          currentSnapshot: {
            id: snapshot.id, revision: snapshot.revision, raw: snapshot.raw, ...snapshot.provenance,
            contentHash: snapshot.content_hash, recordedAt: snapshot.recorded_at.toISOString(),
          },
          history: {
            total: snapshot.revision,
            hasMore: snapshot.revision > history.rows.length,
            data: history.rows.map((item) => ({ id: item.id, revision: item.revision, title: item.title, observedAt: item.observed_at.toISOString(), mappingVersion: item.mapping_version, contentHash: item.content_hash })),
          },
        },
      };
    });
  }
}
