import { z } from 'zod';

export const calibrationManifestSchema = z.array(z.object({ postingId: z.uuid() })).length(40);
export const reviewDecision = z.enum(['SAVE', 'VERIFY', 'DISMISS']);
// Facts drawn from the frozen posting by fixed rules and shown on every card alike, so they reveal no list membership.
export const postingFactsSchema = z.object({
  countries: z.array(z.string().max(2)).max(60), locations: z.array(z.string().max(300)).max(60),
  workplace: z.enum(['REMOTE', 'HYBRID', 'ON_SITE', 'UNKNOWN']),
  postedAt: z.string().max(40).nullable(), firstSeenAt: z.string().max(40).nullable(),
  sponsorship: z.object({ result: z.enum(['OFFERED', 'INDICATED', 'NOT_OFFERED', 'UNKNOWN']), evidence: z.array(z.string().max(400)).max(5) }),
  skills: z.array(z.string().max(100)).max(60), growth: z.array(z.string().max(100)).max(60),
  pay: z.array(z.string().max(400)).max(4), language: z.array(z.string().max(400)).max(3),
}).strict();
export const trialItemSchema = z.object({
  snapshotId: z.uuid(), title: z.string(), employer: z.string(), location: z.string().nullable(),
  description: z.string().nullable(), revision: z.number().int(), observedAt: z.iso.datetime(),
  decision: reviewDecision.nullable(), seconds: z.number().int().nullable(),
  baselineRank: z.number().int().nullable(), shortlistRank: z.number().int().nullable(), reasons: z.array(z.string()),
  facts: postingFactsSchema.nullable(),
});
export const trialResponseSchema = z.object({ trial: z.object({
  id: z.uuid(), createdAt: z.iso.datetime(), collectedAt: z.iso.datetime(), poolSize: z.number().int(),
  complete: z.boolean(), items: z.array(trialItemSchema).max(20),
}).nullable() });
export type TrialItem = z.infer<typeof trialItemSchema>;
export type TrialDecision = z.infer<typeof reviewDecision>;
export type PostingFacts = z.infer<typeof postingFactsSchema>;
