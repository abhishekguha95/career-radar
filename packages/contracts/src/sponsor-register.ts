import { z } from 'zod';

// D038: an employer-level UK signal from the GOV.UK register of licensed sponsors. Each tracked employer is mapped
// by hand to its exact register names; name matching alone confuses unrelated firms ("Checkout", "Tide").
export const sponsorMappingSchema = z.object({
  schemaVersion: z.literal(1),
  employers: z.array(z.object({
    employer: z.string().min(1).max(200),
    registerNames: z.array(z.string().trim().min(1).max(300)).max(10),
    status: z.enum(['PROPOSED', 'CONFIRMED']),
    note: z.string().max(500).optional(),
  }).strict()).max(500),
}).strict().refine(mapping => new Set(mapping.employers.map(entry => entry.employer)).size === mapping.employers.length,
  'Each employer appears once');

export const employerLicenceSchema = z.object({
  status: z.enum(['LISTED', 'NOT_LISTED', 'NOT_MAPPED', 'NOT_CHECKED', 'NO_REGISTER']),
  mapping: z.enum(['PROPOSED', 'CONFIRMED']).nullable(),
  registerDate: z.iso.date().nullable(),
  organisations: z.array(z.object({
    name: z.string().max(300), town: z.string().max(200).nullable(), ratings: z.array(z.string().max(200)).max(10), routes: z.array(z.string().max(200)).max(20),
  })).max(10),
  lastListedOn: z.iso.date().nullable(),
});
// D039: one sponsorship outlook per role, from the posting's own statement and the employer licence. The posting wins
// when it refuses; a licence alone never says this role sponsors. UNKNOWN stays unknown.
export const visaOutlookSchema = z.object({
  kind: z.enum(['NO_SPONSORSHIP', 'SPONSORS', 'CONFLICT', 'LICENSED', 'NOT_LICENSED', 'UNKNOWN']),
  // The licence half rests on a register name the owner has not confirmed yet.
  proposedMapping: z.boolean(),
});
export type VisaOutlook = z.infer<typeof visaOutlookSchema>;
export type SponsorMapping = z.infer<typeof sponsorMappingSchema>;
export type EmployerLicence = z.infer<typeof employerLicenceSchema>;
