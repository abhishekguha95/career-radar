import type { NormalizedRecord } from '@career-radar/contracts';
import type { Pool, PoolClient } from 'pg';

export interface PostingCompany {
  name: string; orgNumber: string | null; domain: string | null; unconfirmedDomain: string | null; board: string | null; evidenceUrl: string;
}
export interface LinkResult { postings: number; companiesCreated: number; unidentified: number; conflicts: number }

interface Pending { postingId: string; snapshotId: string; firstSeenAt: Date; identity: PostingCompany }

// Links discovery postings to companies by exact identifiers (D040). Runs offline over stored postings, in one
// transaction, so an interrupted run leaves nothing behind and a repeated run changes nothing.
export async function linkCompanies(pool: Pool, identify: (record: NormalizedRecord) => PostingCompany | null): Promise<LinkResult> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended('career-radar:companies',0))");
    const rows = (await client.query<{ posting_id: string; snapshot_id: string; first_seen_at: Date } & Pick<NormalizedRecord, 'raw' | 'provenance'> & { normalized: NormalizedRecord['job'] }>(`
      SELECT p.id AS posting_id,s.id AS snapshot_id,p.first_seen_at,s.normalized,s.raw,s.provenance
      FROM job_postings p JOIN job_sources src ON src.id=p.source_id JOIN job_snapshots s ON s.id=p.current_snapshot_id
      LEFT JOIN company_postings l ON l.posting_id=p.id
      WHERE src.purpose='DISCOVERY' AND l.snapshot_id IS DISTINCT FROM s.id
      ORDER BY p.first_seen_at,p.external_id`)).rows;
    const result: LinkResult = { postings: 0, companiesCreated: 0, unidentified: 0, conflicts: 0 };
    // Read every ad of one legal entity together, so its identity does not depend on which ad came first.
    const employers = new Map<string, Pending[]>();
    for (const row of rows) {
      const identity = identify({ job: row.normalized, raw: row.raw, provenance: row.provenance });
      if (!identity) { result.unidentified++; continue; }
      const key = identity.orgNumber ? `org:${identity.orgNumber}` : identity.domain ? `domain:${identity.domain}` : `board:${identity.board}`;
      const group = employers.get(key) ?? [];
      group.push({ postingId: row.posting_id, snapshotId: row.snapshot_id, firstSeenAt: row.first_seen_at, identity });
      employers.set(key, group);
    }
    const owner = async (kind: string, value: string | null) => value === null ? undefined
      : (await client.query<{ company_id: string }>('SELECT company_id FROM company_identifiers WHERE kind=$1 AND value=$2', [kind, value])).rows[0]?.company_id;
    for (const group of employers.values()) {
      const first = group[0]!;
      const { orgNumber } = first.identity;
      const domains = new Map(group.filter((item) => item.identity.domain !== null).map((item) => [item.identity.domain!, item]));
      const boards = new Map(group.filter((item) => item.identity.board !== null).map((item) => [item.identity.board!, item]));
      let companyId = await owner('ORG_NUMBER_SE', orgNumber);
      for (const domain of domains.keys()) companyId ??= await owner('DOMAIN', domain);
      for (const board of boards.keys()) companyId ??= await owner('BOARD', board);
      if (!companyId) {
        companyId = (await client.query<{ id: string }>('INSERT INTO companies (name,first_seen_at) VALUES ($1,$2) RETURNING id',
          [first.identity.name, first.firstSeenAt])).rows[0]!.id;
        result.companiesCreated++;
      }
      const claims: [string, string, Pending][] = [...domains].map(([domain, item]) => ['DOMAIN', domain, item]);
      for (const [board, item] of boards) claims.push(['BOARD', board, item]);
      if (orgNumber) claims.push(['ORG_NUMBER_SE', orgNumber, first]);
      for (const [kind, value, item] of claims) {
        await client.query(`INSERT INTO company_identifiers (kind,value,company_id,evidence_url,first_seen_at)
          VALUES ($1,$2,$3,$4,$5) ON CONFLICT (kind,value) DO NOTHING`, [kind, value, companyId, item.identity.evidenceUrl, item.firstSeenAt]);
      }
      for (const { postingId, snapshotId, identity } of group) {
        // Two known companies are never merged automatically. The posting stays with its own and carries the flag.
        const conflict = identity.domain && await owner('DOMAIN', identity.domain) !== companyId ? 'DOMAIN_OF_ANOTHER_COMPANY'
          : identity.unconfirmedDomain ? 'DOMAIN_UNCONFIRMED' : null;
        await client.query(`INSERT INTO company_postings (posting_id,company_id,snapshot_id,conflict) VALUES ($1,$2,$3,$4)
          ON CONFLICT (posting_id) DO UPDATE SET company_id=EXCLUDED.company_id,snapshot_id=EXCLUDED.snapshot_id,conflict=EXCLUDED.conflict,linked_at=now()`,
        [postingId, companyId, snapshotId, conflict]);
        result.postings++;
        if (conflict) result.conflicts++;
      }
    }
    await client.query('COMMIT');
    return result;
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}

export interface OpeningRow { id: string; discovery: boolean; title: string; employer: string; companyId: string | null; urls: (string | null)[] }

// Published live openings from employer feeds and discovery sources, for comparing the two.
export async function openings(pool: Pool | PoolClient): Promise<OpeningRow[]> {
  return (await pool.query<OpeningRow>(`SELECT p.id,s.purpose='DISCOVERY' AS discovery,p.title,p.employer,l.company_id AS "companyId",
    ARRAY[p.normalized->>'canonicalUrl',p.normalized->>'applyUrl'] AS urls
    FROM job_postings p JOIN job_sources s ON s.id=p.source_id LEFT JOIN company_postings l ON l.posting_id=p.id
    WHERE s.purpose IN ('EMPLOYER','DISCOVERY') AND p.external_status='PUBLISHED' ORDER BY p.first_seen_at,p.id`)).rows;
}
