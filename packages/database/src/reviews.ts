import type { Pool } from 'pg';

export type ReviewDecision = 'SAVE' | 'VERIFY' | 'DISMISS';
export interface PostingReview { decision: ReviewDecision; decidedAt: string; origin: 'VIEW' | 'TRIAL' }

// The current decision per posting: the latest view decision, which may be an undo, or else the latest trial judgement.
export async function postingReviews(pool: Pool, postingIds: string[]): Promise<Map<string, PostingReview>> {
  const result = await pool.query<{ id: string; viewed: boolean; decision: ReviewDecision | null; decidedAt: Date | null; origin: 'VIEW' | 'TRIAL' }>(
    `SELECT p.id,r.id IS NOT NULL AS viewed,
       CASE WHEN r.id IS NOT NULL THEN r.decision ELSE tr.decision END AS decision,
       CASE WHEN r.id IS NOT NULL THEN r.created_at ELSE tr.created_at END AS "decidedAt",
       CASE WHEN r.id IS NOT NULL THEN 'VIEW' ELSE 'TRIAL' END AS origin
     FROM unnest($1::uuid[]) AS p(id)
     LEFT JOIN LATERAL (SELECT id,decision,created_at FROM posting_reviews WHERE posting_id=p.id ORDER BY id DESC LIMIT 1) r ON true
     LEFT JOIN LATERAL (SELECT ti.decision,t.created_at FROM shortlist_trial_items ti JOIN shortlist_trials t ON t.id=ti.trial_id
       JOIN job_snapshots s ON s.id=ti.snapshot_id WHERE s.posting_id=p.id AND ti.decision IS NOT NULL
       ORDER BY t.created_at DESC,t.id DESC LIMIT 1) tr ON true`, [postingIds]);
  const reviews = new Map<string, PostingReview>();
  for (const row of result.rows) {
    if (row.decision && row.decidedAt) reviews.set(row.id, { decision: row.decision, decidedAt: row.decidedAt.toISOString(), origin: row.origin });
  }
  return reviews;
}

// Records a decision, or an undo when decision is null, against a revision of that posting. False when they do not belong together.
export async function recordPostingReview(pool: Pool, postingId: string, snapshotId: string, decision: ReviewDecision | null) {
  const result = await pool.query(`INSERT INTO posting_reviews (posting_id,snapshot_id,decision)
    SELECT posting_id,id,$3 FROM job_snapshots WHERE id=$2 AND posting_id=$1`, [postingId, snapshotId, decision]);
  return result.rowCount === 1;
}

export interface PostingDetails {
  description: string | null; location: string | null; canonicalUrl: string | null; postedAt: string | null; allLocations: string[];
}

// The stored posting fields a light candidate scan skipped, for the few postings a view keeps.
export async function postingDetails(pool: Pool, postingIds: string[]): Promise<Map<string, PostingDetails>> {
  const result = await pool.query<PostingDetails & { id: string }>(`SELECT id,normalized->>'description' AS description,
    normalized->>'location' AS location,normalized->>'canonicalUrl' AS "canonicalUrl",normalized->>'postedAt' AS "postedAt",
    coalesce(normalized->'allLocations','[]'::jsonb) AS "allLocations" FROM job_postings WHERE id=ANY($1::uuid[])`, [postingIds]);
  return new Map(result.rows.map(({ id, ...details }) => [id, details]));
}
