import { careerSiteHost, SourceError, TeamtailorAdapter } from '@career-radar/core';
import { CareerSiteRepository, createPool, loadEnvironment } from '@career-radar/database';

// D040 step 3: adds one company's Teamtailor career site by hand. Its jobs are collected by the next "digest" run.
loadEnvironment();
const args = process.argv.slice(2);
const host = args.length === 1 ? careerSiteHost(args[0]!) : null;
if (!host) {
  console.error(JSON.stringify({ event: 'site_error', code: 'INVALID_ADDRESS', usage: 'site:add -- <career site address>' }));
  process.exit(2);
}
const pool = createPool();
try {
  const { name, jobs, software } = await new TeamtailorAdapter({ host, organizationNumber: null, adUrl: null }).open();
  const created = await new CareerSiteRepository(pool).save([{ host, employer: name, organizationNumber: null, adUrl: null }], 'OWNER', new Date());
  console.log(JSON.stringify({ event: created ? 'site_added' : 'site_known', host, company: name, jobs, softwareJobs: software.length }));
} catch (error) {
  console.error(JSON.stringify({ event: 'site_error', host, code: error instanceof SourceError ? error.code : 'ADD_FAILED', ...(error instanceof SourceError ? { message: error.message } : {}) }));
  process.exitCode = 1;
} finally {
  await pool.end();
}
