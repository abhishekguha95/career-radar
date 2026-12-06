-- Up Migration
-- Owner decisions on Europe matches (D037). Append-only: the latest row per posting is the current decision,
-- and a NULL decision records an undo. Each row names the revision that was on screen.
CREATE TABLE posting_reviews (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  posting_id uuid NOT NULL REFERENCES job_postings,
  snapshot_id uuid NOT NULL REFERENCES job_snapshots,
  decision text CHECK (decision IN ('SAVE','VERIFY','DISMISS')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX posting_reviews_latest ON posting_reviews (posting_id, id DESC);

-- Down Migration
DROP TABLE posting_reviews;
