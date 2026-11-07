import { z } from 'zod';

const text = z.string().trim().min(1).max(500);
const texts = z.array(text).max(100);
const country = z.string().regex(/^[A-Z]{2}$/);
// Includes non-EU relocation destinations (GB, NO, CH); each needs its own immigration permission.
const relocationCountry = z.enum(['GB', 'IE', 'DE', 'NL', 'SE', 'DK', 'NO', 'FI', 'FR', 'PL', 'CZ', 'ES', 'PT', 'EE', 'BE', 'AT', 'CH']);
const indiaLocationScope = z.enum(['GLOBAL_REMOTE_FROM_INDIA', 'INDIA_REMOTE', 'PREFERRED_CITY_HYBRID_OR_ON_SITE', 'EXCEPTIONAL_OTHER_INDIA']);
const annualAmount = z.number().int().nonnegative().max(100_000_000);

const relocationCompensationGuide = z.object({
  countryCode: relocationCountry, currency: z.string().regex(/^[A-Z]{3}$/),
  // Below this, flag possible underpayment; it is never an automatic rejection.
  softMinimumAnnualGross: annualAmount.nullable(),
  marketAspiration: z.object({ minimum: annualAmount, maximum: annualAmount.nullable() }).strict().nullable(),
}).strict();

// This describes user preferences and user-stated evidence, not job assessments.
export const searchProfileSchema = z.object({
  schemaVersion: z.literal(2),
  profileId: z.string().regex(/^[a-z][a-z0-9-]{0,79}$/),
  capturedOn: z.iso.date(),
  review: z.object({ status: z.enum(['DRAFT', 'REVIEWED']), reviewedAt: z.iso.datetime({ offset: true }).nullable() }).strict(),
  candidate: z.object({
    evidenceLevel: z.literal('USER_STATED'),
    currentLocation: z.object({ city: text, countryCode: country }).strict(),
    approximateYearsExperience: z.number().min(0).max(80).nullable(),
    productionOwnership: z.object({
      applicationCount: z.number().int().nonnegative().max(1000).nullable(), environments: texts, capabilities: texts,
    }).strict(),
    skills: z.object({ strongProduction: texts.nonempty(), developing: texts, learningOrPortfolio: texts }).strict(),
    // ISO 639-1 codes; an empty list means unknown, not "no languages".
    languages: z.array(z.object({
      language: z.string().regex(/^[a-z]{2}$/), proficiency: z.enum(['NATIVE', 'PROFESSIONAL', 'CONVERSATIONAL', 'BASIC']),
    }).strict()).max(20),
    unknowns: z.object({
      citizenship: country.nullable(),
      workAuthorizations: z.array(z.object({ countryCode: country, status: z.enum(['UNKNOWN', 'HELD', 'NOT_HELD']) }).strict()).max(100),
      currentAnnualCashInr: z.number().nonnegative().nullable(),
      noticePeriodDays: z.number().int().nonnegative().max(1000).nullable(),
    }).strict(),
  }).strict(),
  sharedSearch: z.object({
    targetRoles: texts.nonempty(), stretchRoles: texts,
    preferredSectors: texts, preferredCompanyTraits: texts,
    deprioritize: z.object({ primaryLanguages: texts, roleCharacteristics: texts, expertOnlyRequirements: texts }).strict(),
    rankingPriorities: texts.nonempty(),
    namedTargetEmployers: texts,
    compensationPreference: z.object({ minimumAnnualBaseInr: z.number().nonnegative().nullable() }).strict(),
  }).strict(),
  scheduleIntent: z.object({
    cadence: z.literal('DAILY'), timeZone: z.string().max(100).refine((value) => {
      try { new Intl.DateTimeFormat('en', { timeZone: value }); return true; } catch { return false; }
    }, 'Expected a supported time zone'),
    period: z.literal('MORNING'), localTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).nullable(),
  }).strict(),
  briefing: z.object({
    maximumResultsPerTrack: z.number().int().min(1).max(10), allowFewerResults: z.literal(true),
    freshness: z.object({
      preferredLookbackDays: z.object({ minimum: z.number().int().nonnegative(), maximum: z.number().int().nonnegative() }).strict(),
      hardCutoff: z.literal(false), missingPostingDate: z.literal('UNKNOWN'),
    }).strict(),
    requiredFields: texts.nonempty(), minimumConcreteTechnicalMatches: z.number().int().min(1).max(10),
    evidenceLabels: z.tuple([z.literal('CONFIRMED'), z.literal('INDICATED'), z.literal('UNVERIFIED')]),
    fitVerdicts: z.tuple([z.literal('HIGH_FIT'), z.literal('GOOD_FIT'), z.literal('STRETCH')]),
    compensation: z.object({ indiaDisplayCurrency: z.literal('INR'), indiaDisplayPeriod: z.literal('ANNUAL'), reportPublishedCashCompensation: z.literal(true), missingLabel: z.literal('NOT DISCLOSED'), distinguishBaseBonusEquity: z.literal(true), inventAmounts: z.literal(false) }).strict(),
    maximumApplyFirstRecommendations: z.number().int().min(1).max(3),
    resumeOrOutreachSuggestions: z.literal(1), interviewPreparationTopics: z.literal(1),
    useVerifiableAccomplishmentsOnly: z.literal(true),
  }).strict(),
  historyIntent: z.object({
    reobserveKnownPostings: z.literal(true), suppressUnchangedReportedRepeats: z.literal(true),
    keepUnreportedCandidates: z.literal(true), resurfaceMaterialChanges: z.literal(true),
    noAutomaticClosureOnMissingOrFailedCrawls: z.literal(true),
  }).strict(),
  tracks: z.object({
    indiaGlobalRemote: z.object({
      id: z.literal('INDIA_GLOBAL_REMOTE'),
      locationPreferenceOrder: z.array(indiaLocationScope).length(4),
      preferredCity: text, exceptionalCities: texts,
      otherIndiaCities: z.literal('ONLY_WITH_COMPELLING_JUSTIFICATION'), tradeoffJustifications: texts.nonempty(),
      indiaEmploymentEvidence: z.object({
        requireRoleSpecificPermission: z.literal(true),
        acceptableRoutes: z.tuple([z.literal('INDIAN_LEGAL_ENTITY'), z.literal('COMPLIANT_EOR'), z.literal('DOCUMENTED_INDIA_ELIGIBILITY')]),
        remoteUsOrEuIsInsufficient: z.literal(true), verifyWorkAuthorizationSeparately: z.literal(true),
      }).strict(),
      excludeEuropeanRelocation: z.literal(true),
    }).strict(),
    europeRelocation: z.object({
      id: z.literal('EUROPE_RELOCATION'), countryPriorityTiers: z.array(z.array(relocationCountry).min(1).max(17)).min(1).max(17),
      // Considered only for exceptionally strong opportunities; never mixed into the ordered tiers.
      exceptionalOnlyCountries: z.array(relocationCountry).max(17),
      regionPreferences: z.array(z.object({
        countryCode: relocationCountry, preferredRegions: texts.nonempty(), exceptionalRegions: texts, searchCities: texts,
        cityPriority: z.literal('NEUTRAL'), countryWideRemote: z.literal('ONLY_IF_PREFERRED_REGION_EMPLOYMENT_PERMITTED'),
      }).strict()).max(17),
      workModels: z.array(z.enum(['ON_SITE', 'HYBRID', 'EMPLOYER_SUPPORTED_EUROPEAN_REMOTE_ROUTE'])).min(1).max(3),
      englishRequirement: z.literal('RECORD_EXPLICIT_EVIDENCE_OR_UNKNOWN'),
      mandatoryLocalLanguageRoles: z.literal('AVOID'),
      requireEuropeanEmploymentGoal: z.literal(true), excludeIndiaEmploymentAndRemoteFromIndia: z.literal(true),
      authorizationEvidence: z.object({
        assessApplicantsFromIndia: z.literal(true), assessSponsorshipAndRelocationSeparately: z.literal(true),
        existingEuropeanAuthorizationRequirement: z.literal('EXCLUDE_FROM_ACTIONABLE_UNLESS_CREDIBLE_EMPLOYER_SUPPORT'),
        relocationDoesNotEstablishSponsorship: z.literal(true), euRemoteDoesNotEstablishIndiaEligibility: z.literal(true),
        missingEvidence: z.literal('UNVERIFIED'),
        assessmentDimensions: z.tuple([
          z.literal('LEGAL_ROUTE_AVAILABLE'), z.literal('EMPLOYER_LICENCE_OR_REGISTRATION'),
          z.literal('ROLE_SPECIFIC_SUPPORT'), z.literal('WILLING_TO_HIRE_FROM_INDIA'),
        ]),
        sponsorRegistrationIsNotVacancyEvidence: z.literal(true),
        officialRulesRevalidation: z.literal('REQUIRED'),
        rightToWorkOnlyRoles: z.object({
          treatment: z.literal('NOT_ACTIONABLE_WATCHLIST'), maximumWatchlistItems: z.number().int().min(0).max(3),
          mayDisplaceActionableLeads: z.literal(false),
        }).strict(),
      }).strict(),
      // Private household facts stay user-stated and unknown parts stay null; nothing here is assumed approved.
      householdRelocationContext: z.object({
        partnerPossibleCountryCode: relocationCountry, partnerCity: text.nullable(), partnerImmigrationRoute: text.nullable(),
        dependantWorkPermission: z.enum(['UNKNOWN', 'ESTABLISHED', 'NOT_AVAILABLE']),
        coLocationUncertainty: z.literal('MARK_CITY_DEPENDENT'), updateRequests: z.literal('PERIODIC_WHEN_MATERIAL'),
      }).strict().nullable(),
      compensation: z.object({
        mode: z.literal('FLEXIBLE_RANKING_SIGNAL'), countryGuides: z.array(relocationCompensationGuide).max(17),
        flagMaterialUnderpayment: z.literal(true), checkOfficialSalaryThresholds: z.literal(true),
        costOfLivingAndNetSavings: z.literal('CITED_SOURCES_ONLY'), inventAmounts: z.literal(false),
      }).strict(),
      rankingPriorities: texts.nonempty(),
      researchEffort: z.object({
        allocation: z.array(z.object({ scope: z.union([relocationCountry, z.literal('OTHER')]), percent: z.number().int().min(1).max(100) }).strict()).min(1).max(18),
        notOutputQuota: z.literal(true),
      }).strict(),
      strategyReview: z.object({ intervalWeeks: z.number().int().min(1).max(52), inputs: texts.nonempty() }).strict(),
      accountabilityCheck: z.object({
        weekday: z.literal('THURSDAY'), knownHistoryOnly: z.literal(true),
        missingHistory: z.literal('STATE_UNAVAILABLE_AND_REQUEST_CONCISE_COUNTS'), maximumNextActions: z.literal(2),
      }).strict(),
    }).strict(),
  }).strict(),
}).strict().superRefine((profile, context) => {
  if ((profile.review.status === 'REVIEWED') !== (profile.review.reviewedAt !== null)) {
    context.addIssue({ code: 'custom', path: ['review'], message: 'Review status and timestamp must agree' });
  }
  const skillNames = Object.values(profile.candidate.skills).flat().map((value) => value.toLowerCase());
  if (new Set(skillNames).size !== skillNames.length) {
    context.addIssue({ code: 'custom', path: ['candidate', 'skills'], message: 'Skills must be unique across proficiency groups' });
  }
  const authorizationCountries = profile.candidate.unknowns.workAuthorizations.map((value) => value.countryCode);
  if (new Set(authorizationCountries).size !== authorizationCountries.length) {
    context.addIssue({ code: 'custom', path: ['candidate', 'unknowns', 'workAuthorizations'], message: 'Authorization countries must be unique' });
  }
  const indiaScopes = profile.tracks.indiaGlobalRemote.locationPreferenceOrder;
  if (new Set(indiaScopes).size !== indiaScopes.length) {
    context.addIssue({ code: 'custom', path: ['tracks', 'indiaGlobalRemote', 'locationPreferenceOrder'], message: 'Location scopes must occur once each' });
  }
  const languages = profile.candidate.languages.map((value) => value.language);
  if (new Set(languages).size !== languages.length) {
    context.addIssue({ code: 'custom', path: ['candidate', 'languages'], message: 'Languages must be unique' });
  }
  const europe = profile.tracks.europeRelocation;
  const europeCountries = [...europe.countryPriorityTiers.flat(), ...europe.exceptionalOnlyCountries];
  if (new Set(europeCountries).size !== europeCountries.length) {
    context.addIssue({ code: 'custom', path: ['tracks', 'europeRelocation', 'countryPriorityTiers'], message: 'Country priorities must be unique across tiers and exceptional countries' });
  }
  const configured = new Set<string>(europeCountries);
  const checkCountries = (values: string[], path: string) => {
    if (new Set(values).size !== values.length || values.some((value) => !configured.has(value))) {
      context.addIssue({ code: 'custom', path: ['tracks', 'europeRelocation', path], message: 'Entries must be unique configured relocation countries' });
    }
  };
  checkCountries(europe.regionPreferences.map((value) => value.countryCode), 'regionPreferences');
  checkCountries(europe.compensation.countryGuides.map((value) => value.countryCode), 'compensation');
  europe.compensation.countryGuides.forEach((guide, index) => {
    if (guide.marketAspiration?.maximum != null && guide.marketAspiration.maximum < guide.marketAspiration.minimum) {
      context.addIssue({ code: 'custom', path: ['tracks', 'europeRelocation', 'compensation', 'countryGuides', index], message: 'Aspiration range is reversed' });
    }
  });
  const effortScopes = europe.researchEffort.allocation.map((value) => value.scope);
  checkCountries(effortScopes.filter((value) => value !== 'OTHER'), 'researchEffort');
  if (new Set(effortScopes).size !== effortScopes.length || europe.researchEffort.allocation.reduce((sum, value) => sum + value.percent, 0) !== 100) {
    context.addIssue({ code: 'custom', path: ['tracks', 'europeRelocation', 'researchEffort'], message: 'Research effort scopes must be unique and total 100' });
  }
  const age = profile.briefing.freshness.preferredLookbackDays;
  if (age.minimum > age.maximum) context.addIssue({ code: 'custom', path: ['briefing', 'freshness'], message: 'Lookback range is reversed' });
});

export type SearchProfile = z.infer<typeof searchProfileSchema>;
