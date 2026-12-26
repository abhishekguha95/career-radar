import { access, mkdir, rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { buildDigest, DIGEST_RULES_VERSION, readSearchProfile, renderDigest, SearchProfileError } from '@career-radar/core';
import { createDigest, createPool, latestDigest, loadEnvironment } from '@career-radar/database';
import type { StoredDigest } from '@career-radar/database';
import { collectDiscovery } from './collect-discovery.js';

// D040 step 2: collect the discovery sources, then write what is new to a private file. "--stored" skips collecting.
loadEnvironment();
const options = process.argv.slice(2);
if (options.some((option) => option !== '--stored')) {
  console.error(JSON.stringify({ event: 'digest_error', code: 'UNKNOWN_ARGUMENT', usage: 'digest [--stored]' }));
  process.exit(2);
}
const root = new URL('../../../', import.meta.url);
const folder = new URL('.local/digests/', root);
const fileOf = (digest: StoredDigest) => new URL(`discovery-${digest.createdAt.toISOString().slice(0, 10)}-${digest.id}.md`, folder);

// The database holds the text. The file is a copy, written whole or not at all, and never over an existing one.
async function writeCopy(digest: StoredDigest): Promise<string> {
  const file = fileOf(digest);
  try { await access(file); }
  catch {
    await mkdir(folder, { recursive: true });
    const temporary = new URL(`${file.href}.${process.pid}.tmp`);
    await writeFile(temporary, digest.content, 'utf8');
    await rename(temporary, file);
  }
  return fileURLToPath(file);
}

const controller = new AbortController();
const interrupt = () => controller.abort();
process.on('SIGINT', interrupt);
process.on('SIGTERM', interrupt);
const pool = createPool();
try {
  // Read first: without a valid profile there is no digest, so nothing should be collected for one.
  const { profile, profileVersion } = await readSearchProfile(process.env.CAREER_RADAR_PROFILE ?? fileURLToPath(new URL('.local/search-profile.json', root)));
  const previous = await latestDigest(pool);
  if (previous) await writeCopy(previous);
  const collection = options.includes('--stored') ? null : await collectDiscovery(pool, controller.signal);
  if (controller.signal.aborted) process.exitCode = 130;
  else {
    const now = new Date();
    let summary = { companies: 0, openings: 0 };
    const digest = await createDigest(pool, { profile: profileVersion, rules: DIGEST_RULES_VERSION }, now, (rows, tracked, sources) => {
      const result = buildDigest(rows, tracked, profile, now);
      const postingIds = result.companies.flatMap((company) => company.openings.map((opening) => opening.id));
      summary = { companies: result.companies.length, openings: postingIds.length };
      return { postingIds, content: renderDigest(result, sources, now, previous === null) };
    });
    console.log(JSON.stringify({ event: 'digest_complete', ...summary, file: digest ? await writeCopy(digest) : null,
      ...(digest ? {} : { message: 'Nothing new since the last digest' }), collection }));
    process.exitCode = collection?.exitCode ?? 0;
  }
} catch (error) {
  console.error(JSON.stringify({ event: 'digest_error', code: error instanceof SearchProfileError ? error.code : 'DIGEST_FAILED' }));
  process.exitCode = 1;
} finally {
  await pool.end();
  process.removeListener('SIGINT', interrupt);
  process.removeListener('SIGTERM', interrupt);
}
