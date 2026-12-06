import { expect, it } from 'vitest';
import { registerStatus, storeRegisterSnapshot } from '../../packages/database/src/index.js';
import type { StoredRegisterRow } from '../../packages/database/src/index.js';
import { testDatabase } from './helpers.js';

const row = (key: string, route = 'Skilled Worker'): StoredRegisterRow =>
  ({ key, name: key.toUpperCase(), town: 'London', county: null, typeRating: 'Worker (A rating)', route });

it('keeps one copy per register file, adds newly mapped names, and remembers when a licence was last listed', async () => {
  const db = await testDatabase();
  try {
    const file = { sourceUrl: 'https://assets.publishing.service.gov.uk/media/x/r.csv', rowCount: 100 };
    expect(await registerStatus(db.pool, ['alpha ltd'])).toBeNull();
    const first = await storeRegisterSnapshot(db.pool, { ...file, publishedOn: '2026-11-20', sha256: '1'.repeat(64),
      keys: ['alpha ltd', 'beta ltd'], rows: [row('alpha ltd'), row('alpha ltd', 'Global Business Mobility'), row('beta ltd'), row('unmapped ltd')] });
    expect(first).toMatchObject({ created: true, addedKeys: 2 });
    // Rows for names outside the checked keys are never stored.
    expect((await db.pool.query('SELECT count(*)::int AS n FROM sponsor_register_entries')).rows[0].n).toBe(3);
    // The same file again stores nothing; with a newly mapped name it adds only that name's rows.
    expect(await storeRegisterSnapshot(db.pool, { ...file, publishedOn: '2026-11-20', sha256: '1'.repeat(64), keys: ['alpha ltd'], rows: [row('alpha ltd')] }))
      .toMatchObject({ id: first.id, created: false, addedKeys: 0 });
    expect(await storeRegisterSnapshot(db.pool, { ...file, publishedOn: '2026-11-20', sha256: '1'.repeat(64), keys: ['alpha ltd', 'gamma ltd'],
      rows: [row('alpha ltd'), row('gamma ltd')] })).toMatchObject({ created: false, addedKeys: 1 });
    expect((await db.pool.query('SELECT count(*)::int AS n FROM sponsor_register_entries')).rows[0].n).toBe(4);

    // A later register without beta: the latest is used, and beta's last listing is remembered.
    await storeRegisterSnapshot(db.pool, { ...file, publishedOn: '2026-12-04', sha256: '2'.repeat(64), keys: ['alpha ltd', 'beta ltd', 'gamma ltd'],
      rows: [row('alpha ltd'), row('gamma ltd')] });
    const status = (await registerStatus(db.pool, ['alpha ltd', 'beta ltd', 'gamma ltd']))!;
    expect(status.publishedOn).toBe('2026-12-04');
    expect([...status.checkedKeys].sort()).toEqual(['alpha ltd', 'beta ltd', 'gamma ltd']);
    expect(status.listed.get('alpha ltd')).toHaveLength(1);
    expect(status.listed.has('beta ltd')).toBe(false);
    expect(status.lastListedOn.get('beta ltd')).toBe('2026-11-20');
  } finally { await db.close(); }
});
