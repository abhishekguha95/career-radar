-- Up Migration
CREATE TABLE shortlist_trials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  profile_version text NOT NULL,
  matcher_version text NOT NULL,
  detector_versions jsonb NOT NULL,
  pool_size integer NOT NULL CHECK (pool_size > 0),
  last_collected_at timestamptz NOT NULL
);
CREATE TABLE shortlist_trial_items (
  trial_id uuid NOT NULL REFERENCES shortlist_trials,
  snapshot_id uuid NOT NULL REFERENCES job_snapshots,
  position integer NOT NULL CHECK (position BETWEEN 1 AND 20),
  baseline_rank integer CHECK (baseline_rank BETWEEN 1 AND 10),
  shortlist_rank integer CHECK (shortlist_rank BETWEEN 1 AND 10),
  reasons text[] NOT NULL,
  decision text CHECK (decision IN ('SAVE','VERIFY','DISMISS')),
  review_seconds integer CHECK (review_seconds BETWEEN 0 AND 86400),
  PRIMARY KEY (trial_id, snapshot_id),
  UNIQUE (trial_id, position),
  UNIQUE (trial_id, baseline_rank),
  UNIQUE (trial_id, shortlist_rank),
  CHECK (baseline_rank IS NOT NULL OR shortlist_rank IS NOT NULL),
  CHECK ((decision IS NULL) = (review_seconds IS NULL))
);

-- Down Migration
DROP TABLE shortlist_trial_items;
DROP TABLE shortlist_trials;
