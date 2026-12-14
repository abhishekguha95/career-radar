import { z } from 'zod';
import { employerLicenceSchema, visaOutlookSchema } from './sponsor-register.js';
import { postingFactsSchema, reviewDecision } from './trial.js';
import { safeWebUrl } from './web-url.js';

// D037: the Europe matches view. Every eligible role newest first, with the same facts as trial cards.
// A review is the latest decision on the posting; CLEAR undoes one. Trial judgements show until a view decision replaces them.
export const matchReviewAction = z.enum(['SAVE', 'VERIFY', 'DISMISS', 'CLEAR']);
export const matchReviewSchema = z.object({
  decision: reviewDecision, decidedAt: z.iso.datetime(), origin: z.enum(['VIEW', 'TRIAL']),
});
export const europeMatchSchema = z.object({
  postingId: z.uuid(), snapshotId: z.uuid(), title: z.string(), employer: z.string(), location: z.string().nullable(),
  canonicalUrl: safeWebUrl.nullable(), description: z.string().nullable(), facts: postingFactsSchema, review: matchReviewSchema.nullable(),
  // D038: for roles with a UK location only; null elsewhere.
  employerLicence: employerLicenceSchema.nullable(),
  visaOutlook: visaOutlookSchema,
});
export const europeMatchesResponseSchema = z.object({
  profile: z.enum(['READY', 'MISSING', 'UNREVIEWED', 'INVALID']),
  collectedAt: z.iso.datetime().nullable(), destinationSize: z.number().int(), duplicateCopies: z.number().int(),
  matches: z.array(europeMatchSchema).max(1000),
});
export type EuropeMatch = z.infer<typeof europeMatchSchema>;
export type EuropeMatchesResponse = z.infer<typeof europeMatchesResponseSchema>;
export type MatchReviewAction = z.infer<typeof matchReviewAction>;
