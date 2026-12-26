import type { NormalizedRecord } from '@career-radar/contracts';
import type { Pool } from 'pg';

export interface NewCareerSite { host: string; employer: string; organizationNumber: string | null; adUrl: string | null }
export interface DueCareerSite extends NewCareerSite { foundBy: 'JOB_AD' | 'OWNER'; tracked: boolean }
export interface CareerSiteCheck { host: string; result: string; jobs: number | null; softwareJobs: number | null; at: Date }

// Results that mean the site said no, as opposed to being broken or not a career site.
export const refusedResults = ['ROBOTS_DISALLOWED', 'ACCESS_RESTRICTED', 'RATE_LIMITED'];

// Passing problems. These sites are read again by the next run, even on the same day.
const passingResults = ['DNS_FAILED', 'NETWORK_ERROR', 'TIMEOUT', 'HTTP_ERROR', 'PERSISTENCE_FAILURE', 'SOURCE_FAILURE'];

export class CareerSiteRepository {
  constructor(private readonly pool: Pool) {}

  // Returns how many were not known before. The first ad that names a company's number is kept as its evidence.
  async save(sites: NewCareerSite[], foundBy: 'JOB_AD' | 'OWNER', at: Date): Promise<number> {
    const result = await this.pool.query<{ created: boolean }>(`
      INSERT INTO career_sites (host,employer,organization_number,ad_url,found_by,first_seen_at)
      SELECT host,employer,number,ad,$5,$6 FROM unnest($1::text[],$2::text[],$3::text[],$4::text[]) AS t(host,employer,number,ad)
      WHERE $5='OWNER' OR ad IS NOT NULL
      ON CONFLICT (host) DO UPDATE SET
        employer=CASE WHEN career_sites.organization_number IS NULL AND EXCLUDED.organization_number IS NOT NULL THEN EXCLUDED.employer ELSE career_sites.employer END,
        ad_url=CASE WHEN career_sites.organization_number IS NULL AND EXCLUDED.organization_number IS NOT NULL THEN EXCLUDED.ad_url ELSE career_sites.ad_url END,
        organization_number=COALESCE(career_sites.organization_number,EXCLUDED.organization_number),
        found_by=CASE WHEN EXCLUDED.found_by='OWNER' THEN 'OWNER' ELSE career_sites.found_by END
      RETURNING xmax=0 AS created`,
    [sites.map((site) => site.host), sites.map((site) => site.employer), sites.map((site) => site.organizationNumber), sites.map((site) => site.adUrl), foundBy, at]);
    return result.rows.filter((row) => row.created).length;
  }

  // Sites not checked since the given time, so an interrupted run continues where it stopped.
  async due(before: Date): Promise<DueCareerSite[]> {
    return (await this.pool.query<DueCareerSite>(`SELECT c.host,c.employer,c.organization_number AS "organizationNumber",c.ad_url AS "adUrl",c.found_by AS "foundBy",
      EXISTS (SELECT 1 FROM job_sources s WHERE s.provider='TEAMTAILOR' AND s.site=c.host AND s.mode='LIVE') AS tracked
      FROM career_sites c WHERE c.last_checked_at IS NULL OR c.last_checked_at<$1 OR c.last_result=ANY($2) ORDER BY c.host`, [before, passingResults])).rows;
  }

  async record({ host, result, jobs, softwareJobs, at }: CareerSiteCheck): Promise<void> {
    await this.pool.query('UPDATE career_sites SET last_checked_at=$2,last_result=$3,jobs=$4,software_jobs=$5 WHERE host=$1', [host, at, result, jobs, softwareJobs]);
  }

  // Current Swedish ads, for telling which career sites belong to consultancies and recruiters.
  async ads(): Promise<NormalizedRecord[]> {
    return (await this.pool.query<NormalizedRecord>(`SELECT s.normalized AS job,s.raw,s.provenance FROM job_postings p
      JOIN job_sources src ON src.id=p.source_id JOIN job_snapshots s ON s.id=p.current_snapshot_id WHERE src.provider='JOBTECH' AND src.mode='LIVE'`)).rows;
  }
}
