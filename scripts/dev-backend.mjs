// Development API runner: recompiles the API dependency chain on change and restarts the server.
// Run after an initial build (see the `backend` npm script). Not used by tests or production starts.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const tsc = fileURLToPath(new URL('../node_modules/typescript/lib/tsc.js', import.meta.url));
// The API's workspace dependency chain; keep in sync with apps/api/package.json.
const projects = ['packages/contracts', 'packages/core', 'packages/database', 'apps/api'];
const children = [];

function start(label, args) {
  const child = spawn(process.execPath, args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding('utf8');
    stream.on('data', (chunk) => {
      for (const line of chunk.split(/\r?\n/)) if (line.trim()) (stream === child.stderr ? process.stderr : process.stdout).write(`[${label}] ${line}\n`);
    });
  }
  child.on('exit', (code, signal) => {
    if (!stopping) { console.error(`[dev] ${label} exited (${signal ?? code}); stopping the backend watcher`); stop(1); }
  });
  children.push(child);
}

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) if (child.exitCode === null) child.kill();
  process.exitCode = code;
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

for (const project of projects) {
  start(`tsc ${project.split('/').pop()}`, [tsc, '-p', `${project}/tsconfig.json`, '--watch', '--preserveWatchOutput']);
}
// Node restarts the API whenever a loaded compiled module changes, including workspace package output.
start('api', ['--watch', 'apps/api/dist/main.js']);
console.log('[dev] Backend watching for changes in contracts, database and api. Press Ctrl+C to stop.');
