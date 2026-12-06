import { z } from 'zod';
import { marketSchema, workplaceSchema } from '@career-radar/contracts';

const markets = z.array(z.union([marketSchema,z.literal('UNKNOWN')])).min(1).max(3)
  .refine(values => new Set(values).size === values.length && (values.length === 1 || !values.includes('UNKNOWN')));
const india = z.enum(['ELIGIBLE','INELIGIBLE','UNKNOWN']);
const sponsorship = z.enum(['OFFERED','INDICATED','NOT_OFFERED','UNKNOWN']);
export const detectorValuesSchema = z.object({ market: markets, indiaRemote: india, sponsorship, workplace: workplaceSchema }).strict();
export type DetectorValues = z.infer<typeof detectorValuesSchema>;
export const confirmedLabels = z.array(z.object({
  postingId: z.uuid(), snapshotId: z.uuid(), confirmed: z.literal(true), expected: detectorValuesSchema,
}).strict()).length(40);
export const frozenSeed = z.object({
  postingId: z.uuid(), snapshotId: z.uuid(), revision: z.number().int().positive(),
  title: z.string(), location: z.string().nullable(), allLocations: z.array(z.string()),
  description: z.string().nullable(), descriptionTruncated: z.literal(false),
  detectors: z.object({
    market: z.object({ value: markets, version: z.string() }),
    indiaRemote: z.object({ value: india, version: z.string() }),
    sponsorship: z.object({ value: sponsorship, version: z.string() }),
    workplace: z.object({ value: workplaceSchema }),
  }),
});

export function scoreDetectorRows(rows: { expected: DetectorValues; predicted: DetectorValues }[]) {
  const fields = ['market', 'sponsorship', 'indiaRemote', 'workplace'] as const;
  return Object.fromEntries(fields.map(field => {
    const stats = { total: rows.length, correct: 0, unknownWhenKnown: 0, confidentlyWrong: 0, falseExclusions: 0 };
    const key = (value: string | string[]) => Array.isArray(value) ? [...value].sort().join('+') : value;
    for (const row of rows) {
      const actual = key(row.predicted[field]), expected = key(row.expected[field]);
      if (actual === expected) stats.correct++;
      else if (actual === 'UNKNOWN') stats.unknownWhenKnown++;
      else {
        stats.confidentlyWrong++;
        if (actual === 'NOT_OFFERED' || actual === 'INELIGIBLE') stats.falseExclusions++;
      }
    }
    return [field, stats];
  }));
}
