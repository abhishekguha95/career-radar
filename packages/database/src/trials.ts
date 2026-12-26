import { activeDetectorVersions, trialResponseSchema } from '@career-radar/contracts';
import type { TrialDecision, PostingFacts } from '@career-radar/contracts';
import type { Pool } from 'pg';

interface TrialPoolRow {
  id: string; sourceId: string; snapshotId: string; title: string; employer: string; description: string | null;
  countries: string[]; sponsorship: string | null; indiaRemote: string | null; lastSeenAt: Date;
  postedAt: string | null; firstSeenAt: Date; seenInTrial: boolean;
  allLocations: string[]; workplace: 'REMOTE' | 'HYBRID' | 'ON_SITE' | 'UNKNOWN'; sponsorshipEvidence: { text: string }[] | null; indiaRemoteEvidence: { text: string }[] | null;
  location: string | null; canonicalUrl: string | null;
}

// Select only employer postings observed at or after a complete successful run. The same pool feeds both lists.
// A posting counts as already trialled only once its trial has a decision; an unreviewed trial can be replaced.
// Reading any field of the stored posting JSON unpacks all of it, description included: about half a second for the
// whole corpus. A light scan skips those fields, since eligibility needs only title, countries and sponsorship; the
// caller then loads them for the postings it keeps (postingDetails). Fixed SQL fragments only; no input reaches them.
export async function trialPool(pool: Pool, options: { light?: boolean } = {}) {
  const field = (sql: string, empty = 'NULL') => options.light ? empty : sql;
  const result = await pool.query<TrialPoolRow>(`SELECT p.id,p.source_id AS "sourceId",p.current_snapshot_id AS "snapshotId",p.title,p.employer,
    ${field("p.normalized->>'description'")} AS description,${field("p.normalized->>'location'")} AS location,
    ${field("p.normalized->>'canonicalUrl'")} AS "canonicalUrl",p.last_seen_at AS "lastSeenAt",
    ${field("p.normalized->>'postedAt'")} AS "postedAt",p.first_seen_at AS "firstSeenAt",coalesce(m.countries,'{}') AS countries,
    ${field("coalesce(p.normalized->'allLocations','[]'::jsonb)", "'[]'::jsonb")} AS "allLocations",p.workplace,sp.evidence AS "sponsorshipEvidence",
    sp.result AS sponsorship,ir.result AS "indiaRemote",ir.evidence AS "indiaRemoteEvidence",EXISTS (
      SELECT 1 FROM job_snapshots old JOIN shortlist_trial_items ti ON ti.snapshot_id=old.id WHERE old.posting_id=p.id
        AND EXISTS (SELECT 1 FROM shortlist_trial_items d WHERE d.trial_id=ti.trial_id AND d.decision IS NOT NULL)
    ) AS "seenInTrial"
    FROM job_postings p JOIN job_sources s ON s.id=p.source_id
    JOIN ingestion_runs r ON r.id=p.last_run_id
    JOIN LATERAL (SELECT started_at FROM ingestion_runs rc WHERE rc.source_id=s.id AND rc.status='SUCCEEDED' AND rc.complete
      ORDER BY rc.started_at DESC LIMIT 1) lc ON r.started_at>=lc.started_at
    LEFT JOIN location_market_assessments m ON m.snapshot_id=p.current_snapshot_id AND m.classifier_version=$1
    LEFT JOIN eligibility_assessments sp ON sp.snapshot_id=p.current_snapshot_id AND sp.context='EUROPE_SPONSORSHIP' AND sp.classifier_version=$2
    LEFT JOIN eligibility_assessments ir ON ir.snapshot_id=p.current_snapshot_id AND ir.context='INDIA_REMOTE' AND ir.classifier_version=$3
    WHERE s.mode='LIVE' AND s.purpose='EMPLOYER' AND p.external_status='PUBLISHED'
    ORDER BY p.last_seen_at DESC,p.id DESC LIMIT 5001`, [
    activeDetectorVersions.LOCATION_MARKET, activeDetectorVersions.EUROPE_SPONSORSHIP, activeDetectorVersions.INDIA_REMOTE,
  ]);
  if (result.rows.length > 5000) throw new Error('TRIAL_POOL_LIMIT');
  return result.rows;
}

export interface TrialSelection {
  snapshotId: string; baselineRank: number | null; shortlistRank: number | null; reasons: string[]; facts?: PostingFacts | null;
}

export async function createTrial(pool: Pool, input: {
  profileVersion: string; matcherVersion: string; poolSize: number; lastCollectedAt: Date; items: TrialSelection[];
}, options: { replaceUnreviewed?: boolean } = {}) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('career-radar:trial-prepare'))");
    // Replace only trials without a single decision. Any recorded judgement keeps its trial open for resumption.
    if (options.replaceUnreviewed) {
      // Lock every item first so a concurrent review write either commits before this check or finds its row gone.
      const rows = (await client.query<{id: string; decided: boolean}>(`SELECT trial_id AS id,decision IS NOT NULL AS decided
        FROM shortlist_trial_items FOR UPDATE`)).rows;
      const decided = new Set(rows.filter(row => row.decided).map(row => row.id));
      const unreviewed = [...new Set(rows.map(row => row.id))].filter(id => !decided.has(id));
      await client.query('DELETE FROM shortlist_trial_items WHERE trial_id=ANY($1::uuid[])', [unreviewed]);
      await client.query('DELETE FROM shortlist_trials WHERE id=ANY($1::uuid[])', [unreviewed]);
    }
    const open = await client.query<{id: string}>('SELECT trial_id AS id FROM shortlist_trial_items WHERE decision IS NULL LIMIT 1');
    if (open.rows[0]) {
      await client.query('COMMIT');
      return { id: open.rows[0].id, created: false };
    }
    if (!input.items.length) throw new Error('EMPTY_TRIAL');
    const previous = await client.query(`SELECT 1 FROM shortlist_trial_items ti JOIN job_snapshots old ON old.id=ti.snapshot_id
      JOIN job_snapshots selected ON selected.posting_id=old.posting_id WHERE selected.id=ANY($1::uuid[]) LIMIT 1`,
    [input.items.map(item => item.snapshotId)]);
    if (previous.rowCount) throw new Error('TRIAL_POOL_CHANGED');
    const result = await client.query<{id: string}>(`INSERT INTO shortlist_trials
      (profile_version,matcher_version,detector_versions,pool_size,last_collected_at) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
    [input.profileVersion,input.matcherVersion,activeDetectorVersions,input.poolSize,input.lastCollectedAt]);
    const id = result.rows[0]!.id;
    for (const [index,item] of input.items.entries()) {
      await client.query(`INSERT INTO shortlist_trial_items (trial_id,snapshot_id,position,baseline_rank,shortlist_rank,reasons,facts)
        VALUES ($1,$2,$3,$4,$5,$6,$7)`, [id,item.snapshotId,index+1,item.baselineRank,item.shortlistRank,item.reasons,item.facts ?? null]);
    }
    await client.query('COMMIT');
    return { id, created: true };
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}

export async function readTrial(pool: Pool, id?: string) {
  const result = await pool.query(`WITH chosen AS (SELECT * FROM shortlist_trials WHERE ($1::uuid IS NULL OR id=$1)
    ORDER BY created_at DESC,id DESC LIMIT 1)
    SELECT t.id,t.created_at,t.last_collected_at,t.pool_size,i.snapshot_id,i.decision,i.review_seconds,i.reasons,i.facts,
    i.baseline_rank,i.shortlist_rank,s.revision,s.observed_at,s.normalized->>'title' AS title,s.normalized->>'employer' AS employer,
    s.normalized->>'location' AS location,s.normalized->>'description' AS description
    FROM chosen t JOIN shortlist_trial_items i ON i.trial_id=t.id JOIN job_snapshots s ON s.id=i.snapshot_id ORDER BY i.position`, [id ?? null]);
  const first = result.rows[0];
  if (!first) return { trial: null };
  const complete = result.rows.every(row => row.decision !== null);
  return trialResponseSchema.parse({ trial: {
    id: first.id, createdAt: first.created_at.toISOString(), collectedAt: first.last_collected_at.toISOString(), poolSize: first.pool_size, complete,
    items: result.rows.map(row => ({
      snapshotId: row.snapshot_id, title: row.title, employer: row.employer, location: row.location, description: row.description,
      revision: row.revision, observedAt: row.observed_at.toISOString(), decision: row.decision, seconds: row.review_seconds,
      baselineRank: complete ? row.baseline_rank : null, shortlistRank: complete ? row.shortlist_rank : null, reasons: complete ? row.reasons : [],
      // Facts are identical in kind for every card, so they stay visible while the lists are hidden.
      facts: row.facts ?? null,
    })),
  } });
}

export async function recordTrialDecision(pool: Pool, id: string, snapshotId: string, decision: TrialDecision, seconds: number) {
  // First decision wins. Replaying that decision preserves its original elapsed time.
  const result = await pool.query(`UPDATE shortlist_trial_items SET decision=$3,review_seconds=coalesce(review_seconds,$4)
    WHERE trial_id=$1 AND snapshot_id=$2 AND (decision IS NULL OR decision=$3)`, [id,snapshotId,decision,seconds]);
  return result.rowCount === 1;
}
