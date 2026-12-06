import { expect, it } from 'vitest';
import { scoreDetectorRows } from '../../packages/core/src/evaluation.js';
import type { DetectorValues } from '../../packages/core/src/evaluation.js';

it('scores multi-market sets without order and distinguishes false exclusion from abstention', () => {
  const expected: DetectorValues = { market: ['INDIA','EUROPE'], indiaRemote: 'ELIGIBLE', sponsorship: 'UNKNOWN', workplace: 'REMOTE' };
  const result = scoreDetectorRows([{expected, predicted: { ...expected, market: ['EUROPE','INDIA'], sponsorship: 'NOT_OFFERED', indiaRemote: 'UNKNOWN' }}]);
  expect(result.market?.correct).toBe(1);
  expect(result.sponsorship?.falseExclusions).toBe(1);
  expect(result.indiaRemote?.unknownWhenKnown).toBe(1);
});
