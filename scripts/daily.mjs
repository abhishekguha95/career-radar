// Daily run: start the database, back it up, collect every live employer source, then reassess, then refresh the
// UK sponsor register (D038); a failed register download keeps the last good one.
// Writes one log file per day under the Git-ignored .local/logs. Exit codes: 0 ok; 2 collected with
// warnings (failed, partial or shrunken feeds); 1 could not run (database, backup or build missing).
import { spawn } from 'node:child_process';
import { appendFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const logs = join(root, '.local', 'logs');
await mkdir(logs, { recursive: true });
const log = join(logs, `daily-${new Date().toISOString().slice(0, 10)}.log`);
const write = (line) => appendFile(log, `${line}\n`);

function step(name, command, args) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', (chunk) => appendFile(log, chunk));
    child.stderr.on('data', (chunk) => appendFile(log, chunk));
    child.on('error', async (error) => { await write(JSON.stringify({ event: 'step_failed', step: name, message: error.message })); resolve(1); });
    child.on('close', (code) => resolve(code ?? 1));
  });
}

await write(JSON.stringify({ event: 'daily_started', at: new Date().toISOString() }));
let exitCode = 0;
for (const [name, command, args, fatal] of [
  ['database', 'docker', ['compose', 'up', '-d', '--wait'], true],
  ['backup', process.execPath, ['scripts/backup-db.mjs'], true],
  ['collect', process.execPath, ['apps/ingest/dist/main.js', '--all'], false],
  ['sponsors', process.execPath, ['apps/ingest/dist/refresh-sponsors.js'], false],
]) {
  const code = await step(name, command, args);
  if (code !== 0) {
    exitCode = fatal ? 1 : code === 2 ? 2 : 1;
    await write(JSON.stringify({ event: 'step_exit', step: name, code }));
    if (fatal) break;
  }
}
await write(JSON.stringify({ event: 'daily_finished', at: new Date().toISOString(), exitCode }));
process.exitCode = exitCode;
