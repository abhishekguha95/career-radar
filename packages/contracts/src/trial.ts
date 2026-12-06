import { z } from 'zod';

export const calibrationManifestSchema = z.array(z.object({ postingId: z.uuid() })).length(40);
export const reviewDecision = z.enum(['SAVE', 'VERIFY', 'DISMISS']);
export const trialItemSchema = z.object({
  snapshotId: z.uuid(), title: z.string(), employer: z.string(), location: z.string().nullable(),
  description: z.string().nullable(), revision: z.number().int(), observedAt: z.iso.datetime(),
  decision: reviewDecision.nullable(), seconds: z.number().int().nullable(),
  baselineRank: z.number().int().nullable(), shortlistRank: z.number().int().nullable(), reasons: z.array(z.string()),
});
export const trialResponseSchema = z.object({ trial: z.object({
  id: z.uuid(), createdAt: z.iso.datetime(), collectedAt: z.iso.datetime(), poolSize: z.number().int(),
  complete: z.boolean(), items: z.array(trialItemSchema).max(20),
}).nullable() });
export type TrialItem = z.infer<typeof trialItemSchema>;
export type TrialDecision = z.infer<typeof reviewDecision>;
