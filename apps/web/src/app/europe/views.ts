import type { EuropeMatch } from '@career-radar/contracts';
import type { VisaKind } from '../../lib/visa.js';

export const views = { review: 'To review', saved: 'Saved', verify: 'Verify later', dismissed: 'Dismissed' } as const;
export type View = keyof typeof views;
export const isView = (value: unknown): value is View => typeof value === 'string' && Object.hasOwn(views, value);

const byDecision = { SAVE: 'saved', VERIFY: 'verify', DISMISS: 'dismissed' } as const;
export const viewOf = (match: EuropeMatch): View => match.review ? byDecision[match.review.decision] : 'review';

// Enough of every match to order the jobs and count each list without sending all descriptions to the browser.
export interface MatchIndex { id: string; employer: string; view: View; countries: string[]; answer: VisaKind }
