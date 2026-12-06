import { fetchRegister, readSponsorMapping, RegisterError, registerKey } from '@career-radar/core';
import { createPool, loadEnvironment, storeRegisterSnapshot } from '@career-radar/database';

// D038: download the current GOV.UK register of licensed sponsors and keep the rows for mapped employers.
// A failed or implausible download stores nothing, so the last good register stays in use.
loadEnvironment();
if (process.argv.length > 2) {
  console.error(JSON.stringify({ event: 'sponsor_register_error', code: 'UNKNOWN_ARGUMENT', usage: 'sponsors:refresh' }));
  process.exit(2);
}
const pool = createPool();
try {
  const mapping = await readSponsorMapping(process.env.CAREER_RADAR_SPONSOR_MAPPING ?? 'config/uk-sponsor-register.json');
  const names = mapping.employers.flatMap(entry => entry.registerNames);
  const keys = [...new Set(names.map(registerKey))];
  const register = await fetchRegister();
  const rows = register.rows.filter(row => keys.includes(registerKey(row.name))).map(row => ({ ...row, key: registerKey(row.name) }));
  const stored = await storeRegisterSnapshot(pool, { publishedOn: register.publishedOn, sourceUrl: register.sourceUrl, sha256: register.sha256,
    rowCount: register.rows.length, keys, rows });
  const found = new Set(rows.map(row => row.key));
  console.log(JSON.stringify({ event: 'sponsor_register_ready', publishedOn: register.publishedOn, rows: register.rows.length,
    malformedRows: register.malformed, newFile: stored.created, mappedNames: keys.length, listedNames: found.size,
    notListed: names.filter(name => !found.has(registerKey(name))) }));
} catch (error) {
  console.error(JSON.stringify({ event: 'sponsor_register_error', code: error instanceof RegisterError ? error.code : 'STORE_FAILED' }));
  process.exitCode = 1;
} finally { await pool.end(); }
