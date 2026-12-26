# Backlog

Compiled 2026-11-08 from an owner-requested whole-application review plus an independent detailed review. Ordered by priority. Sizes: S ≈ a day or less, M ≈ a few days, L longer. Significant items still need a DECISIONS entry before implementation.

**Active priorities (2026-12-19, D032 update).** Advance India & Global Remote employer coverage (#22–23) alongside UK/EU Relocation sponsor checks and salary comparisons (#24). Both tracks share on-demand collection. The India review list (#14) was built on 2026-12-27 (D043).

General sequence outside these priorities is P0 → P1 → P2 (owner review) → P3 → P4 (#18–19) → P5. Other P6 work can run alongside it. P7 UI items land with the features they depend on.

## Midpoint checkpoint (2026-12-06)

| Earlier review | Current scope |
|---|---|
| #12–13 | All 40 examples owner-reviewed. Detectors scored on frozen snapshots against the confirmed export on 2026-12-07; counts in [LABELING](LABELING.md). The Europe trial is complete; its counts are in VERIFICATION (2026-12-07). |
| Known detector misses | India-remote v2 and Europe sponsorship v2 implemented with fictional regression cases. Frozen prediction deltas and accuracy are recorded separately. |
| #15, #14, #16 | Europe comparison only (D035): owner title rules, production skill mentions, growth interests, country tiers and sponsorship, against newest first on the same roles. Full seniority, pay, India track and ranked categories remain open. |
| #17 | Description and skills search remains open. Reading description text for ranking does not implement user search. |
| #18–19 | Blind trial judgments persist per snapshot. Europe matches (D037) add Save, Needs verification, Dismiss and Undo per posting with append-only history. Reasons, feedback and the same actions on other views remain open. |
| #21–23 | On-demand collection. India employer yield and source research first. Briefing and scheduling remain later work. |

See [decisions D029–D038](DECISIONS.md) and [current verification](STATUS.md).

## P0 — Fix misleading output

| # | Item | Why | Size | Status |
|---|---|---|---|---|
| 1 | Market classifier: an explicit country in a place constrains its cities ("London, Canada" → Canada only; "Dublin, California, United States" → US only) | Wrong market labels | S | Done: `location-market-v2` |
| 2 | Sponsorship labels by reason: conflicting, destination-scoped and relocation-only distinct from "not stated" | Different follow-up actions | S | Done |
| 3 | Show only informative signals on cards; India-remote is UNKNOWN for every real posting | Uniform badges carry no information | S | Done (cards); per-track emphasis waits for track views (#14) |
| 4 | "Or unspecified" workplace filtering; later an evidence-backed workplace interpretation that keeps the source value | Remote currently hides all 806 Greenhouse postings | S, then M | S done ("or unspecified" options); evidence-backed interpretation open |
| 5 | Readiness checks that every migration is applied | Readiness passes with later migrations missing | S | Done |
| 6 | Reconcile ROADMAP (Ashby and dataset separation still listed as pending) | Stale docs | S | Done |

## P1 — Freshness and dependable collection

| # | Item | Why | Size | Status |
|---|---|---|---|---|
| 7 | Observation state "Not seen in latest complete collection" with last-seen date; postings keep PUBLISHED and history | 134 postings look current but were absent from their feed's latest complete run | M | Done (D027) |
| 8 | Distinguish new, materially changed and merely reobserved postings | A daily run must not make unchanged roles look new | S | Done (D027) |
| 9 | Scheduled collection: Windows scheduled task at 07:00 IST running all feeds, then `--reassess` | No active scheduler; freshness depends on regular runs | S | Script done (D028); scheduling postponed 2026-12-06, collection runs on demand |
| 10 | Feed-health warnings: failed, partial, or sharply shrunken feeds | Board moves and breakages go unnoticed | S | Done in collection summary (D028); dashboard warnings are #32 |
| 11 | Documented local backup and restore | Required before storing personal workflow notes; history cannot be refetched | S | Done (D028); off-disk copy still manual |

## P2 — Evaluation baseline

| # | Item | Why | Size | Status |
|---|---|---|---|---|
| 12 | Owner-reviewed labeled set (~40 real postings, growing): fit, stretch, blockers, market, sponsorship, workplace | Measures every classifier before ranking | M | Done for v1: 40 confirmed in private review page (see LABELING) |
| 13 | Metrics: useful jobs in top ten, missed relevant roles, wrong eligibility signals, review time, follow-up completion | Shows whether extra sophistication earns its cost | S | |

## P3 — Profile-driven shortlisting

| # | Item | Why | Size | Status |
|---|---|---|---|---|
| 14 | Track views: India & Global Remote and Europe Relocation, applying the private profile | The validated profile has no effect on results | M | Review lists done: Jobs abroad (D037, D041) and India jobs (D043). City order and seniority remain open. |
| 15 | Fit signals: role family, seniority, skills match, structured compensation (currency, period, location, missing explicit) | Prerequisites for ranking | M | |
| 16 | Explainable deterministic prioritization replacing `last_seen_at` ordering: strong / promising-needs-verification / stretch with gaps / blocked with evidence; technical fit, career value and eligibility kept separate | First page currently reflects the last employer collected | L | |
| 17 | Search: description/skills full-text (PostgreSQL), role synonyms, multiple countries/employers, exclusions, seniority and employment filters | Title search misses most relevant jobs | M | |

## P4 — Review workflow

| # | Item | Why | Size | Status |
|---|---|---|---|---|
| 18 | Save, dismiss with reason, needs-verification, undo; personal state separate from posting status | Every visit repeats work | M | |
| 19 | Dismissal reasons inform matching | Reveals where matching fails | S | |
| 20 | Manually recorded application events, interview stages, follow-up dates | Later | M | |

## P5 — Morning briefing

| # | Item | Why | Size | Status |
|---|---|---|---|---|
| 21 | Daily briefing: ≤10 roles per track with reasons, meaningful changes to reviewed jobs, open verification tasks, coverage failures; limits never discard collected jobs | The radar's purpose | M | |

## P6 — Coverage

| # | Item | Why | Size | Status |
|---|---|---|---|---|
| 22 | Target-employer list: support status, last successful check, gaps, relevant-role yield per track | Choose connectors by evidence | S–M | [India list](INDIA_EMPLOYERS.csv) started 2026-12-20. Compare yield on future runs. |
| 23 | Further connectors (Workday, SmartRecruiters, Recruitee, Workable) and India employers, by yield | 194 India postings after the pilot, 31 title hits | L | [Seven employers](INDIA_COVERAGE.md) onboarded on existing adapters. Review samples before expanding. |
| 24 | Licence cross-check against UK sponsor and Netherlands IND registers | Employer-level sponsorship dimension | M | Original UK mappings reviewed (D038). Outlook tags shipped. [Salary proposal](VISA_SALARY_PROPOSAL.md) ready for D039 step 2, followed by Netherlands IND, Denmark SIRI and Dutch/Nordic employers. |
| 25 | Cross-source duplicate suggestions; merging requires review and preserves identities and history | Repeated roles | M | |

## P7 — Interface

| # | Item | Size | Status |
|---|---|---|---|
| 26 | Selectable page size and compact list (6 per page = 242 pages) | S | Compact table with 20 per page built 2026-12-27 (D042). A page size choice is still open. |
| 27 | New to review, Saved, Needs verification and Follow-ups views | M (after #18) | |
| 28 | Cards show match reasons, blockers and disclosed compensation | S (after #15–16) | |
| 29 | Wider reading view for long descriptions | S | |
| 30 | Version diffs in History | M | |
| 31 | Dedicated mobile detail view with an obvious return | S | |
| 32 | Collection timestamps and coverage warnings beside Refresh | S | |

## P8 — Engineering

| # | Item | Size | Status |
|---|---|---|---|
| 33 | CI workflow for existing checks (file only; pushing needs authorization) | S | |
| 34 | Split long single-line JSX into components | S | |
| 35 | Move place names and sponsorship phrases into reviewed data files | S | |
| 36 | Frontend picks up `contracts` changes without restart | S | |
