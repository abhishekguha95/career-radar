-- Up Migration
-- D040 step 3: company career sites on Teamtailor. A site becomes a job source only once it lists a software job.
ALTER TABLE job_sources DROP CONSTRAINT job_sources_provider_check;
ALTER TABLE job_sources ADD CONSTRAINT job_sources_provider_check CHECK (provider IN ('LEVER', 'GREENHOUSE', 'ASHBY', 'JOBTECH', 'HACKERNEWS', 'TEAMTAILOR'));
ALTER TABLE job_sources DROP CONSTRAINT job_sources_discovery_check;
ALTER TABLE job_sources ADD CONSTRAINT job_sources_discovery_check
  CHECK ((provider IN ('JOBTECH', 'HACKERNEWS', 'TEAMTAILOR') AND mode = 'LIVE') = (purpose = 'DISCOVERY'));

CREATE TABLE career_sites (
  host text PRIMARY KEY CHECK (host = lower(host)),
  -- The employer named in the ad that led here, or the site's own name when the owner added it.
  employer text NOT NULL,
  organization_number text CHECK (organization_number ~ '^[0-9]{2}[2-9][0-9]{7}$'),
  ad_url text,
  found_by text NOT NULL CHECK (found_by IN ('JOB_AD', 'OWNER')),
  first_seen_at timestamptz NOT NULL,
  last_checked_at timestamptz,
  -- READ, or the reason it could not be read, such as ROBOTS_DISALLOWED.
  last_result text,
  jobs integer,
  software_jobs integer,
  CHECK ((last_checked_at IS NULL) = (last_result IS NULL)),
  CHECK (found_by = 'OWNER' OR ad_url IS NOT NULL)
);

-- Down Migration
-- This fails rather than deleting Teamtailor sources when data exists.
DROP TABLE career_sites;
ALTER TABLE job_sources DROP CONSTRAINT job_sources_discovery_check;
ALTER TABLE job_sources DROP CONSTRAINT job_sources_provider_check;
ALTER TABLE job_sources ADD CONSTRAINT job_sources_provider_check CHECK (provider IN ('LEVER', 'GREENHOUSE', 'ASHBY', 'JOBTECH', 'HACKERNEWS'));
ALTER TABLE job_sources ADD CONSTRAINT job_sources_discovery_check
  CHECK ((provider IN ('JOBTECH', 'HACKERNEWS') AND mode = 'LIVE') = (purpose = 'DISCOVERY'));
