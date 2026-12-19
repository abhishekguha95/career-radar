# Where I left off

**Read this first when returning to the repo.** Update it at the end of every working session: change the date, rewrite "Next action" and move finished items into "Recently done". Keep it short. Detail belongs in ROADMAP, BACKLOG and DECISIONS. Never record personal judgements or candidate data here (counts only).

Last updated: 2026-12-19 (Phase 3 progress review)

## Next action

1. **Review the UK sponsor mappings with the owner** in `config/uk-sponsor-register.json` (D038). All 20 entries remain PROPOSED, affecting 27 UK cards in the last review. Start with Checkout.com ("CHECKOUT LTD"), Octopus Energy (whether to include Kraken Technologies) and Wolt (Wolt Development UK Ltd or Doordash Technologies UK Ltd). Confirm only the names the owner approves.
2. Optional, two minutes: on the labelled-set review page, the label for Grafana "Senior Backend Engineer - Databases - Analytics | Canada | Remote" (made 2026-11-08) has reason tags that conflict with its untouched India-remote check. If the check should read INELIGIBLE, mark it, then ask Claude to re-export and rerun `npm run metrics -- .local/labels/confirmed-v1.json` (LABELING).
3. **Next D039 step: pay against each destination's visa salary minimum** (UK Skilled Worker, Dutch highly skilled migrant, German EU Blue Card, Irish Critical Skills), stored with source and date. Then the Netherlands IND register, Denmark's SIRI list, and Dutch and Nordic employers.
4. Open question for the owner: with the goal now a UK or EU role, does India coverage (#22–23) stay in the plan, and at what priority?

## Where things stand

- **Goal (owner, 2026-12-15): a UK or EU role by the end of 2027.** Built for the owner as its only user for now; hosting it for people with a similar background may come later (D039 hosting stance).
- Phases 1–2 done (ingestion, API, dashboard). Phase 3 in progress.
- 22 real employer sources (Lever, Greenhouse, Ashby). The last collection, on 2026-12-06, fetched 1,320 postings on 20 feeds: 196 new, 495 changed, 629 unchanged, no feed warnings. Backlog P0 and P1 are done.
- Current scope: UK/EU sponsorship facts for the owner's own search (D039, option A), on the Europe matches page. The blind trial is complete and detector scoring is done (LABELING). India employer coverage runs alongside it. Full track views, pay, search, general review workflow and briefing stay in the backlog.
- Known gap: India coverage is thin (BACKLOG #22–23).
- Good openings found during the search are handled separately from app work until the app reaches a stable level (owner decision, 2026-12-06). They are tracked only in private Claude Docs, never in Git; ask Claude "where are we on applications".

## Noticed, not yet acted on

- Employers repost the same role under a new external ID; Monzo did this with both backend roles on 2026-11-25. Exact identity treats each repost as a new posting. This is input for cross-source duplicate suggestions (BACKLOG #25).
- An employer can reuse a posting ID for a different job. GoCardless turned "Site Reliability Engineer II" into "Senior Site Reliability Engineer (Database Focus)" under the same ID: new title, scope and pay range. Exact identity stores it as revision 2 of the same posting. Labels and "changed" signals tied to the old revision can then describe a job that no longer exists. A title change is a cheap signal worth surfacing.
- 503 of the 905 previously known postings fetched on 2026-11-26 counted as "changed" after 18 days. In sampled cases the change was only formatting (Zopa), company boilerplate (N26, Tide) or invisible in the description text (Wolt, Intercom). The "materially changed" signal (D027, #8) may need to ignore formatting-only and boilerplate edits.
- Detector v2 on the 40 labels: sponsorship 40 correct (v1: 36, with 4 false "no sponsorship"); India-remote 38 correct, 1 deliberate abstention, 1 label conflict (v1: 35 correct, 5 unknown). Fit on the same labels that motivated it, so not yet evidence for unseen postings.
- Workplace stays unknown on Greenhouse postings whose location reads "Country (Remote)": 6 of 40 labels. A narrow location-suffix rule would fix it.
- `pnpm audit` still lists transitive advisories in NestJS's Express adapter (body-parser, multer), ESLint (cross-spawn, minimatch) and node-pg-migrate (glob). None blocks a command; worth a dependency review.
- `.local/backups/` holds a 0-byte dump from 2026-12-06 06:22 UTC, from an interrupted backup attempt. The dump a minute later is the valid one.

## How to resume

- Start: `npm run db:start`, then `npm run backend` and `npm run frontend` in separate terminals. Docker Desktop must be running.
- Collection is on demand (owner decision, 2026-12-06; no scheduled task): `npm run daily` backs up, collects all feeds, reassesses and refreshes the UK sponsor register; logs in `.local/logs/`. The last run was 2026-12-06.
- Private, Git-ignored state: `.local/search-profile.json`, `.local/labels/`, `.local/backups/`, `.local/logs/`.

## Recently done

- 2026-12-19: checked the roadmap, decisions, sponsor configuration and local collection logs. The last logged collection was 2026-12-06. D039 step 2 (visa salary comparisons) remains the next feature.
- 2026-12-15: each Europe match leads with one sponsorship tag (D039 step 1): Sponsors visas, Licensed UK sponsor, Check sponsorship, Not on the UK register, Says no sponsorship, or Sponsorship unknown. On real data: 23 licensed, 4 sponsors, 9 unknown. D039 also records the UK/EU plan and the hosting stance. The Claude Project (claude.ai/code) uses the repo as its source of truth; the product roadmap doc is the readable overview.

- 2026-12-07: wrote a plain-language product roadmap for the owner as a private Claude Doc, "Career Radar — Product Roadmap" (https://claude.ai/artifact/So8WykUb3ut4DMEQQptR25): where the phases stand, how to use the app meanwhile, next steps in backlog order and what later stages add. ROADMAP and BACKLOG stay the source of truth.
- 2026-12-07: UK roles on Europe matches show the employer's GOV.UK sponsor licence (D038). `npm run sponsors:refresh` stored the 2026-12-04 register; all 21 mapped names are listed, so all 27 UK matches show a licensed employer.
- 2026-12-07: the owner reviewed the remaining 20 Europe matches (11 Save, 9 Needs verification). The GOV.UK sponsor register was checked against tracked employers for the D038 proposal.
- 2026-12-07: Europe matches page (D037): every role passing the Europe filter, newest first, with key facts and Save, Needs verification, Dismiss and Undo. The trial found profile ordering no better than newest first (10 of 10 useful against 9 of 10).
- 2026-12-07: the owner completed the Europe trial (16 of 16 judged).
- 2026-12-07: trial cards show key facts from fixed rules: country, work model, posting date, sponsorship sentence, profile skills named, pay and language lines (D036). At the owner's request the trial restarted with the same 16 cards after a backup; the 3 earlier decisions were cleared.
- 2026-12-07: took over the midpoint work and committed it in five parts. Upgraded Next.js to 16.4.6 for published advisories; build and browser tests pass. Exported the confirmed labels and scored the detectors. Fresh collection. Rebuilt the trial (D035): same roles in both lists, newest-first baseline, owner title rules, ambiguous skill words, per-country copies merged, replacement only while no decision exists. Then, on the owner's answer, mobile roles are excluded like frontend, while backend work for a mobile or sales product is kept (matcher v4); the prepared trial is unaffected.
- 2026-12-06: D029–D034 recorded; added the frozen scorer, narrow detector fixes, Europe trial, and India coverage counts. Reassessed 1,845 snapshots offline; 40 frozen examples verified, 5 India-remote and 4 sponsorship outputs changed. Backed up and migrated PostgreSQL. Lint, strict typecheck, 218 unit tests and 80 integration tests passed. Browser and full build checks blocked as above. See VERIFICATION.
- 2026-12-06: reviewed product direction and architecture against the implementation. Proposed moving a small shortlist trial and India employer coverage forward, distinguishing source revisions from review-worthy changes, and explicitly selecting detector versions for evaluation and display.
- 2026-12-06: daily scheduling postponed; collection stays on demand (D028 update). Metrics definitions proposed. Applications split out of app work and tracked only in Claude Docs.
- 2026-11-27: labelled set v1 completed (owner reviewed all four batches); first application wave started in private docs (a tracker plus the first of four role prep pages); notice period recorded in the private profile; labelling language rule relaxed for Go and Java/Kotlin; Claude drafted batches 2 and 3 (postings 13–32).
- 2026-11-26: status page; Claude-draft support on the review page; first 10 draft labels with a live check; a fresh collection.
- 2026-11-08: labelled-set selection (v1, 40 postings); daily collection, backups and the scheduled-task script (D028); observation state (D027); location market v2; P0 dashboard honesty fixes.
- 2026-11-07: Ashby adapter (D023), real/demo separation (D024), sponsorship signal (D025), UK/Europe coverage study.
