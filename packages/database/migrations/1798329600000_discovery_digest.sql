-- Up Migration
-- D040 step 2: Hacker News hiring threads, job-board identifiers and the discovery digest.
ALTER TABLE job_sources DROP CONSTRAINT job_sources_provider_check;
ALTER TABLE job_sources ADD CONSTRAINT job_sources_provider_check CHECK (provider IN ('LEVER', 'GREENHOUSE', 'ASHBY', 'JOBTECH', 'HACKERNEWS'));
ALTER TABLE job_sources DROP CONSTRAINT job_sources_discovery_check;
ALTER TABLE job_sources ADD CONSTRAINT job_sources_discovery_check
  CHECK ((provider IN ('JOBTECH', 'HACKERNEWS') AND mode = 'LIVE') = (purpose = 'DISCOVERY'));

-- BOARD is "provider:name", such as "ashby:harbor-fictional".
ALTER TABLE company_identifiers DROP CONSTRAINT company_identifiers_kind_check;
ALTER TABLE company_identifiers ADD CONSTRAINT company_identifiers_kind_check CHECK (kind IN ('DOMAIN', 'ORG_NUMBER_SE', 'BOARD'));

CREATE TABLE discovery_digests (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at timestamptz NOT NULL,
  profile_version text NOT NULL,
  rules_version text NOT NULL,
  -- The digest as written, so a file lost to a crash can be written again unchanged.
  content text NOT NULL
);

-- The primary key is what reports each opening once.
CREATE TABLE discovery_digest_items (
  posting_id uuid PRIMARY KEY REFERENCES job_postings(id),
  digest_id integer NOT NULL REFERENCES discovery_digests(id)
);
CREATE INDEX discovery_digest_items_digest_idx ON discovery_digest_items (digest_id);

-- Down Migration
-- This fails rather than deleting Hacker News sources or board identifiers when data exists.
DROP TABLE discovery_digest_items;
DROP TABLE discovery_digests;
ALTER TABLE company_identifiers DROP CONSTRAINT company_identifiers_kind_check;
ALTER TABLE company_identifiers ADD CONSTRAINT company_identifiers_kind_check CHECK (kind IN ('DOMAIN', 'ORG_NUMBER_SE'));
ALTER TABLE job_sources DROP CONSTRAINT job_sources_discovery_check;
ALTER TABLE job_sources DROP CONSTRAINT job_sources_provider_check;
ALTER TABLE job_sources ADD CONSTRAINT job_sources_provider_check CHECK (provider IN ('LEVER', 'GREENHOUSE', 'ASHBY', 'JOBTECH'));
ALTER TABLE job_sources ADD CONSTRAINT job_sources_discovery_check CHECK ((provider = 'JOBTECH' AND mode = 'LIVE') = (purpose = 'DISCOVERY'));
