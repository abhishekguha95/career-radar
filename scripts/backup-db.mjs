// Local PostgreSQL backup (custom format) into the Git-ignored .local/backups folder.
//   node scripts/backup-db.mjs            write a backup and keep the newest 14
//   node scripts/backup-db.mjs --verify   also restore it into a scratch database and count postings
// Restore (replaces current data; stop the backend first):
//   docker compose exec -T postgres pg_restore -U career_radar -d career_radar --clean --if-exists < .local/backups/<file>.dump
import { spawn } from 'node:child_process';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readdir, rm, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const dir = join(root, '.local', 'backups');
const user = process.env.POSTGRES_USER ?? 'career_radar';
const database = process.env.POSTGRES_DB ?? 'career_radar';
const keep = 14;
const verify = process.argv.includes('--verify');
if (process.argv.slice(2).some((arg) => arg !== '--verify')) throw new Error('Usage: node scripts/backup-db.mjs [--verify]');

function compose(args, { stdout, stdin } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn('docker', ['compose', 'exec', '-T', 'postgres', ...args], { cwd: root, stdio: [stdin ? 'pipe' : 'ignore', stdout ? 'pipe' : 'inherit', 'inherit'] });
    let output = '';
    if (stdout === 'capture') child.stdout.on('data', (chunk) => { output += chunk; });
    else if (stdout) child.stdout.pipe(stdout);
    if (stdin) createReadStream(stdin).pipe(child.stdin);
    child.on('error', reject);
    child.on('close', (code) => code === 0 ? resolve(output) : reject(new Error(`${args[0]} exited with ${code}`)));
  });
}

await mkdir(dir, { recursive: true });
const file = join(dir, `${database}-${new Date().toISOString().replace(/[:.]/g, '-')}.dump`);
await compose(['pg_dump', '-U', user, '-d', database, '-Fc'], { stdout: createWriteStream(file) });
const { size } = await stat(file);
if (size === 0) throw new Error('Backup is empty');
const result = { event: 'backup_complete', file, bytes: size };

if (verify) {
  const scratch = `${database}_restore_check`;
  await compose(['dropdb', '-U', user, '--if-exists', scratch]);
  await compose(['createdb', '-U', user, scratch]);
  try {
    await compose(['pg_restore', '-U', user, '-d', scratch, '--no-owner'], { stdin: file });
    const count = await compose(['psql', '-U', user, '-d', scratch, '-At', '-c', 'SELECT count(*) FROM job_postings'], { stdout: 'capture' });
    result.verifiedPostings = Number(count.trim());
  } finally { await compose(['dropdb', '-U', user, '--if-exists', scratch]); }
}

const backups = (await readdir(dir)).filter((name) => name.startsWith(`${database}-`) && name.endsWith('.dump')).sort();
for (const old of backups.slice(0, Math.max(0, backups.length - keep))) await rm(join(dir, old));
console.log(JSON.stringify(result));
