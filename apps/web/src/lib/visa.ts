import type { EuropeMatch } from '@career-radar/contracts';

// D039 in plain words. 'yes' = support is stated, or a confirmed employer licence exists. 'check' = something specific is in doubt.
// 'silent' = nothing is known either way.
export const visaFilters = { yes: 'Visa looks possible', check: 'Visa needs checking', silent: 'Visa not mentioned' } as const;
export type VisaKind = keyof typeof visaFilters;
export interface VisaAnswer { answer: VisaKind; tag: string; sentence: string }

export function visaAnswer({ visaOutlook, facts }: Pick<EuropeMatch, 'visaOutlook' | 'facts'>): VisaAnswer {
  switch (visaOutlook.kind) {
    case 'SPONSORS': return facts.sponsorship.result === 'OFFERED'
      ? { answer: 'yes', tag: 'Offers visa support', sentence: 'The posting offers visa sponsorship.' }
      : { answer: 'yes', tag: 'Suggests visa support', sentence: 'The posting suggests visa support. Check that it covers you.' };
    // A licence belongs to the employer; it never claims that the role sponsors (D038).
    case 'LICENSED': return visaOutlook.proposedMapping
      ? { answer: 'check', tag: 'Licence unconfirmed', sentence: 'This may be a licensed UK sponsor, but the company match isn’t confirmed yet.' }
      : { answer: 'yes', tag: 'Licensed UK sponsor', sentence: 'The employer holds a UK sponsor licence. Ask if this job qualifies.' };
    case 'CONFLICT': return { answer: 'check', tag: 'Check visa support', sentence: 'The posting offers visa support, but the employer isn’t on the UK sponsor register.' };
    case 'NOT_LICENSED': return { answer: 'check', tag: 'No UK licence found', sentence: 'The employer isn’t on the UK sponsor register, and the posting doesn’t mention visas.' };
    case 'NO_SPONSORSHIP': return { answer: 'check', tag: 'Says no sponsorship', sentence: 'The posting refuses sponsorship or needs an existing right to work.' };
    case 'UNKNOWN': return { answer: 'silent', tag: '', sentence: 'The posting doesn’t mention visas. Ask before you apply.' };
  }
}
