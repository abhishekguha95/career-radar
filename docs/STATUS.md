# Where I left off

**Read this first when returning to the repo.** Update it at the end of every working session: change the date, rewrite "Next action" and move finished items into "Recently done". Keep it short. Detail belongs in ROADMAP, BACKLOG and DECISIONS. Never record personal judgements or candidate data here (counts only).

Last updated: 2026-12-06 (last code change: 2026-11-08, `6815bdf`)

## Next action

1. **Applications, waiting on the owner.** The owner is reviewing the first role's tailored CV bullets and adding their own interview stories in a private Claude Doc. Once they confirm, Claude builds the remaining three prep pages from the same base. Applications are tracked in private Claude Docs, not in Git, because they hold personal data. Claude's memory has the links; ask Claude "where are we on applications". Roadmap Phase 5 and BACKLOG #20 will draw on this experience.
2. **BACKLOG #13, metrics.** Labelled set v1 is complete: 40 of 40 labelled, 35 of 38 Claude drafts accepted unchanged. Claude proposed definitions on 2026-12-06 (detector results split into correct, unknown-when-known and confidently wrong; shortlist recall in the top 10 and 25 per track after P3; review time and follow-up completion deferred to P4/P5; evaluation on the frozen seed text). Waiting on the owner to agree before implementing (AGENTS.md). The labels will score the detectors first, then the P3 shortlisting baseline.

## Where things stand

- Phases 1–2 done (ingestion, API, dashboard). Phase 3 in progress.
- 22 real employer sources (Lever, Greenhouse, Ashby). The last collection, on 2026-11-26, fetched 1,286 postings on 20 feeds: 381 new, 503 changed, 402 unchanged, no feed warnings. Backlog P0 and P1 are done.
- Current priority: P2, the evaluation baseline. Then P3 profile-driven shortlisting, P4 review workflow and P5 morning briefing. See [BACKLOG](BACKLOG.md).
- Known gap: India coverage is thin (BACKLOG #22–23).

## Noticed, not yet acted on

- Employers repost the same role under a new external ID; Monzo did this with both backend roles on 2026-11-25. Exact identity treats each repost as a new posting. This is input for cross-source duplicate suggestions (BACKLOG #25).
- An employer can reuse a posting ID for a different job. GoCardless turned "Site Reliability Engineer II" into "Senior Site Reliability Engineer (Database Focus)" under the same ID: new title, scope and pay range. Exact identity stores it as revision 2 of the same posting. Labels and "changed" signals tied to the old revision can then describe a job that no longer exists. A title change is a cheap signal worth surfacing.
- 503 of the 905 previously known postings fetched on 2026-11-26 counted as "changed" after 18 days. In sampled cases the change was only formatting (Zopa), company boilerplate (N26, Tide) or invisible in the description text (Wolt, Intercom). The "materially changed" signal (D027, #8) may need to ignore formatting-only and boilerplate edits.
- Detector misses found while labelling, now recorded as corrections in labels: India-remote ignores an "India (Remote)" location field and US/Canada residence wording. Sponsorship read a work-from-abroad right-to-work clause as "no sponsorship" (Zopa).

## How to resume

- Start: `npm run db:start`, then `npm run backend` and `npm run frontend` in separate terminals. Docker Desktop must be running.
- Collection is on demand (owner decision, 2026-12-06; no scheduled task): `npm run daily` backs up, collects all feeds and reassesses; logs in `.local/logs/`. The last run was 2026-11-26.
- Private, Git-ignored state: `.local/search-profile.json`, `.local/labels/`, `.local/backups/`, `.local/logs/`.

## Recently done

- 2026-12-06: daily scheduling postponed; collection stays on demand (D028 update). Metrics definitions proposed.
- 2026-11-27: labelled set v1 completed (owner reviewed all four batches); first application wave started in private docs (a tracker plus the first of four role prep pages); notice period recorded in the private profile; labelling language rule relaxed for Go and Java/Kotlin; Claude drafted batches 2 and 3 (postings 13–32).
- 2026-11-26: status page; Claude-draft support on the review page; first 10 draft labels with a live check; a fresh collection.
- 2026-11-08: labelled-set selection (v1, 40 postings); daily collection, backups and the scheduled-task script (D028); observation state (D027); location market v2; P0 dashboard honesty fixes.
- 2026-11-07: Ashby adapter (D023), real/demo separation (D024), sponsorship signal (D025), UK/Europe coverage study.
