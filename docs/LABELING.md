# Labeled set (BACKLOG #12)

An owner-reviewed set of real stored postings used to measure the detectors and, later, to judge shortlisting. Labels are personal judgements and stay outside Git: the review page's private database holds the answers, and `.local/labels/` holds the selection manifest and seed files.

## Version 1 (2026-11-08)

40 current employer postings, chosen with a fixed seed across strata: India-located engineering and non-engineering roles, UK & Europe backend and platform roles, sponsorship offered / indicated / refused / unclear, stretch (staff, lead) roles, remote roles located abroad, unknown markets, a Greenhouse posting with unspecified workplace, and a posting not seen in the latest collection. Repeated titles from one employer (the same role per country) are skipped. Presentation order is shuffled so strata are not visible while labelling.

Finding during selection: the 70 India-located postings contain no senior backend role and only 7 engineering roles. India coverage (BACKLOG #22–23) is the main gap for the India track.

Each label records the posting ID, snapshot ID and revision it was made against.

## Label fields

| Part | Field | Values |
|---|---|---|
| Owner's call | Track | India & Global Remote, Europe Relocation, Both, Neither |
| | Verdict | Strong match, Worth checking, Stretch, Not for me |
| | Reasons | Tags: fits (skills, career step, company/domain, credible sponsorship, location) and blockers (too junior/senior, wrong role type, not engineering, location, no sponsorship / right to work needed, remote not open to India, stack mismatch, expert Go/Kubernetes/Kafka required, local language, pay, domain, low ownership) |
| | Note | Optional free text |
| Detector checks | Market, sponsorship statement, India-remote, workplace | Untouched means accepted. "Wrong" records the correct value(s) and an optional note |
| Role details | Role family, seniority | Drafted from the title; changes are flagged |
| | Skills | Drafted by matching the description against the private profile; an optional note records errors |

A posting is done once it has a track and a verdict.

## Claude drafts

The owner asked Claude to draft labels, starting 2026-11-26. Drafts carry `draftBy: "claude"`, `done: false` and a `claudeDraft` record holding the original call, its rationale and a live check of the posting. The review page shows them dashed with the rationale, and they do not count as done. The owner confirms a draft or edits any field. Either action removes `draftBy` and stamps `confirmedFromDraftAt`, while `claudeDraft` is kept so owner–Claude agreement can be measured.

Metrics use only labels without `draftBy`. Otherwise the ranking would be judged by the same model that helps build it.

Calibration rules the owner set for drafting:

- A Europe role that fits but does not mention sponsorship is "Worth checking".
- Languages (revised 2026-11-27). A Go or Java/Kotlin role with strong IC scope or credible visa support stays in play. It is "Worth checking" when the employer hires language-agnostically, and a Stretch when the posting demands years in that language. Without either enabler it is a Stretch for Go and "Not for me" for Java/Kotlin. C#- and C++-primary roles remain "Not for me". Kotlin is treated as Java because they share the JVM ecosystem. The owner's reasons: AI-assisted development lowers the cost of switching languages, and Go is in their long-term plan.
- Mobile roles (iOS, Android) are excluded from shortlists the same way as frontend roles (owner, 2026-12-07). The matcher drops a title whose role names mobile, iOS or Android ("Senior iOS Engineer", "Software Engineer, Android"). It keeps backend work for a mobile product ("Backend Engineer - Mobile Banking", "Mobile Backend Engineer").
- Context comes from the private search profile and the owner's professional profile document. That document says: an IC path, not management; frontend and full-stack are poor fits; Staff is a goal, not a current claim.

Batch 1 review (2026-11-27): the owner kept 8 of 10 drafts and upgraded two "Not for me" calls. An adjacent infrastructure role with visa support in Germany became "Worth checking". A hands-on IC lead role at a strong employer in a less-preferred Indian city became "Stretch". The rule since then: "Not for me" is kept for hard blockers. Those are non-engineering or pre-sales work, mostly-frontend roles, explicit no-sponsorship or a residence rule excluding India, a stack the rules exclude, junior roles, or requirements far outside the profile. Adjacent roles at good employers go to "Stretch" or "Worth checking".

Batch 1 (2026-11-26) covers postings 1, 3, 5–12. Batch 2 (2026-11-27) covers postings 13–22; the owner accepted all 10. Batch 3 (2026-11-27) covers postings 23–32; the owner accepted all 10. Batch 4 (2026-11-27) covers postings 33–40, completing version 1. The owner kept 7 of 8; an enterprise IT/security role at Staff level moved from Stretch to Not for me. In total, 35 of 38 drafts were accepted unchanged. A collection run the same day found 6 of the 10 absent from their feeds. Monzo reposted both backend roles under new IDs with near-identical text.

## Confirmed detector export

The scorer accepts a private JSON array containing 40 unique matches to the frozen set. Each record has `postingId`, `snapshotId`, `confirmed: true` and an `expected` object with `market` (array), `indiaRemote`, `sponsorship` and `workplace` (single values). Use the existing detector vocabulary; unknown market is `["UNKNOWN"]`. Export final reviewed values, applying accepted seed values only where a confirmed review accepted them. Exclude draft records and free-text notes. Keep this file in the Git-ignored directory.

`npm run metrics` verifies the seed against the exact stored revision and counts changes. Pass the confirmed export path to score original and active detector values. Each prediction is correct, unknown when the expected result was known, or a wrong assertion. False exclusion counts the subset of wrong assertions of INELIGIBLE or NOT_OFFERED. Market comparison uses exact set equality. Scores are counts on the selected calibration set.

## Version 1 detector scores (2026-12-07)

The private export `.local/labels/confirmed-v1.json` was built from the review page's 40 confirmed labels. Ten labels corrected 15 detector values. `npm run metrics` on the frozen snapshots gave:

| Detector | Seed (v1): correct / unknown when known / wrong | Active (v2): correct / unknown when known / wrong |
|---|---|---|
| Market (location-market-v2 in both) | 40 / 0 / 0 | 40 / 0 / 0 |
| Sponsorship statement | 36 / 0 / 4, all false exclusions | 40 / 0 / 0 |
| India-remote | 35 / 5 / 0 | 38 / 1 / 1, a false exclusion |
| Workplace (source field) | 34 / 6 / 0 | 34 / 6 / 0 |

How to read them:

- The v2 rules were written from these same corrections, so the v2 counts are fit to the calibration set. They show the reported misses are fixed, not how v2 does on unseen postings.
- The v2 India-remote "false exclusion" is a label conflict. One label made directly by the owner on 2026-11-08 gives the reason "Remote not open to India" but left the India-remote check untouched, which records UNKNOWN as accepted. v2 reads "applicants located in the US or Canada" with a Canada (Remote) location as INELIGIBLE. If the owner marks that check INELIGIBLE, v2 has 39 correct and the one deliberate abstention from D034.
- All six workplace misses are Greenhouse postings with a location such as "Germany (Remote)" and no workplace field. The current rule keeps workplace unknown unless the source states it; reading the "(Remote)" location suffix is a possible narrow fix.

## Use

- Detector precision and recall per result, from accepted versus corrected checks.
- Draft accuracy for role family and seniority, the first fit signals.
- The baseline for P3 shortlisting: whether strong matches rank in the top ten per track, and which relevant roles are missed.
