import { z } from 'zod';
import { employerLicenceSchema, visaOutlookSchema } from './sponsor-register.js';
import { postingFactsSchema, reviewDecision } from './trial.js';
import { safeWebUrl } from './web-url.js';

// The review lists: Jobs abroad (D037) and India jobs (D043). Every eligible role newest first, with the same facts as trial cards.
// A review is the latest decision on the posting; CLEAR undoes one. Trial judgements show until a view decision replaces them.
export const matchReviewAction = z.enum(['SAVE', 'VERIFY', 'DISMISS', 'CLEAR']);
export const matchReviewSchema = z.object({
  decision: reviewDecision, decidedAt: z.iso.datetime(), origin: z.enum(['VIEW', 'TRIAL']),
});
const matchSchema = z.object({
  postingId: z.uuid(), snapshotId: z.uuid(), title: z.string(), employer: z.string(), location: z.string().nullable(),
  canonicalUrl: safeWebUrl.nullable(), description: z.string().nullable(), facts: postingFactsSchema, review: matchReviewSchema.nullable(),
});
export const europeMatchSchema = matchSchema.extend({
  // D038: for roles with a UK location only; null elsewhere.
  employerLicence: employerLicenceSchema.nullable(),
  visaOutlook: visaOutlookSchema,
});
export const indiaMatchSchema = matchSchema.extend({
  // A job is listed because it is in India, or because the posting says people in India can do it remotely.
  // The posting's own words for the second reason; empty when it says nothing.
  inIndia: z.boolean(), openToIndia: z.array(z.string().max(400)).max(5),
});
const responseSchema = z.object({
  profile: z.enum(['READY', 'MISSING', 'UNREVIEWED', 'INVALID']), collectedAt: z.iso.datetime().nullable(),
});
export const europeMatchesResponseSchema = responseSchema.extend({
  destinationSize: z.number().int(), duplicateCopies: z.number().int(),
  matches: z.array(europeMatchSchema).max(1000),
});
export const indiaMatchesResponseSchema = responseSchema.extend({ matches: z.array(indiaMatchSchema).max(1000) });
export const matchTrack = z.enum(['europe', 'india']);
export type MatchTrack = z.infer<typeof matchTrack>;
export type MatchProfileState = z.infer<typeof responseSchema>['profile'];
export type IndiaMatch = z.infer<typeof indiaMatchSchema>;
export type IndiaMatchesResponse = z.infer<typeof indiaMatchesResponseSchema>;
export type EuropeMatch = z.infer<typeof europeMatchSchema>;
export type EuropeMatchesResponse = z.infer<typeof europeMatchesResponseSchema>;
export type MatchReviewAction = z.infer<typeof matchReviewAction>;
