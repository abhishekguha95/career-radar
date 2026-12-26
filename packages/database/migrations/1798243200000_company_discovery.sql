-- Up Migration
-- D040. A discovery source lists many employers. It can never be an employer feed, so it stays out of matches.
ALTER TABLE job_sources DROP CONSTRAINT job_sources_provider_check;
ALTER TABLE job_sources ADD CONSTRAINT job_sources_provider_check CHECK (provider IN ('LEVER', 'GREENHOUSE', 'ASHBY', 'JOBTECH'));
ALTER TABLE job_sources DROP CONSTRAINT job_sources_purpose_check;
ALTER TABLE job_sources ADD CONSTRAINT job_sources_purpose_check CHECK (purpose IN ('EMPLOYER', 'DISCOVERY', 'PROVIDER_DEMO', 'SAMPLE'));
ALTER TABLE job_sources ADD CONSTRAINT job_sources_discovery_check CHECK ((provider = 'JOBTECH' AND mode = 'LIVE') = (purpose = 'DISCOVERY'));

CREATE TABLE companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  first_seen_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- One company may hold several identifiers. One identifier belongs to one company, which is what prevents duplicates.
CREATE TABLE company_identifiers (
  kind text NOT NULL CHECK (kind IN ('DOMAIN', 'ORG_NUMBER_SE')),
  value text NOT NULL,
  company_id uuid NOT NULL REFERENCES companies(id),
  evidence_url text NOT NULL,
  first_seen_at timestamptz NOT NULL,
  PRIMARY KEY (kind, value),
  -- A sole trader's number is a personal identity number (third digit 0 or 1) and must never be stored.
  CHECK (kind <> 'ORG_NUMBER_SE' OR value ~ '^[0-9]{2}[2-9][0-9]{7}$'),
  CHECK (kind <> 'DOMAIN' OR value = lower(value))
);
CREATE INDEX company_identifiers_company_idx ON company_identifiers (company_id);

CREATE TABLE company_postings (
  posting_id uuid PRIMARY KEY REFERENCES job_postings(id),
  company_id uuid NOT NULL REFERENCES companies(id),
  -- The posting version the link was read from; a newer version is linked again.
  snapshot_id uuid NOT NULL REFERENCES job_snapshots(id),
  conflict text CHECK (conflict IN ('DOMAIN_UNCONFIRMED', 'DOMAIN_OF_ANOTHER_COMPANY')),
  linked_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX company_postings_company_idx ON company_postings (company_id);

-- Down Migration
-- This fails rather than deleting discovery sources when data exists.
DROP TABLE company_postings;
DROP TABLE company_identifiers;
DROP TABLE companies;
ALTER TABLE job_sources DROP CONSTRAINT job_sources_discovery_check;
ALTER TABLE job_sources DROP CONSTRAINT job_sources_purpose_check;
ALTER TABLE job_sources ADD CONSTRAINT job_sources_purpose_check CHECK (purpose IN ('EMPLOYER', 'PROVIDER_DEMO', 'SAMPLE'));
ALTER TABLE job_sources DROP CONSTRAINT job_sources_provider_check;
ALTER TABLE job_sources ADD CONSTRAINT job_sources_provider_check CHECK (provider IN ('LEVER', 'GREENHOUSE', 'ASHBY'));
