-- Up Migration
-- D038: GOV.UK register of licensed sponsors. One row per distinct published file; only rows for mapped employer
-- names are kept, with the names that were checked, so "not on the register" is distinguishable from "not checked".
CREATE TABLE sponsor_register_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  published_on date NOT NULL,
  source_url text NOT NULL,
  sha256 text NOT NULL UNIQUE CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  row_count integer NOT NULL CHECK (row_count > 0),
  checked_keys text[] NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE sponsor_register_entries (
  snapshot_id uuid NOT NULL REFERENCES sponsor_register_snapshots,
  organisation_key text NOT NULL,
  organisation_name text NOT NULL,
  town text,
  county text,
  type_rating text NOT NULL,
  route text NOT NULL
);
CREATE INDEX sponsor_register_entries_lookup ON sponsor_register_entries (organisation_key, snapshot_id);

-- Down Migration
DROP TABLE sponsor_register_entries;
DROP TABLE sponsor_register_snapshots;
