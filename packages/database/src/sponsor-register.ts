import type { Pool } from 'pg';

export interface StoredRegisterRow {
  key: string; name: string; town: string | null; county: string | null; typeRating: string; route: string;
}

// Stores one published register file, keeping only rows for the checked names. A file already stored by hash gains
// rows only for names it had not checked, so changing the mapping never needs a second copy of the file.
export async function storeRegisterSnapshot(pool: Pool, input: {
  publishedOn: string; sourceUrl: string; sha256: string; rowCount: number; keys: string[]; rows: StoredRegisterRow[];
}) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('career-radar:sponsor-register'))");
    const existing = (await client.query<{ id: string; checked: string[] }>(
      'SELECT id,checked_keys AS checked FROM sponsor_register_snapshots WHERE sha256=$1', [input.sha256])).rows[0];
    const keys = [...new Set(input.keys)];
    const added = existing ? keys.filter(key => !existing.checked.includes(key)) : keys;
    const id = existing?.id ?? (await client.query<{ id: string }>(`INSERT INTO sponsor_register_snapshots
      (published_on,source_url,sha256,row_count,checked_keys) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
    [input.publishedOn, input.sourceUrl, input.sha256, input.rowCount, keys])).rows[0]!.id;
    if (existing && added.length) {
      await client.query('UPDATE sponsor_register_snapshots SET checked_keys=checked_keys||$2::text[] WHERE id=$1', [id, added]);
    }
    for (const row of input.rows.filter(item => added.includes(item.key))) {
      await client.query(`INSERT INTO sponsor_register_entries (snapshot_id,organisation_key,organisation_name,town,county,type_rating,route)
        VALUES ($1,$2,$3,$4,$5,$6,$7)`, [id, row.key, row.name, row.town, row.county, row.typeRating, row.route]);
    }
    await client.query('COMMIT');
    return { id, created: !existing, addedKeys: added.length };
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}

// The latest published register: which names it checked, their rows, and for each name the last earlier register that listed it.
export async function registerStatus(pool: Pool, keys: string[]) {
  const latest = (await pool.query<{ id: string; publishedOn: string; checked: string[] }>(`SELECT id,to_char(published_on,'YYYY-MM-DD') AS "publishedOn",
    checked_keys AS checked FROM sponsor_register_snapshots ORDER BY published_on DESC,fetched_at DESC LIMIT 1`)).rows[0];
  if (!latest) return null;
  const rows = (await pool.query<StoredRegisterRow>(`SELECT organisation_key AS key,organisation_name AS name,town,county,
    type_rating AS "typeRating",route FROM sponsor_register_entries WHERE snapshot_id=$1 AND organisation_key=ANY($2::text[])
    ORDER BY organisation_name,route`, [latest.id, keys])).rows;
  const earlier = (await pool.query<{ key: string; listedOn: string }>(`SELECT e.organisation_key AS key,to_char(max(s.published_on),'YYYY-MM-DD') AS "listedOn"
    FROM sponsor_register_entries e JOIN sponsor_register_snapshots s ON s.id=e.snapshot_id
    WHERE e.organisation_key=ANY($1::text[]) AND s.id<>$2 GROUP BY e.organisation_key`, [keys, latest.id])).rows;
  const listed = new Map<string, StoredRegisterRow[]>();
  for (const row of rows) (listed.get(row.key) ?? listed.set(row.key, []).get(row.key)!).push(row);
  return { publishedOn: latest.publishedOn, checkedKeys: new Set(latest.checked), listed, lastListedOn: new Map(earlier.map(row => [row.key, row.listedOn])) };
}
