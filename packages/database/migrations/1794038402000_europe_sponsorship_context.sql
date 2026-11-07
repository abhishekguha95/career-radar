-- Up Migration
-- Each context keeps its own result vocabulary; a sponsorship statement is never an INDIA_REMOTE verdict.
ALTER TABLE eligibility_assessments DROP CONSTRAINT eligibility_assessments_context_check;
ALTER TABLE eligibility_assessments DROP CONSTRAINT eligibility_assessments_result_check;
ALTER TABLE eligibility_assessments ADD CONSTRAINT eligibility_assessments_context_result_check CHECK (
  (context = 'INDIA_REMOTE' AND result IN ('ELIGIBLE', 'INELIGIBLE', 'UNKNOWN'))
  OR (context = 'EUROPE_SPONSORSHIP' AND result IN ('OFFERED', 'INDICATED', 'NOT_OFFERED', 'UNKNOWN')));
CREATE INDEX eligibility_assessments_context_snapshot_idx ON eligibility_assessments (context, snapshot_id, checked_at DESC);

-- Down Migration
-- This fails rather than deleting sponsorship assessments when they exist.
DROP INDEX eligibility_assessments_context_snapshot_idx;
ALTER TABLE eligibility_assessments DROP CONSTRAINT eligibility_assessments_context_result_check;
ALTER TABLE eligibility_assessments ADD CONSTRAINT eligibility_assessments_context_check CHECK (context = 'INDIA_REMOTE');
ALTER TABLE eligibility_assessments ADD CONSTRAINT eligibility_assessments_result_check CHECK (result IN ('ELIGIBLE', 'INELIGIBLE', 'UNKNOWN'));
