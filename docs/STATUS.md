# Where I left off

**Read this first when returning to the repo.** Update it at the end of every working session: change the date, rewrite "Next action" and move finished items into "Recently done". Keep it short. Detail belongs in ROADMAP, BACKLOG and DECISIONS. Never record personal judgements or candidate data here (counts only).

Last updated: 2026-12-06 (Europe trial checkpoint)

## Next action

1. **Verify the browser workflow before expanding scope.** The installed Next.js 16.4.2 build and dev commands exited on a package security advisory. Review a compatible patched version, then rerun `npm run build` and `npm run test:ui` (includes a fictional trial).
2. The prepared Europe trial at `/trial` contains 20 blinded snapshots from a pool of 649 using the November 26 collection. All 20 await owner review. The comparison can resume after restarting the app.
3. Supply the private confirmed-label export described in LABELING, then run `npm run metrics -- .local/labels/confirmed-v1.json` to score #13. The 40 frozen inputs and old/new predictions are verified. Keep accuracy pending until the confirmed answers are joined.

## Where things stand

- Phases 1–2 done (ingestion, API, dashboard). Phase 3 in progress.
- 22 real employer sources (Lever, Greenhouse, Ashby). The last collection, on 2026-11-26, fetched 1,286 postings on 20 feeds: 381 new, 503 changed, 402 unchanged, no feed warnings. Backlog P0 and P1 are done.
- Current scope: frozen evaluation and one blind Europe trial. India employer coverage runs alongside it. Full track views, pay, search, general review workflow and briefing stay in the backlog.
- Known gap: India coverage is thin (BACKLOG #22–23).
- Good openings found during the search are handled separately from app work until the app reaches a stable level (owner decision, 2026-12-06). They are tracked only in private Claude Docs, never in Git; ask Claude "where are we on applications".

## Noticed, not yet acted on

- Employers repost the same role under a new external ID; Monzo did this with both backend roles on 2026-11-25. Exact identity treats each repost as a new posting. This is input for cross-source duplicate suggestions (BACKLOG #25).
- An employer can reuse a posting ID for a different job. GoCardless turned "Site Reliability Engineer II" into "Senior Site Reliability Engineer (Database Focus)" under the same ID: new title, scope and pay range. Exact identity stores it as revision 2 of the same posting. Labels and "changed" signals tied to the old revision can then describe a job that no longer exists. A title change is a cheap signal worth surfacing.
- 503 of the 905 previously known postings fetched on 2026-11-26 counted as "changed" after 18 days. In sampled cases the change was only formatting (Zopa), company boilerplate (N26, Tide) or invisible in the description text (Wolt, Intercom). The "materially changed" signal (D027, #8) may need to ignore formatting-only and boilerplate edits.
- Detector v2 handles the observed India location, corroborated US/Canada recruiting wording and ambiguous right-to-work benefit footnote. One US/Canada seed still abstains under the existing qualifying-context rule. Confirmed labels are needed to quantify error changes.

## How to resume

- Start: `npm run db:start`, then `npm run backend` and `npm run frontend` in separate terminals. Docker Desktop must be running.
- Collection is on demand (owner decision, 2026-12-06; no scheduled task): `npm run daily` backs up, collects all feeds and reassesses; logs in `.local/logs/`. The last run was 2026-11-26.
- Private, Git-ignored state: `.local/search-profile.json`, `.local/labels/`, `.local/backups/`, `.local/logs/`.

## Recently done

- 2026-12-06: D029–D034 recorded; added the frozen scorer, narrow detector fixes, Europe trial, and India coverage counts. Reassessed 1,845 snapshots offline; 40 frozen examples verified, 5 India-remote and 4 sponsorship outputs changed. Backed up and migrated PostgreSQL. Lint, strict typecheck, 218 unit tests and 80 integration tests passed. Browser and full build checks blocked as above. See VERIFICATION.
- 2026-12-06: reviewed product direction and architecture against the implementation. Proposed moving a small shortlist trial and India employer coverage forward, distinguishing source revisions from review-worthy changes, and explicitly selecting detector versions for evaluation and display.
- 2026-12-06: daily scheduling postponed; collection stays on demand (D028 update). Metrics definitions proposed. Applications split out of app work and tracked only in Claude Docs.
- 2026-11-27: labelled set v1 completed (owner reviewed all four batches); first application wave started in private docs (a tracker plus the first of four role prep pages); notice period recorded in the private profile; labelling language rule relaxed for Go and Java/Kotlin; Claude drafted batches 2 and 3 (postings 13–32).
- 2026-11-26: status page; Claude-draft support on the review page; first 10 draft labels with a live check; a fresh collection.
- 2026-11-08: labelled-set selection (v1, 40 postings); daily collection, backups and the scheduled-task script (D028); observation state (D027); location market v2; P0 dashboard honesty fixes.
- 2026-11-07: Ashby adapter (D023), real/demo separation (D024), sponsorship signal (D025), UK/Europe coverage study.
