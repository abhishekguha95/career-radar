import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { sourceConfigSchema } from '@career-radar/contracts';
import { assessAll, AshbyAdapter, FixtureAdapter, GreenhouseAdapter, ingest, LeverAdapter, readFixture } from '@career-radar/core';
import { createPool, JobRepository, loadEnvironment } from '@career-radar/database';
import { collectAll } from './collect-all.js';

const help = `Career Radar ingestion (GET-only; no application submission)
  pnpm ingest --fixture fixtures/lever/baseline.json
  pnpm ingest --site <lever-site> --employer "Employer name" [--region global|eu]
  pnpm ingest --provider greenhouse --site <board-token> --employer "Employer name"
  pnpm ingest --provider ashby --site <job-board-name> --employer "Employer name"
  Provider defaults to lever; greenhouse and ashby use only region global.
  Live sources default to --purpose employer; mark provider demos with --purpose provider-demo.
  pnpm ingest --reassess   (offline: adds new signal contexts/versions to stored current postings)
  pnpm ingest --all        (collects every live employer source, then reassesses; one JSON summary line)
  Optional bounds: --max-pages 1..100; --page-size 1..100 (Lever live only)
  Exit codes: 0 succeeded; 2 partial; 1 failed/input error; 130 interrupted.`;

loadEnvironment();
const controller = new AbortController();
const interrupt = () => controller.abort();
process.on('SIGINT', interrupt);
process.on('SIGTERM', interrupt);
let pool: ReturnType<typeof createPool> | undefined;
try {
  const { values } = parseArgs({ options: {
    fixture: { type: 'string' }, site: { type: 'string' }, employer: { type: 'string' }, provider: { type: 'string' },
    region: { type: 'string' }, purpose: { type: 'string' }, reassess: { type: 'boolean' }, all: { type: 'boolean' }, 'max-pages': { type: 'string' }, 'page-size': { type: 'string' }, help: { type: 'boolean' },
  }, strict: true, allowPositionals: false });
  if (values.help) console.log(help);
  else if (values.all) {
    if (Object.keys(values).length !== 1) throw new Error('INVALID_INPUT');
    pool = createPool();
    const store = new JobRepository(pool);
    const adapterFor = (source: { provider: string }) => source.provider === 'GREENHOUSE' ? new GreenhouseAdapter({ signal: controller.signal })
      : source.provider === 'ASHBY' ? new AshbyAdapter({ signal: controller.signal }) : new LeverAdapter({ signal: controller.signal });
    const sources = await collectAll(store, adapterFor, controller.signal);
    const reassessment = controller.signal.aborted ? null : await store.reassessCurrent(assessAll);
    const warnings = sources.flatMap((outcome) => outcome.warnings.map((warning) => `${outcome.employer}: ${warning}`));
    console.log(JSON.stringify({ event: 'collection_complete', finishedAt: new Date().toISOString(), sources, reassessment, warnings }));
    process.exitCode = controller.signal.aborted ? 130 : warnings.length ? 2 : 0;
  } else if (values.reassess) {
    if (Object.keys(values).length !== 1) throw new Error('INVALID_INPUT');
    pool = createPool();
    const result = await new JobRepository(pool).reassessCurrent(assessAll);
    console.log(JSON.stringify({ event: 'reassessment_complete', ...result }));
  } else {
    const maxPages = Number(values['max-pages'] ?? 100);
    const pageSize = Number(values['page-size'] ?? 100);
    if (![maxPages, pageSize].every((value) => Number.isInteger(value) && value >= 1 && value <= 100)) throw new Error('INVALID_INPUT');
    if (values.fixture && (values.site || values.employer || values.region || values.provider || values.purpose || values['page-size'])) throw new Error('INVALID_INPUT');
    const purposes = { employer: 'EMPLOYER', 'provider-demo': 'PROVIDER_DEMO' } as const;
    if (values.purpose !== undefined && !Object.hasOwn(purposes, values.purpose)) throw new Error('INVALID_INPUT');
    const purpose = values.purpose === undefined ? undefined : purposes[values.purpose as keyof typeof purposes];
    const provider = values.provider ?? 'lever';
    if (!['lever', 'greenhouse', 'ashby'].includes(provider) || (provider !== 'lever' && values['page-size'])) throw new Error('INVALID_INPUT');
    const root = fileURLToPath(new URL('../../../', import.meta.url));
    const fixture = values.fixture ? await readFixture(resolve(root, values.fixture)) : null;
    const source = sourceConfigSchema.parse(fixture?.source ?? { provider: provider.toUpperCase(), region: values.region ?? 'global', site: values.site, employer: values.employer });
    const adapter = fixture ? new FixtureAdapter(fixture)
      : source.provider === 'GREENHOUSE' ? new GreenhouseAdapter({ signal: controller.signal })
      : source.provider === 'ASHBY' ? new AshbyAdapter({ signal: controller.signal })
      : new LeverAdapter({ pageSize, signal: controller.signal });
    pool = createPool();
    const result = await ingest({ source, mode: fixture ? 'FIXTURE' : 'LIVE', adapter, store: new JobRepository(pool), maxPages, ...(purpose ? { purpose } : {}), signal: controller.signal });
    console.log(JSON.stringify({ event: 'ingestion_complete', ...result }));
    process.exitCode = result.status === 'SUCCEEDED' ? 0 : result.status === 'PARTIAL' ? 2 : result.status === 'ABORTED' ? 130 : 1;
  }
} catch (error) {
  const known = error instanceof Error && 'code' in error && (error.code === 'SOURCE_BUSY' || error.code === 'SOURCE_PURPOSE_MISMATCH') ? error.code : null;
  const code = known ?? 'INGESTION_FAILED';
  const messages: Record<string, string> = {
    SOURCE_BUSY: 'Source already has an active run',
    SOURCE_PURPOSE_MISMATCH: 'Source already exists with a different purpose; it was not reclassified',
    INGESTION_FAILED: 'Check arguments, fixture path, environment and database readiness; run --help',
  };
  console.error(JSON.stringify({ level: 'error', code, message: messages[code] }));
  process.exitCode = 1;
} finally {
  await pool?.end();
  process.removeListener('SIGINT', interrupt);
  process.removeListener('SIGTERM', interrupt);
}
