# Where I left off

**Read this first when returning to the repo.** Update it at the end of every working session: change the date, rewrite "Next action" and move finished items into "Recently done". Keep it short. Detail belongs in ROADMAP, BACKLOG and DECISIONS. Never record personal judgements or candidate data here (counts only).

Last updated: 2026-12-27 (AI reading of visa wording tried and proposed in D044, waiting for a decision; system design rewritten as a study document; the India review list and restored jobs are merged into main; company discovery step 3 built, second digest written; 24 employers still undecided)

## Next action

- **AI reading of visa wording** (`feat/ai-posting-reader`). Two trials with Claude Haiku are done, and D044 in [DECISIONS.md](DECISIONS.md) proposes a design. It is open for review. Next: the owner answers its three questions. Nothing is approved to build yet.
- **Study the system design.** [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md) explains the whole app, with questions and known weak spots at the end. It was merged into `main` with pull request #3 on 2026-12-27. The owner reads it and looks for holes before any design change. Nothing in its list is approved work yet.
- **Review pages.** Desktop browsers first. India jobs (`/india`, D043) is built, and Jobs abroad no longer hides different jobs that share a title (D037 update). Both were merged into `main` with pull request #2 on 2026-12-27. Next: review the 40 India jobs and the 9 jobs restored to Jobs abroad. The [UX audit](UX_AUDIT.md) also lists a page size choice (#26; the default is now 20) and collection dates and coverage warnings (#32).

Run both tracks in parallel (D032 update). Review the two private shortlists: `.local/eu-review-2026-12-23.md` and `.local/india-shortlist-2026-12-23.md`.

- **Company discovery** (D040). Steps 1 to 3 are built. Read the two digests in `.local/digests`, then run `npm run digest` about once a week. The sources found 6 of the 18 companies on the private test list, and two more were added by hand with `npm run site:add`. For the owner to decide: whether skills named should affect the order (today they are only shown, so large employers and embedded roles rank high), and whether to go on to the next step.
- **Next 24 employers** (#22–24), awaiting the owner's decision. ClickHouse, Toast, Lovable, Deliveroo, Elastic, Ashby, Resend, Codesphere, Griffin, Taktile, Attio, Smartly, CircleCI, Upvest, Ebury, Dust, Yubico, Braze, Okta, Payoneer, Sarvam, Smallest AI, 100ms and Zapier. Raise the 5,000-posting limit in `packages/database/src/trials.ts` first: these boards would take the pool to about 5,770, and the Europe matches API and India coverage report fail above it. UK register names are not researched yet.
- **India & Global Remote** (#22–23). Review six examples in `.local/india-review-2026-12-20.md` before changing matching rules. Check the [pilot findings](INDIA_COVERAGE.md) for Paytm, remote wording and next employers.
- **UK/EU Relocation** (#24). Discuss the [salary comparison proposal](VISA_SALARY_PROPOSAL.md) before implementing D039 step 2. Start with UK evidence. Verify the hiring entity for Wolt, Cleo and TrueLayer, and review the two proposed names from the pilot (Zeta Global and HackerRank).
- **EU employer feeds** (#22, #24). Five added on 2026-12-23. Confirm their UK register names (all PROPOSED). Parloa still needs a confirmed employer link. Protex AI's link is confirmed, but the app rejects the space in its board name. All Netherlands matches come from Nebius, so look for more Dutch employers next.
- **Spotify.** Its Lever feed and hosted page are both empty. Find its current job board or retire the feed. Keep the history.
- **Optional label review.** The Grafana Canada remote analytics example has conflicting reason tags and an untouched India-remote check. If the owner changes it, re-export and rerun `npm run metrics -- .local/labels/confirmed-v1.json` (LABELING).

## Where things stand

- **Goal (owner, 2026-12-15): a UK or EU role by the end of 2027.** Built for the owner as its only user for now; hosting it for people with a similar background may come later (D039 hosting stance).
- Phases 1–2 done (ingestion, API, dashboard). Phase 3 in progress.
- 32 real employer feeds (Lever, Greenhouse, Ashby), plus one demo and one sample. The 2026-12-23 run succeeded for all 32 with no warnings. Spotify returned zero again. Backlog P0 and P1 are done.
- Current scope: UK/EU sponsorship facts for the owner's own search (D039, option A), on the Europe matches page. The blind trial is complete and detector scoring is done (LABELING). India employer coverage runs alongside it. Full track views, pay, search, general review workflow and briefing stay in the backlog.
- Current pool of 3,287 postings. India has 331 and 40 matching titles. Europe has 99 matches, up from 31. Matches can count towards several countries. [Company research](INDIA_EMPLOYERS.csv) is separate from the database.
- Good openings found during the search are handled separately from app work until the app reaches a stable level (owner decision, 2026-12-06). They are tracked only in private Claude Docs, never in Git; ask Claude "where are we on applications".

## Noticed, not yet acted on

- The sponsorship rule misses ordinary refusals, such as "We are unable to offer visa sponsorship" and "We do not offer visa sponsorship for this role". Unless the UK register has an answer, the page then says the posting doesn't mention visas. Of the 99 jobs in Jobs abroad, 25 ask for existing permission to work in wording the rule doesn't know: 24 share one Nebius sentence, and 1, at Druva, plainly refuses sponsorship. (An earlier count of 27 wrongly included 2 Zopa jobs, where the sentence is about optional work abroad.) Treating the Nebius sentence as a refusal would remove every Dutch match, so this needs a decision.
- Decisions don't notice a changed posting. 9 of 20 current decisions were made on an older version, and 2 of those jobs have a new title.
- A feed that returns nothing counts as a success, so its jobs leave both lists. The warning appears once, in the log only.
- 785 of 1,853 stored changes kept the same title, description and location.
- Stripe leaves the location of some postings as "N/A" or "na", so they have no country. One, "Software Engineer, Data Orchestration", names Bengaluru as its office in the text and is missing from India jobs.
- No stored posting is recognised as remote from India yet (D043). The rules accept a few complete sentences and the location "India (Remote)".
- The location rules can miss a destination. A CircleCI location listing Canada, United States and United Kingdom (Remote) plus Mexico City loses the UK, and a ClickHouse role open to "Europe or US" gets only the US. Such roles never reach Europe matches.
- `INDIA_EMPLOYERS.csv` has stage labels that look swapped: Glean and Sarvam are marked Active but are not collected, while HackerRank and SigNoz are collected but marked Measured.
- Employers repost the same role under a new external ID; Monzo did this with both backend roles on 2026-11-25. Exact identity treats each repost as a new posting. This is input for cross-source duplicate suggestions (BACKLOG #25).
- An employer can reuse a posting ID for a different job. GoCardless turned "Site Reliability Engineer II" into "Senior Site Reliability Engineer (Database Focus)" under the same ID: new title, scope and pay range. Exact identity stores it as revision 2 of the same posting. Labels and "changed" signals tied to the old revision can then describe a job that no longer exists. A title change is a cheap signal worth surfacing.
- 503 of the 905 previously known postings fetched on 2026-11-26 counted as "changed" after 18 days. In sampled cases the change was only formatting (Zopa), company boilerplate (N26, Tide) or invisible in the description text (Wolt, Intercom). The "materially changed" signal (D027, #8) may need to ignore formatting-only and boilerplate edits.
- Detector v2 on the 40 labels: sponsorship 40 correct (v1: 36, with 4 false "no sponsorship"); India-remote 38 correct, 1 deliberate abstention, 1 label conflict (v1: 35 correct, 5 unknown). Fit on the same labels that motivated it, so not yet evidence for unseen postings.
- Workplace stays unknown on Greenhouse postings whose location reads "Country (Remote)": 6 of 40 labels. A narrow location-suffix rule would fix it.
- `pnpm audit` still lists transitive advisories in NestJS's Express adapter (body-parser, multer), ESLint (cross-spawn, minimatch) and node-pg-migrate (glob). None blocks a command; worth a dependency review.
- `.local/backups/` holds a 0-byte dump from 2026-12-06 06:22 UTC, from an interrupted backup attempt. The dump a minute later is the valid one.

## How to resume

- Start: `npm run db:start`, then `npm run backend` and `npm run frontend` in separate terminals. Docker Desktop must be running.
- Collection is on demand (no scheduled task). `npm run daily` backs up, collects all feeds, reassesses and refreshes the UK sponsor register. Logs in `.local/logs/` use UTC dates.
- Private, Git-ignored state: `.local/search-profile.json`, `.local/labels/`, `.local/backups/`, `.local/logs/`.

## Recently done

- 2026-12-27: second trial of Claude Haiku 5.5 on visa wording, with the expected answers saved before the run: the other 34 labelled postings, 12 refusals in different wordings and 14 random postings that mention visa or work permission words. Haiku matched all 60 on sponsorship and on work permission, with every quote found in its posting. The current rule matched 54 of 60 on sponsorship, missing 6 of the 12 refusals. The 26 unlabelled answers were written by Claude, not confirmed by the owner. The owner chose Haiku for now. Trial files are in `.local/ai-trial`. Nothing was added to the app or the database.
- 2026-12-27: tried Claude Haiku 5.5 as a reader of visa wording, run by hand through Claude Code, on 12 stored postings and 1 fictional posting with planted instructions. It gave 25 of 26 expected answers, including 4 refusals the current rule misses, and every quote was found in its posting. The one difference: it read "relocation package with visa support" as a sponsorship offer, where the confirmed label says indicated. Five postings repeated twice gave the same answers. Nothing was added to the app or the database, and no decision has been made.
- 2026-12-27: rewrote SYSTEM_DESIGN.md as a study document: high-level and detailed design, data model, jobs, API, failure handling, decisions and weak spots. Checked against the code and the live database, read-only. Diagram syntax and links checked. No app code changed; lint, type checks and the 351 unit tests pass. PostgreSQL and browser tests were not run. Also corrected two outdated README lines.

- 2026-12-27: Jobs abroad merges same-title jobs only when their descriptions match too (D037 update). Nine hidden jobs came back: seven at MongoDB, one at Wolt and one at SumUp. 99 jobs, 82 to review.

- 2026-12-27: built India jobs (D043), a review list with Save, Verify later and Dismiss for jobs in India and remote jobs that say they accept people in India. 40 jobs at 9 companies, none reviewed yet. See [verification](VERIFICATION.md).

- 2026-12-27: Jobs abroad groups jobs by company by default (D042), with a switch to turn it off. A company keeps its place while its jobs are reviewed.

- 2026-12-27: built the chosen look across the app (D042). Sources is a sortable table instead of 181 cards, Jobs abroad and All jobs show a table with the open job beside it, and Help and the trial match. Matching, stored decisions and the API are unchanged. See [verification](VERIFICATION.md).

- 2026-12-27: replaced the rejected restyles with two quieter versions of layout A: neutral backgrounds, smaller and lighter type, company initials, and colour only for visa and collection states. Two screens each with fictional data. Clicked through the controls in desktop Chrome; the lowest text contrast measured was 5.02:1. No app code changed.

- 2026-12-27: drew layout A in three new styles (type, colour and surfaces only; same columns, wording and behaviour), two screens each with fictional data. Clicked through the controls in desktop Chrome. Jobs abroad had no sideways scrolling at 1280, 1440 and 1920 px, nor did Sources at 1440 px. The lowest text contrast measured was 4.78:1. No app code changed.

- 2026-12-27: drew three new looks as working mockups with fictional data, two screens each (Jobs abroad and Sources), guided by the antislop, taste and UI/UX Pro Max skills. Checked in Chrome at desktop and phone width. No app code changed.

- 2026-12-27: rebuilt the Europe review page as Jobs abroad (D041): India or Abroad first, a country list with counts, roles grouped by company, readable postings, and a colour that shows the visa answer. Matching and stored decisions are unchanged.

- 2026-12-27: rebased `codex/ui-ux` onto `main`. This fixed the Sources page, which had failed in the UI worktree because its older contract did not know Teamtailor.

- 2026-12-27: built company discovery step 3 (D040): software jobs from companies' own career sites on Teamtailor, found through all current Swedish job ads. 145 sites list software jobs; the second digest has 80 openings at 45 companies. See [verification](VERIFICATION.md).

- 2026-12-27: replaced the long Europe card list with a desktop queue and reader. Added country and sponsorship filters, keyboard navigation, persistent decision controls and immediate Undo in To review. Matching and data storage are unchanged.

- 2026-12-27: fixed source selection when changing datasets, stale page recovery and clearing searches within a dataset. Desktop Chrome checks passed.

- 2026-12-27: audited the production UI against local data in read-only mode. Measured the catalogue, 73 pending Europe matches and 36 source cards on desktop and mobile. No product or review changes.

- 2026-12-26: condensed Europe matches into summaries with the sponsorship outlook, dates, skill names and decisions visible. Key facts and the stored posting expand independently. See [verification](VERIFICATION.md).

- 2026-12-26: refreshed the shared navigation, dashboard, filters and posting inspector in the separate UI worktree. Added mobile return navigation and reset scroll when switching inspector tabs.

- 2026-12-26: built company discovery step 2 (D040): Hacker News hiring threads, company identity by job board, and `npm run digest`, a private weekly list with quoted evidence. First digest: 329 openings at 200 companies. Made the Swedish requests smaller after the service became too slow for the time limit. See [verification](VERIFICATION.md).
- 2026-12-26: built company discovery step 1 (D040): the Swedish public job API, company records identified by organisation number or domain, and flags for repeated openings. First run stored 1,285 ads and 372 companies; a second run added nothing. Kept out of Europe matches and trials. See [verification](VERIFICATION.md).
- 2026-12-26: read-only check of company-discovery sources. Usable: the Swedish public employment service job API (CC0), Hacker News hiring threads, Northzone's portfolio pages, and the EU-Startups, Inc42 and YourStory feeds. Refused automated access: Creandum's and EQT Ventures' job boards and ArcticStartup. Northzone's job board host did not resolve, tech.eu's robots.txt disallows its feed, Breakit's feed was empty, and Dealroom's platform needs a paid API agreement. No sources, rules or stored data changed.
- 2026-12-26: read-only check of 35 more employer boards on supported providers. 31 are confirmed from the employer's own site. 24 can be read now and have title and location matches (101 UK/EU, 61 India, not reviewed for fit). Granola, Asana, Kota and Oura have none under current rules. OpenAI and Anthropic exceed the 8 MiB response limit, and Protex AI's board name contains a space. Legora, Parloa, Twilio and BitGo are unconfirmed. No sources, rules or stored data changed. Refreshed the private product roadmap doc to match.
- 2026-12-23: backed up, added Nebius, Stripe, MongoDB, SumUp and GetYourGuide (1,873 postings) and ran the full collection. Title rules now also exclude "grad" titles (matcher v5). See [verification](VERIFICATION.md).
- 2026-12-23: read-only check of public job boards for employers in the Netherlands, Ireland, Germany and Denmark, using the app's title rules. Matching titles are plentiful in Dublin and Berlin and concentrated at Nebius in Amsterdam. Most ask for Java, Kotlin or Go. Checked Dutch employers against the IND recognised-sponsor register. No sources, rules or stored data changed.
- 2026-12-20: researched the four salary routes. Five UK matches have detected pay lines. Benchmarks are documented for discussion only.
- 2026-12-20: added a read-only coverage command for all 27 live employer feeds. It reports source health and target/stretch counts without creating a trial.
- 2026-12-20: backed up and onboarded seven India feeds. Repeated all seven with zero new postings or revisions. Four more Europe matches. Two new UK mapping candidates are unconfirmed. Audited Paytm titles and prepared the private sample.
- 2026-12-20: applied the [approved UK review](UK_SPONSOR_REVIEW.md). 15 confirmed employers, three with proposed names and two unresolved in the original group. Empty name lists now give unknown sponsor status. Of 22 UK matches, 21 have confirmed mappings and only Wolt remains provisional.
- 2026-12-20 IST: compared India job search APIs and community leads with direct boards. Of 26 additional employer-linked feeds measured, 15 returned 42 title hits. No new sources enabled.
- 2026-12-20 IST: backed up and refreshed both tracks. Europe returned 27 matches, including 22 UK. Checked all 20 proposed UK mappings against the 18 December register. Pleo Technologies Ltd remains listed. See [verification](VERIFICATION.md).
- 2026-12-19: the owner confirmed that India & Global Remote continues alongside UK/EU Relocation. Updated D032, the roadmap and backlog. The last logged collection was 2026-12-06.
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
