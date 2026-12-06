-- Up Migration
-- Facts shown on every trial card alike (D036). NULL for trials prepared before cards carried facts.
ALTER TABLE shortlist_trial_items ADD COLUMN facts jsonb CHECK (facts IS NULL OR jsonb_typeof(facts) = 'object');

-- Down Migration
ALTER TABLE shortlist_trial_items DROP COLUMN facts;
