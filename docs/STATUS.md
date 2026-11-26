# Where I left off

**Read this first when returning to the repo.** Update it at the end of every working session: change the date, rewrite "Next action" and move finished items into "Recently done". Keep it short. Detail belongs in ROADMAP, BACKLOG and DECISIONS. Never record personal judgements or candidate data here (counts only).

Last updated: 2026-11-26 (last code change: 2026-11-08, `6815bdf`)

## Next action

1. **Finish labelling** the 40-posting set on the private review page (BACKLOG #12, see [LABELING](LABELING.md)). Progress: 2 of 40 done, 1 started, 37 untouched. This blocks metrics (#13) and all ranking work (P3).
2. **Register the daily task** (BACKLOG #9). It was never registered, so the only collection ran on 2026-11-08 and the data is 18 days old. From an elevated-or-normal PowerShell in the repo: `powershell -ExecutionPolicy Bypass -File scripts/register-daily-task.ps1`. Then run `npm run daily` once to refresh now.

## Where things stand

- Phases 1–2 done (ingestion, API, dashboard). Phase 3 in progress.
- 22 real employer sources (Lever, Greenhouse, Ashby), about 1,460 postings, with history, market, sponsorship and observation-state signals. Backlog P0 and P1 done.
- Current priority: P2, the evaluation baseline. Then P3 profile-driven shortlisting, P4 review workflow and P5 morning briefing. See [BACKLOG](BACKLOG.md).
- Known gap: India coverage is thin (70 postings, 7 engineering, no senior backend). This is BACKLOG #22–23.

## How to resume

- Start: `npm run db:start`, then `npm run backend` and `npm run frontend` in separate terminals.
- Refresh data manually: `npm run daily` (backup, collect all feeds, reassess; logs in `.local/logs/`).
- Private, Git-ignored state: `.local/search-profile.json`, `.local/labels/`, `.local/backups/`, `.local/logs/`.

## Recently done

- 2026-11-08: labelled-set selection (v1, 40 postings); daily collection, backups and the scheduled-task script (D028); observation state (D027); location market v2; P0 dashboard honesty fixes.
- 2026-11-07: Ashby adapter (D023), real/demo separation (D024), sponsorship signal (D025), UK/Europe coverage study.
