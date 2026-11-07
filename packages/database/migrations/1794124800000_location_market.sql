-- Up Migration
-- Location market per snapshot. Multi-valued (a posting may list several countries), so it is not an
-- eligibility_assessments row, which holds one result per context. An empty array means unknown.
CREATE TABLE location_market_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_id uuid NOT NULL REFERENCES job_snapshots(id),
  markets text[] NOT NULL CHECK (markets <@ ARRAY['INDIA', 'EUROPE', 'OTHER']::text[] AND array_position(markets, NULL) IS NULL),
  countries text[] NOT NULL CHECK (array_to_string(countries, ',', '?') ~ '^([A-Z]{2}(,[A-Z]{2})*)?$'),
  reason_codes jsonb NOT NULL,
  evidence jsonb NOT NULL,
  classifier_version text NOT NULL,
  disclaimer text NOT NULL,
  checked_at timestamptz NOT NULL,
  UNIQUE (snapshot_id, classifier_version)
);
CREATE INDEX location_market_assessments_snapshot_idx ON location_market_assessments (snapshot_id, checked_at DESC);

-- Down Migration
DROP TABLE location_market_assessments;
