import { createPool, loadEnvironment } from '@career-radar/database';
import { collectDiscovery } from './collect-discovery.js';

loadEnvironment();
if (process.argv.length > 2) {
  console.error(JSON.stringify({ event: 'discovery_error', code: 'UNKNOWN_ARGUMENT', usage: 'discover' }));
  process.exit(2);
}
const controller = new AbortController();
const interrupt = () => controller.abort();
process.on('SIGINT', interrupt);
process.on('SIGTERM', interrupt);
const pool = createPool();
try {
  const { exitCode, ...result } = await collectDiscovery(pool, controller.signal);
  console.log(JSON.stringify({ event: 'discovery_complete', ...result }));
  process.exitCode = exitCode;
} catch {
  console.error(JSON.stringify({ event: 'discovery_error', code: 'DISCOVERY_FAILED' }));
  process.exitCode = 1;
} finally {
  await pool.end();
  process.removeListener('SIGINT', interrupt);
  process.removeListener('SIGTERM', interrupt);
}
