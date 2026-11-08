import { readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { runner } from 'node-pg-migrate';
import type { Pool } from 'pg';

const migrationsDir = fileURLToPath(new URL('../migrations', import.meta.url));
let expected: Promise<string[]> | undefined;

// Migration files shipped with this build that the connected schema has not applied. Throws if the
// migrations table is missing, which callers treat as not ready.
export async function pendingMigrations(pool: Pool): Promise<string[]> {
  expected ??= readdir(migrationsDir).then((files) => files.filter((file) => file.endsWith('.sql')).map((file) => file.slice(0, -4)).sort());
  const applied = new Set((await pool.query<{ name: string }>('SELECT name FROM pgmigrations')).rows.map((row) => row.name));
  return (await expected).filter((name) => !applied.has(name));
}

export async function migrate(pool: Pool, schema = 'public'): Promise<number> {
  if (!/^[a-z][a-z0-9_]{0,62}$/.test(schema)) throw new Error('Invalid migration schema');
  const client = await pool.connect();
  try {
    const migrations = await runner({
      dbClient: client,
      dir: migrationsDir,
      direction: 'up',
      schema,
      migrationsSchema: schema,
      migrationsTable: 'pgmigrations',
      checkOrder: true,
      singleTransaction: true,
      log: () => {},
    });
    return migrations.length;
  } finally { client.release(); }
}
