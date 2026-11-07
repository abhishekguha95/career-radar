-- Up Migration
-- Purpose separates real employer feeds from demonstrations. It is not inferred from LIVE/FIXTURE alone:
-- a LIVE provider demo is still a demonstration.
ALTER TABLE job_sources ADD COLUMN purpose text;
UPDATE job_sources SET purpose = CASE
  WHEN mode = 'FIXTURE' THEN 'SAMPLE'
  WHEN provider = 'LEVER' AND site = 'leverdemo' THEN 'PROVIDER_DEMO'
  ELSE 'EMPLOYER' END;
ALTER TABLE job_sources ALTER COLUMN purpose SET NOT NULL;
ALTER TABLE job_sources ADD CONSTRAINT job_sources_purpose_check CHECK (purpose IN ('EMPLOYER', 'PROVIDER_DEMO', 'SAMPLE'));
ALTER TABLE job_sources ADD CONSTRAINT job_sources_purpose_mode_check CHECK ((mode = 'FIXTURE') = (purpose = 'SAMPLE'));

-- Down Migration
ALTER TABLE job_sources DROP CONSTRAINT job_sources_purpose_mode_check;
ALTER TABLE job_sources DROP CONSTRAINT job_sources_purpose_check;
ALTER TABLE job_sources DROP COLUMN purpose;
