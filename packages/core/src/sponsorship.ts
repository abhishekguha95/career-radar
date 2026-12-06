import type { EligibilityEvidence, NormalizedRecord, SponsorshipSignal } from '@career-radar/contracts';

import { activeDetectorVersions } from '@career-radar/contracts';

export const EUROPE_SPONSORSHIP_CLASSIFIER_VERSION = activeDetectorVersions.EUROPE_SPONSORSHIP;
const DISCLAIMER = 'Posting-level sponsorship statement only. It does not establish a legal visa route, employer licence or registration, salary threshold, or willingness to hire applicants from India; verify with official sources.';

// Complete statements observed in reviewed employer postings. Keyword matches are deliberately avoided:
// "sponsor" and "visa" commonly mean executive sponsors or the Visa card network.
const offeredRules = [
  /^we (?:can|will|do) sponsor (?:your |work )?visas?$/,
  /^we (?:offer|provide) visa sponsorship(?: for this (?:role|position))?$/,
  /^visa sponsorship (?:(?:and|&) relocation )?(?:is )?available(?: for this (?:role|position))?$/,
];
// A sponsorship promise limited to some destinations needs human review of the role's location.
const scopedRules = [/^we (?:can|will) sponsor (?:your )?visas? for .+$/];
const indicatedRules = [
  /^(?:a )?relocation package with visa support(?: for those who need it)?$/,
  /^(?:we (?:offer|provide) )?(?:relocation and )?visa support(?: for those who need it)?$/,
];
const noSponsorshipRules = [
  /^(?:visa sponsorship: )?we are (?:unable|not able) to (?:offer|provide) (?:work )?visa sponsorship for this (?:role|position)(?: in [^.]+)?$/,
  /^we are (?:unable|not able) to sponsor (?:a )?(?:work )?visas? for this (?:role|position)$/,
  /^(?:visa )?sponsorship is not (?:available|offered|provided)(?: for this (?:role|position))?$/,
];
const rightToWorkRules = [
  /^you (?:have|must have|will need) (?:the|a valid) right to work in [a-z][a-z ]+(?:,? and (?:you're|you are|are) already located in the country)?$/,
  /^availability and the right to work in [a-z][a-z ]+$/,
  /^subject to having the right to work in the country of employment$/,
  /^(?:please note that )?this role requires candidates to (?:possess|have) a valid right to work in [a-z][a-z ]+$/,
  /^(?:please note: )?(?:we can hire .+ but )?you will need to be physically based in the country of your choice with a valid right to work$/,
];
const relocationRules = [/^(?:we can|we'll|we will) help you relocate to (?:the )?[a-z][a-z /]+$/];

function normalize(passage: string): string {
  return passage.replace(/[’‘]/g, "'").replace(/^[^\p{L}]+/u, '').replace(/[.!]+$/, '').replace(/\s+/g, ' ').trim().toLowerCase();
}

export function assessEuropeSponsorship(record: NormalizedRecord): SponsorshipSignal {
  const text = record.job.description ?? '';
  const found = { offered: [] as EligibilityEvidence[], scoped: [] as EligibilityEvidence[], indicated: [] as EligibilityEvidence[],
    noSponsorship: [] as EligibilityEvidence[], rightToWork: [] as EligibilityEvidence[], relocation: [] as EligibilityEvidence[] };
  // Pipes separate header facts ("London | salary | Visa sponsorship available") as well as sentences.
  for (const match of text.matchAll(/[^.!?\n|]+[.!?]?/g)) {
    const passage = match[0].trim();
    if (!passage || passage.endsWith('?')) continue;
    const normalized = normalize(passage);
    if (!normalized) continue;
    const start = match.index + match[0].indexOf(passage);
    const evidence: EligibilityEvidence = { text: passage, field: 'description', start, end: start + passage.length, sourceUrl: record.job.canonicalUrl, observedAt: record.provenance.observedAt };
    const test = (rules: RegExp[]) => rules.some((rule) => rule.test(normalized));
    if (test(offeredRules)) found.offered.push(evidence);
    else if (test(scopedRules)) found.scoped.push(evidence);
    if (test(indicatedRules)) found.indicated.push(evidence);
    if (test(noSponsorshipRules)) found.noSponsorship.push(evidence);
    if (test(rightToWorkRules)) found.rightToWork.push(evidence);
    if (test(relocationRules)) found.relocation.push(evidence);
  }
  const positive = found.offered.length + found.indicated.length + found.scoped.length > 0;
  const negative = found.noSponsorship.length + found.rightToWork.length > 0;
  let result: SponsorshipSignal['result'] = 'UNKNOWN';
  let reasonCodes: string[];
  if (positive && negative) reasonCodes = ['CONFLICTING_SPONSORSHIP_EVIDENCE'];
  else if (negative) {
    result = 'NOT_OFFERED';
    reasonCodes = [...(found.noSponsorship.length ? ['EXPLICIT_NO_SPONSORSHIP'] : []), ...(found.rightToWork.length ? ['EXISTING_RIGHT_TO_WORK_REQUIRED'] : [])];
  } else if (found.scoped.length) reasonCodes = ['DESTINATION_SCOPED_SPONSORSHIP'];
  else if (found.offered.length) { result = 'OFFERED'; reasonCodes = ['EXPLICIT_SPONSORSHIP_OFFERED']; }
  else if (found.indicated.length) { result = 'INDICATED'; reasonCodes = ['VISA_SUPPORT_INDICATED']; }
  else if (found.relocation.length) reasonCodes = ['RELOCATION_WITHOUT_SPONSORSHIP_STATEMENT'];
  else reasonCodes = ['NO_EXPLICIT_SPONSORSHIP_EVIDENCE'];
  const evidence = [...found.offered, ...found.scoped, ...found.indicated, ...found.noSponsorship, ...found.rightToWork, ...found.relocation]
    .sort((a, b) => a.start - b.start).slice(0, 20);
  return { context: 'EUROPE_SPONSORSHIP', result, reasonCodes, evidence, classifierVersion: EUROPE_SPONSORSHIP_CLASSIFIER_VERSION, disclaimer: DISCLAIMER };
}
