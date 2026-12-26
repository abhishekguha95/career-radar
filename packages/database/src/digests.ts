import type { NormalizedRecord } from '@career-radar/contracts';
import type { Pool } from 'pg';
import { refusedResults } from './career-sites.js';
import { openings } from './companies.js';
import type { OpeningRow } from './companies.js';
import { notSeen } from './queries.js';

export interface DigestRow { id: string; record: NormalizedRecord; companyId: string | null; companyName: string | null; reported: boolean; current: boolean }
export interface DigestSource { name: string; status: string; lastSuccessAt: string | null; detail?: string }
export interface StoredDigest { id: number; createdAt: Date; content: string }
export interface DigestDraft { content: string; postingIds: string[] }

// Writes one digest and marks its openings as reported, together. The text is stored, so a crash before the file is
// written loses nothing: latestDigest returns it again. Returns null, and stores nothing, when there is nothing new.
export async function createDigest(pool: Pool, versions: { profile: string; rules: string }, now: Date,
  build: (rows: DigestRow[], tracked: OpeningRow[], sources: DigestSource[]) => DigestDraft | null): Promise<StoredDigest | null> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended('career-radar:digest',0))");
    const rows = (await client.query<Omit<DigestRow, 'record'> & { job: NormalizedRecord['job']; raw: NormalizedRecord['raw']; provenance: NormalizedRecord['provenance'] }>(`
      SELECT p.id,s.normalized AS job,s.raw,s.provenance,l.company_id AS "companyId",c.name AS "companyName",
        i.posting_id IS NOT NULL AS reported,p.external_status='PUBLISHED' AND NOT ${notSeen} AS current
      FROM job_postings p JOIN job_sources src ON src.id=p.source_id JOIN job_snapshots s ON s.id=p.current_snapshot_id
      LEFT JOIN company_postings l ON l.posting_id=p.id LEFT JOIN companies c ON c.id=l.company_id
      LEFT JOIN discovery_digest_items i ON i.posting_id=p.id
      WHERE src.purpose='DISCOVERY' ORDER BY p.first_seen_at,p.id`)).rows;
    const sources = (await client.query<{ name: string; status: string; last: Date | null }>(`SELECT s.employer AS name,s.last_success_at AS last,
      COALESCE((SELECT r.status FROM ingestion_runs r WHERE r.source_id=s.id ORDER BY r.started_at DESC,r.id DESC LIMIT 1),'NEVER_RUN') AS status
      FROM job_sources s WHERE s.purpose='DISCOVERY' AND s.provider<>'TEAMTAILOR' ORDER BY s.employer`)).rows;
    // Career sites are many small sources, so they share one line.
    const sites = (await client.query<{ checked: number; read: number; refused: number }>(`SELECT count(*)::int AS checked,
      count(*) FILTER (WHERE last_result='READ')::int AS read,count(*) FILTER (WHERE last_result=ANY($1))::int AS refused
      FROM career_sites WHERE last_result<>'NOT_TEAMTAILOR'`, [refusedResults])).rows[0]!;
    const siteLine: DigestSource[] = sites.checked ? [{ name: 'Company career sites on Teamtailor', status: 'SUCCEEDED', lastSuccessAt: null,
      detail: `${sites.read} of ${sites.checked} read, ${sites.refused} refused, ${sites.checked - sites.read - sites.refused} could not be read` }] : [];
    const tracked = (await openings(client)).filter((row) => !row.discovery);
    const draft = build(rows.map(({ job, raw, provenance, ...row }) => ({ ...row, record: { job, raw, provenance } })), tracked,
      [...sources.map(({ name, status, last }) => ({ name, status, lastSuccessAt: last?.toISOString() ?? null })), ...siteLine]);
    if (!draft?.postingIds.length) { await client.query('ROLLBACK'); return null; }
    const stored = (await client.query<StoredDigest>(`INSERT INTO discovery_digests (created_at,profile_version,rules_version,content)
      VALUES ($1,$2,$3,$4) RETURNING id,created_at AS "createdAt",content`, [now, versions.profile, versions.rules, draft.content])).rows[0]!;
    await client.query('INSERT INTO discovery_digest_items (posting_id,digest_id) SELECT unnest($1::uuid[]),$2', [draft.postingIds, stored.id]);
    await client.query('COMMIT');
    return stored;
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}

export async function latestDigest(pool: Pool): Promise<StoredDigest | null> {
  return (await pool.query<StoredDigest>('SELECT id,created_at AS "createdAt",content FROM discovery_digests ORDER BY id DESC LIMIT 1')).rows[0] ?? null;
}
