# Verification evidence

## 2026-12-28 · Review lists name each company once (D042 update)

- Production web build, lint, strict typecheck and 351 unit tests passed. 35 desktop and mobile browser tests passed against the production build through a temporary Playwright configuration, with the desktop-only trial skipped on mobile.
- `node scripts/test-review-reader.mjs` passed. It now also covers one heading per company with several jobs, the name beside a single job, the columns with grouping on and off, the open row staying clear of the heading when moving up, and the heading leaving with its last job.
- Read-only look at the real data (browser limited to GET) on Jobs abroad, India jobs and All jobs at 1024 × 768, 1280 × 720, 1440 × 900 and 1920 × 1080. No sideways scrolling, no table text outside its cell, lowest measured text contrast 5.2:1. All 17 decisions stayed.
- Titles needing a second line at 1280 px, before and after: 62 and 30 of 82 abroad, 14 and 4 of 40 in India. At 1024 px, 60 of 82 abroad still do.
- Chrome's accessibility tree still reports a table with column headings, row headings and cells. Not checked: a real screen reader, and browsers other than Chrome.
- PostgreSQL integration tests were not rerun, because no API, contract or database code changed.

## 2026-12-28 · Undo names its job

- Production web build, lint, strict typecheck and 351 unit tests passed.
- `node scripts/test-review-reader.mjs` passed. It now also covers the job named after a decision and after a failed undo, the decision buttons staying in place, a long title beside Undo, and Undo closing on an arrow key, a click on another job, another list, a filter and Back.
- Viewed with fictional data at 1280 × 720. A long title first squeezed Undo into a column of letters; fixed, and now checked.
- PostgreSQL integration tests were not rerun, because no API, contract or database code changed.

## 2026-12-27 · Jobs abroad keeps different jobs with one title (D037 update)

- Production build, lint, strict typecheck, 351 unit tests and 104 PostgreSQL integration tests passed. A new unit test covers a copy with one changed line, a different job with the same title, and missing descriptions.
- 35 desktop and mobile browser tests passed against the production build, with the desktop-only trial skipped on mobile. `node scripts/test-review-reader.mjs` passed.
- Read-only comparison on the real data: 90 jobs and 27 merged before, 99 and 18 after. All 90 earlier jobs and all 17 decisions stayed. The nine added jobs are seven at MongoDB, one at Wolt and one at SumUp. India jobs is unchanged at 40.
- Integration tests cannot run in parallel parts against one test database: the migration tool allows one migration at a time and fails the others.

## 2026-12-27 · India jobs review list (D043)

- Production build, lint, strict typecheck, 350 unit tests and 104 PostgreSQL integration tests passed. New cases cover which jobs belong, same-title jobs staying separate, old and new city names, rupee pay, the `/matches/india` endpoint, its local-only checks, and one decision shared by both lists.
- 35 desktop and mobile browser tests passed against the production build, with the desktop-only trial skipped on mobile. They ran through a temporary Playwright configuration, because a development server was already open in this folder and Next.js allows only one.
- `node scripts/test-review-reader.mjs` passed. It now also covers India jobs: columns, places and counts, the quoted permission, saving and moving back, and ignoring a visa filter or sort carried over from Jobs abroad.
- Read-only look at the real data: 40 jobs at 9 companies (Bengaluru 27, Gurugram 8, Pune 3, no city named 2; 6 remote). No sideways scrolling at 1280, 1440 and 1920 px. Jobs abroad is unchanged at 90 jobs, 27 merged and 73 to review.
- The pay rule before and after, over all 6,723 stored postings: 4 changed, each from no pay line to a correct rupee one.
- Not checked on real data: a remote job abroad that accepts people in India, because none is stored. Fictional data covers it.

## 2026-12-27 · Jobs abroad grouped by company (D042)

- Production web build, lint, strict typecheck and 345 unit tests passed. Four new unit tests cover the order with and without groups, every sort, and a company keeping its place after its newest job is decided.
- 35 desktop and mobile browser tests passed against the production build through a temporary Playwright configuration, with the desktop-only trial skipped on mobile.
- `node scripts/test-review-reader.mjs` passed with 25 fictional roles at two companies. It now covers the groups, their job counts, column alignment, switching groups off, and keeping that choice between lists.
- Read-only look at the real data at 1280 × 720, 1440 × 900 and 1920 × 1080: no sideways scrolling, no table text outside its cell, lowest measured text contrast 5.2:1. One page showed the "couldn't be loaded" message while every suite ran at once and loaded normally afterwards; the API then answered in about 0.5 seconds against a 5-second limit.
- PostgreSQL integration tests were not rerun, because no API, contract or database code changed.

## 2026-12-27 · Light blue look on every page (D042)

- Production web build, lint, strict typecheck, 341 unit tests and 103 PostgreSQL integration tests passed. 35 desktop and mobile browser tests passed against the production build through a temporary Playwright configuration, with the desktop-only trial skipped on mobile. A new test covers searching, listing and sorting on Sources.
- `node scripts/test-review-reader.mjs` passed with 25 fictional roles. It now also covers sorting by Visa and Posted, and an unknown sort in a pasted link.
- Read-only look at the real data (browser limited to GET) on All jobs, India, demo data, Jobs abroad with three filters, Sources, Help and the trial at 1280 × 720, 1440 × 900 and 1920 × 1080. No page scrolled sideways, no table text left its cell, and the lowest measured text contrast was 5.2:1.
- Viewed with fictional data: saved with Undo, a posting that changed since loading, an empty list, and one 390 px window.
- Not checked: a real screen reader, and browsers other than Chrome.

## 2026-12-27 · Jobs abroad review page (D041)

- Production build, lint, strict typecheck, 338 unit tests and 103 PostgreSQL integration tests passed. 33 desktop and mobile browser tests passed against the production build through a temporary Playwright configuration, with the desktop-only trial skipped on mobile.
- `node scripts/test-review-reader.mjs` passed with 25 fictional roles: arrow keys, reload, country and visa filters, register evidence, a long posting with the title and buttons still in view, a stale-revision error, Save, Verify later and Undo including the last role, unknown values in a pasted link, and, at 390 px, choosing a role and 44 px tap targets.
- Read-only look at the real matches (read-only database session, browser limited to GET) at 1920 × 1080, 1440 × 900, 1280 × 720 and 390 × 844. No page-level horizontal overflow. Lowest measured text contrast on the review page was 6.0:1. The formatter kept every word of all 90 stored descriptions.
- Not checked: a real screen reader, and browsers other than Chrome.

## 2026-12-27 · UI branch rebased onto company discovery step 3

- Before the rebase, Sources showed "Workspace unavailable" against the shared local database. The branch's response contract rejected the new Teamtailor provider. After it, the page loads all 181 sources and is 27,052 px tall at 1440 × 900.
- Production build, lint, strict typecheck, 329 unit tests, 103 PostgreSQL integration tests and the desktop reader check passed.
- 31 desktop and mobile browser tests passed, with the desktop-only trial skipped on mobile. They ran against the production build through a temporary Playwright configuration, because another development server was using this worktree.

## 2026-12-27 · Desktop Europe reader

- Production web build, lint, strict typecheck, 313 unit tests and 97 isolated PostgreSQL integration tests passed. All 16 desktop Playwright cases passed against the production Next server and isolated fixture API. Used a temporary Playwright config to leave the owner's preview running. The mobile project was excluded by request.
- `node scripts/test-review-reader.mjs` passed with 25 fictional matches in a separate production server. Checked country and outlook filtering, keyboard focus, reload, long description scrolling, decision visibility, stale-revision error, Save, Needs verification and Undo including the last matching role. A separate fictional walkthrough also checked browser Back, Dismiss and Undo from Dismissed.
- Read-only desktop walkthrough of 73 pending matches in the local preview. At 1440 × 900, 1366 × 768, 1280 × 720 and 1024 × 768, the first role's actions remained within the viewport after scrolling its full posting. No page-level horizontal overflow at those widths. Verified keyboard movement. No decision was submitted to the live API by the checks.

## 2026-12-27 · Desktop catalogue recovery

- Production web build and 14 desktop dashboard tests passed with a temporary Playwright configuration against the production frontend on port 3100 and the isolated fixture API on 3101. Kept the development preview on 3000 separate.
- Verified switching from a compatible to an incompatible source scope, removing an unavailable source from a pasted link, returning to the last page with the same page size, and clearing an empty demo search without changing datasets. Desktop only by owner request.

## 2026-12-27 · Local [UX audit](UX_AUDIT.md)

- Audited the UI worktree at `d2b85bb` using the production build. The local API used a PostgreSQL pool with `default_transaction_read_only=on`, checked with `SHOW transaction_read_only`. Chrome requests were restricted to GET on the temporary loopback frontend. No collection, profile edits or review writes. Both temporary servers stopped.
- Counts came from the employer dataset in `/jobs` with the listing, market and workplace filters, all purposes in `/sources`, and `/matches/europe`. The report records aggregate counts only. The latest employer collection was 23 December. The partial run was a provider demo.
- For reproduction, use 1440 × 900 and 390 × 844 CSS pixels. Wait for route content to be visible. Compare the top of each pending card with its form in three states — collapsed, Key facts only and Full posting only. Take the median across cards. Also tested the inspector, the completed trial, Sources, Guide, an empty search, malformed filters, a missing path and an intentionally stopped audit API. Spot checks at 320, 768 and 1280 px covered navigation and action placement.
- Reproduced hidden source after dataset switch, an out-of-range last page plus one, and two reset links to the employer default on an empty demo search. These remain open. Use fictional fixtures for regression tests when implementing fixes.

## 2026-12-26 · Europe review cards

- The production build, lint, strict typecheck and 313 unit tests passed. The full Playwright rerun passed 27 checks including new checks for expanding the selection rules and recovering from an invalid review tab. The desktop-only trial was skipped on mobile. The dashboard PostgreSQL checks below used a separate test database. No backend or database changes in this branch.
- Separate production browser smoke check against a temporary loopback API with fictional matches at 320, 390, 820, 1024 and 1440 CSS pixels. Expanded both disclosures, checked licence evidence, description and page width, and exercised Save → Saved → Undo at 320px. This check used in-memory decisions. It did not write to the owner's profile or reviews.

## 2026-12-26 · Dashboard and navigation

- In the separate UI worktree, lint and strict typecheck passed, along with 313 unit and 97 PostgreSQL integration tests. Playwright passed 27 desktop/mobile checks with the existing desktop-only trial skipped on mobile.
- Inspected both dashboard screenshots from fictional fixtures. Added a browser check for returning to the selected result with filters intact on mobile and resetting the panel scroll position between desktop tabs.

## 2026-12-27 · Company discovery, step 3: Teamtailor career sites (D040)

- Before building: Teamtailor documents the public feed of each career site, and its own site advertises the JSON version. In a sample of 80 sites, 74 gave a feed, one disallowed it and five failed.
- A PostgreSQL backup (25,521,868 bytes) preceded one migration. No restore test. The down migration ran cleanly inside a rolled-back transaction, before Teamtailor data existed. With data present it is meant to fail; that was not tried.
- Live, over four `digest` runs while faults were fixed: 1,100 sites found in 44,906 of 45,500 ads, plus two added by hand. 126 were skipped as consultancies, recruiters or public bodies, and 46 are not hosted by Teamtailor, so nothing was requested from them. Of the other 930, 908 were read, 6 refused in robots.txt, and 16 failed (10 have moved to another address). 145 list software jobs, 493 in total. The longest run took 6 minutes 10 seconds.
- The second digest lists 80 openings at 45 companies. Running it again reported nothing new. Three earlier versions from the same day, made while faults were fixed, were deleted. Employer feed (4,523), demo (10) and sample (3) posting counts stayed the same.
- Faults found by the live runs and fixed, each with a test: a statistics limit the service refuses; Teamtailor's numbered DNS names, which had rejected 87 valid sites; failed DNS lookups taken for an answer.
- Fault in the source: later the same day the service's statistics listed one occupation field under another's id, so only 36,495 of 45,501 ads could be reached. The run reports this as incomplete (exit code 2). Sites already known were still read.
- Coverage of the private test list: 6 of 18 companies found automatically, up from 5. Two more were added by hand.
- Personal data: a PostgreSQL search of all current Teamtailor postings found no email or personal LinkedIn address. Names in free text can remain.
- Strict typecheck, 329 unit tests, 103 PostgreSQL integration tests and 25 browser tests passed (the desktop-only trial is skipped on mobile). ESLint passes on `apps`, `packages`, `tests` and `scripts`; `npm run lint` still reports one unused variable in a private Git-ignored script.
- Not tested: a live rate limit, a site changing owner, and the next weekly run on real new data.

## 2026-12-26 · Company discovery, step 2 (D040)

- A PostgreSQL backup (24,738,886 bytes) preceded one migration. No restore test. The down migration ran cleanly inside a rolled-back transaction, before Hacker News data existed. With data present it is meant to fail; that was not tried.
- First live `digest`: the Swedish service timed out after three attempts (17 to 26 seconds a page against the 10-second limit, with either client name). Hacker News still completed, stored ads were kept, the digest named the incomplete source and the exit code was 2. Requests were then reduced to the mapped fields, 25 ads at a time.
- Second live `digest`: both sources SUCCEEDED. JobTech 1,285 fetched, 7 updated, 1,278 unchanged, 173 seconds. Hacker News 409 posts from two threads, all unchanged, 21 seconds; 47 comments skipped as not hiring posts. Employer feed (4,523), demo (10) and sample (3) posting counts stayed the same.
- Personal data: one ad still held a personal LinkedIn address in its website field. After that fix a third live collection updated that one ad, and a PostgreSQL search of all current discovery postings found no email or personal LinkedIn address. Earlier versions in the append-only history can still hold one. Names in free text can remain.
- The digest lists 329 openings at 200 companies: 115 companies in the main list, 9 with no clear location, 76 consultancies, recruiters or public bodies. Left out: 1,138 by title, 136 outside Europe, 38 that refuse sponsorship or need existing work rights or citizenship, 34 unreadable, 9 Java or Kotlin, 10 repeats. Running it again reported nothing new and wrote no file. An earlier test digest from the same day was deleted before this one.
- Companies: 612, of which 240 came from Hacker News. 125 hiring posts name no site or board that confirms the company.
- Coverage of the private test list, chosen without using these sources: 5 of 18 companies found (4 of 10 Swedish, 1 of 8 elsewhere). Three have an opening in the digest; the other two were left out by the sponsorship and full-stack rules.
- Rules were adjusted on this same data, so their accuracy on new ads is unmeasured. Corrected on the way: the Swedish verb "visa" read as a visa refusal, authorities listed as consultancies because they ask recruiters not to call, and separate anonymous posts joined by name.
- Strict typecheck, 313 unit tests, 97 PostgreSQL integration tests and 25 browser tests passed (the desktop-only trial is skipped on mobile). ESLint passes on `apps`, `packages`, `tests` and `scripts`; `npm run lint` still reports one unused variable in a private Git-ignored script.
- Not tested: a new monthly thread arriving, the next weekly digest on real new data, and a crash between storing a digest and writing its file (only the stored text is tested).

## 2026-12-26 · Company discovery, step 1 (D040)

- A PostgreSQL backup (20,715,773 bytes) preceded one migration. No restore test this session. The down migration ran cleanly inside a rolled-back transaction, before any discovery data existed. With data present it is meant to fail; that was not tried.
- `discover` ran twice against the live API. First run: SUCCEEDED, 1,285 fetched and created, zero rejected, 81 seconds. Second run: 1,285 unchanged, no new postings, companies or links, 68 seconds. Employer feed (4,523), demo (10) and sample (3) posting counts stayed the same.
- 372 companies from 379 organisation numbers and 206 domains. Five ads had no usable identifier. 42 ads from 32 companies carry an unconfirmed domain; none carried another company's domain. Four companies hold more than one legal entity; each group shares its name and domain. 167 companies have no domain yet.
- Repeats: 11 ads share an application page and title with an earlier ad, and 48 are flagged as possible repeats. None matched a tracked employer feed, so that comparison is proven only on fictional examples.
- Personal data: a PostgreSQL search found no email address in any stored discovery snapshot. An offline check of the same ads with the final rules removed 504 emails and 280 phone numbers from descriptions and left no Swedish mobile or +46 number. Names in free text can remain.
- Strict typecheck, 262 unit tests, 91 PostgreSQL integration tests and 25 browser tests passed (the desktop-only trial is skipped on mobile). Integration tests cover a crash during linking, concurrent linking, an incomplete run and the database checks. ESLint passes on `apps`, `packages`, `tests` and `scripts`. `npm run lint` reports one unused variable in a private Git-ignored script, which was left alone.
- Not tested: a real ad changing its employer details, more ads than the API's 2,100 limit on live data, and how well the results cover the private test list.

## 2026-12-23 · Five EU employer feeds

- A PostgreSQL backup (13,792,171 bytes) preceded the additions. No restore test this session. Greenhouse `nebius`, `stripe`, `mongodb`, `sumup` and Ashby `GetYourGuide` were ingested twice. The first pass created 309, 727, 450, 313 and 74 postings (1,873). The second returned all of them unchanged, zero rejected. Largest response was 5.7 MB (Stripe), under the 8 MiB limit, which was not changed. One separate Stripe download took 10.7 seconds against the adapter's 10-second timeout, so watch that feed.
- Employer links: job URLs on the four Greenhouse boards point to the employer's own domain. The GetYourGuide board was found on the employer's careers site.
- `npm run daily` exited 0 at 14:17 UTC. All 32 sources SUCCEEDED with no warnings. Spotify returned zero again. Its hosted Lever page listed no postings either. No shrink warning appears because the previous successful run was also zero.
- The 23 December UK register lists all 26 mapped names. The five new names are PROPOSED.
- `npm run coverage:india` reported 3,287 current postings, 331 in the India pool and 40 title hits (28 target, 12 stretch). MongoDB added eight and Stripe four.
- The Europe API returned 91 matches from 1,265 destination postings, with 27 duplicate copies collapsed, before the title fix. One was "Software Engineer, New Grad". Matcher v5 adds "grad" and "grads" to the excluded title words. "Upgrade" is unaffected. After the fix the API returned 90 matches with no such titles. By country: UK 39, Germany 32, Ireland 25 and Netherlands 24, with multi-country roles counted in each.
- After the fix: lint, 236 unit tests and 83 PostgreSQL integration tests passed. Typecheck passed before the fix. Browser tests were not run.

## 2026-12-20 · Read-only India coverage command

- `npm run coverage:india` reported all 27 employer feeds including Spotify with EMPTY_POOL. Totals reconciled to 1,429 current postings, 194 in the India pool, zero positive India-remote classifications and 31 title hits (17 target, 14 stretch). Two more invocations of the built CLI returned identical JSON. Trial, trial item, review and run counts stayed constant. A draft fixture profile returned PROFILE_REVIEW_REQUIRED (exit 1). A trial replacement flag returned UNKNOWN_ARGUMENT (exit 2).
- Pinned pnpm lint, typecheck, 236 unit tests and 83 PostgreSQL integration tests passed. The production build passed. Browser checks passed 25, with the desktop-only trial skipped on mobile. The Europe browser fixture checks an empty list. The licence variations were checked by the PostgreSQL API test.

## 2026-12-20 · Seven-board India pilot

- Read-only board checks repeated the research counts. Spotify's first page remained empty. [Spotify's careers site](https://www.lifeatspotify.com/jobs) also showed zero. No confirmed cause or replacement feed was found. No records were closed.
- A new PostgreSQL backup (12,760,374 bytes) preceded the additions. The UK refresh checked 21 distinct current names, all listed. It added the two new keys to the existing 18 December snapshot without discarding historical entries.
- Each of the seven [pilot boards](INDIA_COVERAGE.md) was ingested twice using the existing CLI. All 14 runs succeeded and were complete. First pass created 269, second returned 269 unchanged, zero rejected on either pass. PostgreSQL showed 269 distinct source/ID pairs and 269 snapshots for these employers. No migrations or extra providers.
- Read-only checks returned 1,429 current postings, 194 India candidates and 31 India titles (17 target and 14 stretch). Europe returned 31 roles after eight duplicate copies collapsed. UK roles had 21 confirmed mappings and three proposed (one Wolt, two Zeta Global). Outlook totals were 20 LICENSED, four SPONSORS and seven UNKNOWN. No trial or review writes.

## 2026-12-20 · D038 mapping approval

The ingestion dependency build and eight focused sponsor unit and Europe API PostgreSQL tests passed. Fictional examples cover a confirmed hit, a checked miss, a proposed hit, a new unchecked name, and empty names with and without a register. Read-only checks against the original 20 sources returned 19 listed names, 21 confirmed UK matches and one provisional Wolt match. The 27 Europe results retained the same outlook counts. Neither historical register snapshot was replaced.

## 2026-12-20 IST · India source study

Research only. See the [method and source links](INDIA_COVERAGE.md) and [employer list](INDIA_EMPLOYERS.csv). Used bounded reads of public careers pages and the existing Greenhouse, Lever and Ashby adapters without ingesting new sources. Checked provider completeness, normalized IDs, source locations and the current India-remote and title rules. Excluded unlinked boards, regional or scope questions and failed reads from the headline results. Search service samples used generic role queries with no personal profile fields.

Parsed the CSV independently with PowerShell. Checked 152 unique company labels, 26 distinct measured provider/board pairs, source labels, date and count bounds. Recomputed 1,162 postings, 488 India pool and 42 title hits across 15 of 26 boards. The seven proposed boards yielded 269, 146 and 31 respectively. No new app code, scheduler or source registration. The counts are a snapshot and include no assessment of precision or employer willingness to hire remotely.

## 2026-12-20 IST · Shared collection and UK review

- `npm run daily` ran 19:19–19:21 UTC on 19 December, logged in `.local/logs/daily-2026-12-19.log`. PostgreSQL was healthy. Pre-run dump size was 10,505,995 bytes. No restore test this session.
- Exit **2**. All 20 live employer sources returned SUCCEEDED, with one warning, Spotify `FEED_SHRANK:110->0`. Totals were 1,160 fetched and accepted, 286 created, 517 updated, 357 unchanged, zero rejected. Reassessment scanned 2,327 snapshots and added zero. Source counts in PostgreSQL were 20 employer, one provider demo, one fixture. Earlier references to 22 employer sources included the demo and sample.
- Spotify's Lever first page was empty again in a read-only probe. [Life at Spotify](https://www.lifeatspotify.com/jobs) also displayed zero in the fetched page. The cause is unresolved. The successful empty run removes prior Spotify sightings from the current pool, but all 146 stored Spotify records still have PUBLISHED status. Recheck before concluding anything about availability.
- Read-only `trialPool` with the reviewed local profile returned 1,160 current postings across 19 employers. D032 counted 48 India-located or explicitly India-remote postings (26 Tide, 22 Razorpay), zero explicit remote positives and zero target/stretch titles. `europeMatches` counted 621 destination postings, 5 duplicate copies collapsed and 27 matches including 22 UK. D039 gave 18 LICENSED, 4 SPONSORS and 5 UNKNOWN. The trial and decisions were untouched.
- The [register](UK_SPONSOR_REVIEW.md) refresh stored the 18 December snapshot with 142,566 rows and zero malformed. A read-only check of the stored rows found 20 of 21 names with A-rated Skilled Worker entries. The London Pleo spelling disappeared since 4 December, the Farringdon spelling remained. A separate scan of the published file checked ambiguous brand names. All mappings remain proposed.
- The review table covers all 20 employer labels and all configured register names. Pinned pnpm 12.14.0 ran lint, 234 unit tests and 83 PostgreSQL integration tests successfully. The offline typecheck attempt lacked cached npm metadata. `npm run typecheck` with registry access passed using the pinned pnpm. No application changes, build or UI run.

Phases 1–2 verified on 2026-10-21. Evidence below records checks actually run, including initial failures and their fixes. Increment counts describe the suite at that point; current totals are 59 unit tests, 43 PostgreSQL integration tests, and 8 browser tests.

2026-10-21 environment checks: Node 24.3.0, npm 11.18.0, Docker 29.8.1, Compose 5.5.1. Docker daemon responds outside the sandbox. pnpm was absent initially; Python resolves to an unusable Windows alias; no host psql is installed. npm metadata/peer ranges were checked outside the network sandbox.

The original kickoff is user-provided and was untracked at the start. No existing application code or dependencies were present. Git uses a command-scoped safe.directory exception in the sandbox; global Git config was not changed.

## Increment 1: foundation

- `npm exec --yes --package=pnpm@12.14.0 -- pnpm install`: passed; pinned lockfile generated.
- Same pnpm prefix with `build`, `typecheck`, and `lint`: passed for the contracts workspace and foundation configuration. No application/unit tests exist yet.
- `docker compose config --quiet`: passed.
- `docker compose up -d --wait`: pulled postgres:18.6-alpine and reached healthy state.
- `docker compose exec -T postgres psql -U career_radar -d career_radar -c 'SELECT version();'`: PostgreSQL 18.6 returned.
- `git diff --check`: passed for tracked changes; new files reviewed before staging.
- Sandbox npm networking and Docker named-pipe access require escalation in this environment. These are execution-environment limits, not application failures.

## Increment 2: adapter and fixtures

Using the pinned pnpm prefix: `build`, `typecheck`, `lint`, and `test` passed. Unit suite: **23 tests in 1 file**. Covers fixture replay without network, full description assembly, null/unknown fields, safe URL schemes, epoch/UTC handling, malformed records/envelopes, regional hosts/pagination, rate-limit pacing and retry limits, payload byte limits, and timeout aborts.

The initial TypeScript 6 build required an explicit `types: ["node"]` configuration; corrected and all checks rerun. Fictional fixture pages and source observations are deterministic. Persistence verification follows in increment 3.

## Increment 3: PostgreSQL persistence

`build`, `typecheck`, and `lint` passed. `test:integration`: **10 tests in 1 file**, against PostgreSQL 18.6. Every suite creates a random schema in a dedicated database whose name must end in `_test`; teardown drops only that generated schema.

Verified empty-schema migration and no-op replay; fixture/live source isolation; source locks; concurrent idempotency with no orphan opportunities; A -> B -> A change history; freshness without extra snapshots; sorted-JSON hashing; old-content rejection; transaction rollback; mismatched source/run rejection; abandoned-run recovery.

`db:migrate`: applied the initial migration to the local development database. Integration tests use a separate `career_radar_test` database. No pre-existing development data was removed.

## Increment 4: orchestration and CLI

`build`, `typecheck`, `lint` passed. PostgreSQL integration suite: **19 tests in 2 files**. Unit suite: **24 tests in 1 file**, including caller cancellation without retries.

Additional integration checks cover baseline replay, complete smaller crawl without closure, later-page failure retaining successful changes, total fetch failure, malformed first duplicate followed by valid records, page caps, bounded error samples, cancellation/lock release, and overlapping ingestion runs.

Actual `pnpm db:migrate` applied the second migration for latest-observation provenance. Actual `pnpm ingest --fixture fixtures/lever/baseline.json` ran twice: first SUCCEEDED with fetched/accepted/created=3; second SUCCEEDED with unchanged=3 and created=0. Fixture data resides only in the local development database. Changed/partial fixtures were tested in isolated integration schemas.

## Increment 5a: narrow geography signal

`build`, `typecheck`, and `lint` passed. Unit suite: **51 tests in 2 files**; PostgreSQL suite: **19 tests in 2 files**. Confirmed one ELIGIBLE, one INELIGIBLE, and one UNKNOWN assessment from the baseline fixture, without duplicate assessments on replay. Unit cases cover negation, questions, unsupported/conditional wording, sponsorship ambiguity, contradictory statements/metadata, contextual qualifiers, and exact evidence offsets.

The first integration run found that HTML list bullets prevented an otherwise explicit permission statement from matching. Corrected bullet handling, added an offset-preserving regression test, and reran both suites successfully. These are deterministic rule tests, not a measured real-job precision/recall benchmark.

## Increment 5b: read-only API

`build`, `typecheck`, `lint` passed. PostgreSQL integration suite: **42 tests in 3 files**, including 23 API contract cases. Covers process/readiness separation, stable-data pagination, source/title/location/freshness/workplace/mode and combined filtering, additional-location search, literal SQL wildcard handling, invalid/repeated/unknown query parameters, invalid/missing IDs, request-correlated error envelopes, sanitized database failures, safe JSON headers, evidence/provenance, and preserved history.

## Increment 6: fresh-source acceptance and live check

Archived Git revision `a080134` to a new temporary directory, with no node_modules, built output, or environment file. Created a new generated PostgreSQL database ending in `_test` and supplied its URLs only to the verification process.

| Command/check | Observed result |
| --- | --- |
| `npm exec --yes --package=pnpm@12.14.0 -- pnpm install --frozen-lockfile` | Passed; 293 packages installed. Registry speed warnings did not prevent installation. |
| Same pnpm prefix with `build` | All five package/application workspaces compiled from scratch. |
| Same prefix with `db:migrate` | Both migrations applied to the empty database. |
| Same prefix with `typecheck` and `lint` | Passed. |
| Same prefix with `test` | 51 tests passed in 2 files. |
| Same prefix with `test:integration` | 42 tests passed in 3 files against PostgreSQL 18.6. |
| `node apps/ingest/dist/main.js --fixture fixtures/lever/baseline.json`, twice | First: SUCCEEDED, created=3. Second: SUCCEEDED, created=0, unchanged=3. |
| Temporary database cleanup | Generated smoke database dropped; no databases with that generated smoke prefix remained. |
| Compiled API: `/health`, `/ready`, `/jobs?mode=FIXTURE&limit=2`, and job detail | HTTP 200; three fixture jobs total, bounded pagination, geography labels, current raw payload, mapping version and history returned. |
| Live CLI: `--site leverdemo --employer "Lever Demo" --max-pages 1 --page-size 10` | 10 fetched, accepted and created; zero malformed records. PARTIAL/incomplete with PAGE_LIMIT, deliberately triggered by the one-full-page bound. |
| `.env` ignore and Compose status | `.env` ignored; only PostgreSQL running in Compose, healthy on loopback. |
| No-global-install README helper and `ingest --help` | A PowerShell npm.ps1 forwarding issue was found; using npm.cmd passed version/help checks. |

The compiled API process was stopped after verification; start it with `pnpm start`. PostgreSQL remains running. The working database contains three fictional fixture postings plus ten public Lever demo postings, distinguishable by source mode. No live source payload is committed to Git.

The child CLI returns 2 for PARTIAL; nested pnpm script runners translated that to exit 1 during the live check. This behavior is documented; use the direct Node entry point for precise automation exit codes.

## Phase 2 increment 1: UI read boundary

Phase 2 UI scope is approved in revised ROADMAP.md. Added shared runtime response contracts and GET /sources with database-wide posting/remote counts, health, and latest run metadata, including sources with no runs. `build`, `typecheck`, `lint`, and **43 PostgreSQL integration tests** passed. Contract checks validate the actual API payloads used by the frontend and reject unsafe link schemes.

The in-app browser tool could not initialize (`sandbox-state-meta: missing field sandboxPolicy`), before any tab interaction. Local Chrome is installed; browser verification will use standalone Playwright as the documented fallback. No Site was registered or published.

## Phase 2 increment 2: dashboard and startup commands

- `npm run setup`: passed with the committed frozen lockfile and pinned pnpm bootstrap; no global pnpm required.
- `npm run build`: all six workspaces compiled, including a Next.js production build. Dynamic dashboard/sources and static guide routes generated successfully.
- `npm run typecheck` and `npm run lint`: passed, including frontend and browser-test code.
- `npm test`: **59 tests in 3 files passed**; frontend URL parsing, malformed/repeated filters and encoded links added to the existing domain checks.
- `npm run test:integration`: **43 tests in 3 files passed** against PostgreSQL 18.6.
- `npm run test:ui`: **8 tests passed** in installed Google Chrome, covering desktop 1440×1100 and a Pixel 7 mobile viewport. Verified browsing/sample labels, title search, clearing filters, pagination, selected-posting evidence/history, safe external links, empty/invalid states and partial/unrun sources. Checked document width for overflow and captured/visually reviewed both dashboard sizes. No uncaught page errors in the dashboard checks.
- The UI runner creates a random schema in the dedicated `_test` database, applies migrations and fictional fixtures, starts the actual `npm run backend`/`npm run frontend` commands on 3101/3100, and removes the schema afterward. Development data remains separate.
- `npm run db:start`: PostgreSQL healthy. `npm run db:migrate`: zero pending migrations. `npm run demo`: SUCCEEDED, created=0, unchanged=3, rejected=0 in the existing development database.
- A separate production-server Chrome smoke check used an unavailable API origin: dashboard and sources displayed the recovery screen and startup commands; the guide still worked; no uncaught page errors. Temporary server stopped afterward.

Initial build found a malformed option tag, fixed before verification. The first dependency install rejected lucide-react 1.61.0 under the 24-hour release-age policy; pinned compatible 1.60.0 instead. The first browser pass exposed a test race clicking a tab before selected-job navigation completed; the test now waits for the selected heading and selected tab. The complete rerun passed. Screenshots prompted larger, darker supporting text before that rerun. An initial offline-smoke locator matched Next.js's route announcer as well as the app alert; scoped the assertion to the recovery command and reran successfully. These were corrected verification failures; no retries are configured in the browser suite.

Browser screenshots/traces and the one-off offline smoke script remain ignored local artifacts. No remote registration, hosting or deployment occurred. Browser checks ran against the development server; the separate offline check exercised the production server. A clean-source installation was verified in Phase 1; Phase 2's frozen install/build ran in the current checkout, not a new archive. No performance or full accessibility audit is claimed.

Final cleanup check: no listeners remained on 3000, 3001, 3100, 3101 or 3102. The dedicated test database had zero schemas matching the generated UI prefix. Compose showed only PostgreSQL, healthy. The next frontend/backend start is explicit through the documented npm commands.

## Phase 3A: employer coverage and Greenhouse integration

2026-10-22, Asia/Kolkata. Added the eight-employer coverage report, original GET-only Greenhouse adapter, shared bounded JSON transport/plain-text helpers, runtime provider contracts, CLI provider selection, fictional Greenhouse fixtures and third migration. Existing exact identities, per-posting transactions, snapshots and no-auto-closure behavior remain. The UI provider-demo check now includes provider identity.

- `npm run build`: passed across all six workspaces, including Next.js production compilation.
- `npm run typecheck`: passed after rebuilding exports. The first attempt read an old compiled core export and failed on the new adapter import; the post-build rerun passed.
- `npm run lint`: passed.
- `npm test`: **94 tests in 4 files passed**. New cases cover source/provider validation, safe numeric posting identity, unknown fields, timestamps, direct/entity-escaped HTML, full-board envelope reconciliation, duplicate IDs, request host and limits, Retry-After and cancellation.
- `npm run test:integration`: **51 tests in 4 files passed** against isolated PostgreSQL schemas. New cases cover idempotency, same internal job ID across distinct postings, preserved evidence/history, provider/mode separation, SQL constraints, additional office locations, undated roles, malformed neighbors and incomplete/failed feed preservation.
- `node apps/ingest/dist/main.js --help`: passed; documents default Lever, Greenhouse, regional constraints and provider-specific bounds.
- `npm run db:migrate`: applied the third migration to the existing development database. A read-only audit before import confirmed the original two sources still had exactly 13 postings and 13 snapshots.

The first browser launch was blocked by an existing Next.js development server in this checkout. No user process was terminated. After the owner stopped their servers, the suite ran through the existing startup commands and passed all ten desktop/mobile cases, including Greenhouse source browsing, text, source filtering, provider/mapping provenance and unknown geography. A Playwright screenshot temporarily hiding input carets caused a hydration console warning during capture; the screenshot now leaves carets unchanged. The final repeat and its cleanup are recorded below.

Final `npm run test:ui` repeat: **10 passed (1.4 minutes)**, with no hydration warning. Reviewed desktop/mobile screenshots; the existing overflow/page-error assertions passed. Lint and the root TypeScript check also passed after the final screenshot-test adjustment. Cleanup audit found zero generated integration/UI schemas and no listeners on 3000, 3001, 3100 or 3101. User-stopped development servers remain stopped.

Separate bounded live collection and replay, using the compiled CLI (exit 0 for all six runs):

| Employer | Source ID | First collection | Repeat | Stored postings / snapshots after repeat |
| --- | --- | --- | --- | --- |
| Grafana Labs | `1d4be251-9336-41c8-a802-7f886a8beec9` | SUCCEEDED/complete; fetched=accepted=created=143, rejected=0 | SUCCEEDED/complete; unchanged=143, created=updated=rejected=0 | 143 / 143 |
| Razorpay | `7c5b07df-3c91-40a4-af89-e8d9502f3af0` | SUCCEEDED/complete; fetched=accepted=created=26, rejected=0 | SUCCEEDED/complete; unchanged=26, created=updated=rejected=0 | 26 / 26 |
| Wolt | `6b04d484-5531-4754-941b-2f42b49bf3bc` | SUCCEEDED/complete; fetched=accepted=created=202, rejected=0 | SUCCEEDED/complete; unchanged=202, created=updated=rejected=0 | 202 / 202 |

All three sources are HEALTHY. All 371 stored employer summaries were paged through the read layer and validated against the shared list contract; source responses and a current detail/snapshot per employer also validated. This live audit exercised the database read layer, while the isolated integration/browser tests exercised HTTP/UI contracts. The working database contains 384 postings and 384 snapshots in total: 371 employer records plus the unchanged 3 fictional and 10 provider-demo records. Raw employer descriptions/payloads are retained only in local PostgreSQL, not committed fixtures. Collection counts include all roles and geographies; no candidate fit, live-link-per-role, sponsorship or geography-accuracy benchmark is claimed.

Greenhouse workplace, country and employment-type fields remain UNKNOWN/null where there is no implemented structured mapping. Exact-source browsing is available through Sources; overview metrics and the LIVE filter still include demo data. No combined demo-free shortlist, private profile, ranker, new eligibility context, automatic discovery or daily trigger was implemented in this increment.

## Phase 3B increment: private search configuration

2026-10-22. D021 adds a strict, versioned shared candidate/search contract with separate India/global-remote and Europe-relocation parameters, a bounded local loader and a sanitized validation CLI. The private draft is in root `.local/`, which is ignored and has no tracked files. Personal contents and its content-version digest are not recorded here; committed examples/tests use a different fictional candidate. Validation leaves review status DRAFT and makes no eligibility or factual-verification claim.

- `npm run profile:validate`: passed against the local private draft. The command rebuilds contracts/core, reads only the local file and prints generic metadata, without candidate values.
- `node scripts/validate-search-profile.mjs fixtures/profiles/example.json`: passed against the fictional example.
- `npm run build`: passed across all workspaces; contracts/core were rebuilt once more for the finalized configuration layout.
- `npm run typecheck` and `npm run lint`: passed. A sandbox npm-registry EACCES on the initial typecheck bootstrap was resolved by rerunning as the owner; no remaining blocker.
- `npm test`: **111 tests in 5 files passed**, including 17 new profile cases covering shared settings, distinct track parameters, unknowns, skill-level conflicts, strict fields, country/review consistency, stable content versions, priority changes, bounded reads, sanitized failures and absence of network access.
- `npm run test:integration`: **51 PostgreSQL tests in 4 files passed**. No database schema or working postings were changed in this increment; the test audit found zero generated schemas left behind.
- Git ignore/tracked-file checks confirmed `.local/search-profile.json` is ignored and no `.local` files are tracked. Only generic code/docs and fictional data are committed.

Browser tests were not rerun: this increment adds no frontend route, UI interaction or profile-driven job behavior. The earlier ten browser passes remain historical. Existing development listeners were preserved; no scheduler, assessment, application history or external delivery was activated. The private file is currently consumed only by its explicit validation command; matcher/eligibility integration and owner review remain next work.

## Phase 3B increment: profile schema v2 (UK and wider Europe)

2026-11-07. D022 bumps the private search configuration to `schemaVersion` 2. The owner reviewed answers about authorization, languages, compensation and run time, and supplied their Europe-relocation brief; personal values remain only in the ignored `.local/` file. The fictional example was migrated to v2.

- `npm run profile:validate`: passed against the migrated private draft (still DRAFT).
- `node scripts/validate-search-profile.mjs fixtures/profiles/example.json`: passed.
- `npm run typecheck` and `npm run lint`: passed.
- `npm test`: **124 tests in 5 files passed**, including 30 profile cases. New cases reject v1 files, duplicate languages, exceptional countries also in tiers, unsupported countries, region/pay/effort entries for unconfigured countries, reversed pay ranges, pay as a hard filter, effort shares not totalling 100, watchlists that displace actionable leads or exceed three items, and assumed household approval.

PostgreSQL integration and browser suites were not rerun: no database schema, API, ingestion or UI behavior changed. No matcher consumes the new fields yet, and no UK/Irish employer feed, sponsor-register check or scheduler exists.

## Phase 3 UK/Europe coverage study

2026-11-07. One bounded GET per official careers page and per verified public feed; see EMPLOYER_COVERAGE. UK sponsor register CSV dated 2026-11-06 (10,943,855 bytes) and the Netherlands IND register (updated 2026-11-03) were checked locally; neither file is committed. Collections via `node apps/ingest/dist/main.js`, then repeated:

| Employer | Provider / token | First run | Repeat |
| --- | --- | --- | --- |
| Monzo | GREENHOUSE / `monzo` | SUCCEEDED/complete, created 58 | unchanged 58 |
| GoCardless | GREENHOUSE / `gocardless` | SUCCEEDED/complete, created 26 | unchanged 26 |
| Intercom | GREENHOUSE / `intercom` | SUCCEEDED/complete, created 109 | unchanged 109 |
| Tide | GREENHOUSE / `tide` | SUCCEEDED/complete, created 82 | unchanged 82 |
| N26 | GREENHOUSE / `n26` | SUCCEEDED/complete, created 36 | unchanged 36 |
| Octopus Energy | LEVER / `octoenergy` | SUCCEEDED/complete, created 165 | unchanged 165 |
| Zopa | LEVER / `zopa` | SUCCEEDED/complete, created 32 | unchanged 32 |
| Spotify | LEVER / `spotify` | SUCCEEDED/complete, created 85 | unchanged 85 |

All runs had zero rejected records and zero updates on repeat. The database holds 977 postings and 977 snapshots across 13 sources (previous 384 plus 593). No application code changed in this increment, so test suites were not rerun.

## Phase 3 Ashby adapter (D023)

2026-11-07. Adds `ASHBY` to provider contracts, a fourth migration extending the provider/region constraints, the CLI option, a GET-only adapter on shared bounded transport and a fictional fixture.

- `npm run build`, `npm run typecheck`, `npm run lint`: passed.
- `npm test`: **147 tests in 6 files passed**, including 23 Ashby cases: job-id identity, `publishedAt` never becoming the posting date, documented workplace/employment mapping with raw values kept, raw-only address/compensation, inert HTML, malformed records, single-dot board names only for Ashby, fixed-host URL encoding, unlisted-job exclusion, duplicate-identity incompleteness, provider mismatch before requests, malformed envelopes and shared transport bounds.
- `npm run test:integration`: **55 PostgreSQL tests in 5 files passed**, including 4 Ashby cases: idempotent replay, workplace filtering, preserved sponsorship/right-to-work passages without a verdict, raw compensation in snapshots, the global-only database constraint, and missing/unlisted jobs remaining published after a smaller response.
- `npm run test:ui`: **10 desktop/mobile browser tests passed**.
- `npm run db:migrate` applied one migration to the development database. Live collections, each repeated: Checkout.com 173, Thought Machine 31, Paddle 15, Synthesia 32, Pleo 38, Cleo 19, TrueLayer 4, Wayflyer 12, Snyk 39. All SUCCEEDED/complete with zero rejected; every repeat returned all records unchanged. The database holds 1,340 postings and 1,340 snapshots across 22 sources.

Two existing tests used `ASHBY` as their unsupported-provider example and now use `WORKDAY`.

## Phase 3 source purpose and dataset filter (D024)

2026-11-07. Adds a fifth migration (`job_sources.purpose` with backfill and constraints), `dataset=REAL|DEMO` on `/jobs` and `/sources`, purpose in source wire contracts, the `--purpose` CLI option, and a dashboard dataset filter defaulting to real employer data.

- `npm run build`, `npm run typecheck`, `npm run lint`: passed.
- `npm test`: **151 tests in 6 files passed**. Dashboard cases cover purpose-based labels, the real default, dataset mapping to the API, rejection of unknown/legacy (`mode`) URL values, URL omission of the default, and demo browse links.
- `npm run test:integration`: **59 PostgreSQL tests in 6 files passed**, including 4 source-purpose cases: dataset-scoped jobs and source counts, 400 for invalid values, refusal to reclassify an existing source, retention of the stored purpose when omitted, and runtime/database constraints keeping fixtures as SAMPLE.
- `npm run db:migrate` applied the migration to the development database: 20 sources EMPLOYER, `leverdemo` PROVIDER_DEMO, the Lever fixture SAMPLE.
- `npm run test:ui`: **12 desktop/mobile browser tests passed**, including the new case that opens on real employer data, excludes demonstrations from the list and its totals, and switches to all data. The first attempt was blocked because the owner's own dev servers occupied the Next.js app directory; it passed after the owner stopped them.

## Backend reload in development

2026-11-07. `npm run backend` now runs `scripts/dev-backend.mjs` after the initial build: `tsc --watch` for contracts, database and api, plus `node --watch apps/api/dist/main.js`. `npm run backend:once` keeps the previous one-shot behavior; Playwright uses it so test servers never restart mid-run. Verified on a temporary port (3201) without touching the owner's servers: an `apps/api` source edit was served within 2 seconds and reverted within 2 seconds; a `packages/database` edit and its revert each restarted the API. The test watcher processes were then stopped and both probe edits reverted (no diff). ESLint passed on the new script.

## Phase 3 Europe sponsorship signal (D025)

2026-11-07. Adds `packages/core/src/sponsorship.ts`, a sixth migration (per-context result constraint plus an index), a separate `sponsorship` wire field and `sponsorship` filter, and dashboard badges, filter and evidence section.

- Rule derivation: 1,327 stored employer descriptions were surveyed locally (not committed). 77 distinct cue sentences were reviewed; most "sponsor"/"visa" matches were unrelated (executive sponsors, mentoring, Visa/Mastercard). A dry run of the finished rules: OFFERED 28 (Monzo), INDICATED 33 (N26), NOT_OFFERED 69 (Zopa, Wolt, Pleo, Checkout.com, one Spotify Singapore role), destination-scoped 1, no statement 1,196. These are descriptive counts on the derivation set, not an accuracy measurement.
- `npm run build`, `npm run typecheck`, `npm run lint`: passed.
- `npm test`: **175 tests in 7 files passed**, including 24 sponsorship cases (explicit offers incl. pipe-separated headers, evidence offsets, indicated support, explicit refusals and right-to-work requirements, and noisy, interrogative, relocation-only, destination-scoped and conflicting wording staying UNKNOWN; independent contexts).
- `npm run test:integration`: **62 PostgreSQL tests in 7 files passed**, including adding the new context on reobservation without new versions or duplicates, separate API fields with exact offsets, the `sponsorship` filter and 400 on invalid values, and per-context result constraints. The existing ingestion count test is now scoped to INDIA_REMOTE.
- `npm run test:ui`: **14 desktop/mobile browser tests passed**, including the sponsorship filter and separate evidence section. One first-run desktop failure was a test race (opening the Evidence tab before the selected posting loaded); the test now waits for the posting, as the existing evidence test does.
- `npm run db:migrate` applied the migration; all 20 employer feeds were recollected, all SUCCEEDED with zero rejected. Grafana (50 created, 25 updated), Razorpay (12 created, 2 updated) and Wolt (62 created, 143 updated) changed since 2026-10-22; others were unchanged. Current employer postings: OFFERED 28, INDICATED 33, NOT_OFFERED 68, UNKNOWN 1,188. 134 earlier postings absent from these feeds keep only their India-remote assessment and remain published (no automatic closure).

## Phase 3 location market signal (D026)

2026-11-08. Adds `packages/core/src/market.ts`, a seventh migration (`location_market_assessments`), a separate `market` wire field and `market` filter, dashboard market filter, card badge and evidence section, and `pnpm ingest --reassess`.

- Derivation: 361 distinct stored location strings were reviewed. A dry run over 1,451 stored employer postings: EUROPE 1,020, OTHER 346, INDIA 70, INDIA+EUROPE 2, EUROPE+OTHER 11, unknown 2 ("Worldwide"). Descriptive counts on the derivation set, not accuracy.
- `npm run build`, `npm run typecheck`, `npm run lint`: passed.
- `npm test`: **197 tests in 8 files passed**, including 21 market cases (India/UK/Europe/other places, diacritics and upper case, multi-country postings, ambiguous names and state/province codes, Remote/Worldwide/missing locations unknown, Europe-only regions, Lever country codes, defensive Ashby address reading) and dashboard URL/label cases.
- `npm run test:integration`: **66 PostgreSQL tests in 8 files passed**, including unassessed postings counting as unknown, idempotent offline reassessment without new versions, per-market filtering with a multi-country posting in each market, 400 on invalid values, and database constraints on market vocabulary and country codes.
- `npm run test:ui`: **16 desktop/mobile browser tests passed**, including the market filter and evidence section; no horizontal overflow on mobile.
- `npm run db:migrate` applied the migration; `node apps/ingest/dist/main.js --reassess` covered 1,464 current snapshots and added 1,611 assessments (one market each, plus sponsorship for 147 earlier snapshots that lacked it). Stored employer postings now match the dry run above.

## Backlog P0 fixes (2026-11-08)

Items from [BACKLOG](BACKLOG.md) P0.

- #1 `location-market-v2`: explicit country/state context constrains city matches per listed place. `npm test`: 203 passed (incl. 6 new context cases); market integration tests passed; lint and typecheck passed. Re-running the classifier over the 1,451 stored employer postings changed no market; `--reassess` added a v2 row per current snapshot.
- #2–#6: sponsorship UNKNOWN labelled by reason (conflicting, location-scoped, relocation-only, not stated); cards show market always and India-remote/sponsorship only when informative; the Guide's sample-data link fixed (it used the retired `mode=FIXTURE` URL, which the dashboard rejects); `workplace` accepts comma-separated sets with "or unspecified" dashboard options; `/ready` requires every shipped migration; ROADMAP reconciled. `npm run build`, `npm run typecheck`, `npm run lint` passed; `npm test`: 210 passed; `npm run test:integration`: 70 passed (incl. readiness failing when the latest migration record is removed, and workplace sets). Live API on the dev database: `/ready` ready; real postings with `workplace=REMOTE` 84, with `REMOTE,UNKNOWN` 1,012. `npm run test:ui`: run afterwards, see below.

## Backlog P1 #7–#8: observation state and change recency (D027)

2026-11-08. Read-time `observation.state`, `revision`, `contentChangedAt`, `listing`/`firstSeenSince`/`changedSince` filters, per-source `notSeenCount`; dashboard Listing filter (default all), not-seen badge and detail note, cards labelled "First seen"/"Updated" instead of "Observed", "New or changed" windows replacing "Last observed", sources showing not-seen counts.

- `npm run build`, `npm run typecheck`, `npm run lint` passed. `npm test`: 214 passed. `npm run test:integration`: 76 passed, including complete runs marking absence without closing, a later partial run restoring what it saw but never establishing absence, sources without a complete run staying NO_COMPLETE_COLLECTION, listing filters and counts, and new/changed windows.
- Live API on the dev database: 1,451 real postings; NOT_SEEN 134 (Grafana Labs 59, Wolt 59, Razorpay 16), CURRENT 1,317 — matching the independent review. First seen since 2026-11-01: 1,080 (UK/Europe feeds first collected 2026-11-07).
- `npm run test:ui`: run afterwards, see below.

## Backlog P1 #9–#11: daily collection, backups and scheduling (D028)

2026-11-08. Adds `apps/ingest/src/collect-all.ts` (`ingest --all`), `scripts/backup-db.mjs`, `scripts/daily.mjs`, `scripts/register-daily-task.ps1` and npm aliases `collect:all`, `db:backup`, `daily`.

- `npm run test:integration`: collect-all tests (fictional pages replayed as live, no network) cover skipping provider demos, continuing past a failed source, and a FEED_SHRANK warning without closing postings.
- `node scripts/backup-db.mjs --verify`: 5.8 MB dump; restored into a scratch database with 1,464 postings; scratch database removed.
- `node scripts/daily.mjs` (real, GET-only): exit 0 in under 2 minutes; backup written; all 20 employer feeds SUCCEEDED; Wolt 1 updated, others unchanged; reassessment added 0; no warnings.
- Not run: registering the scheduled task (left to the owner, as it changes the machine).
- `npm run test:ui` after the owner stopped the dev servers: **22 desktop/mobile browser tests passed** (1.6 min), covering P0 and P1 additions: informative-only card badges and the Guide sample link, "Remote or unspecified" workplace, market filter with v2, and not-seen postings marked but not hidden, with listing filter counts. The mobile screenshot shows no horizontal overflow.

## Midpoint Europe trial (2026-12-06)

- `npm run lint`, `npm run typecheck`, `npm test` (218 passed) and `npm run test:integration` (80 passed) verified the checkpoint. The trial integration case exercises a fictional live response, sample exclusion, idempotent preparation and writes, blind reads, origin rejection and final reveal.
- `npm run db:backup` wrote an 8,407,867-byte dump. `npm run db:migrate` applied the trial migration. Offline reassessment added 3,690 versioned assessments across 1,845 snapshots. The original revisions and detector rows remain available.
- `node apps/ingest/dist/evaluate.js` verified 40 frozen snapshot identities and texts. 5 India-remote and 4 sponsorship predictions changed; market and workplace changed on zero examples. The confirmed export was unavailable. These are deltas, with accuracy pending.
- `node apps/ingest/dist/prepare-trial.js` created a Europe comparison using the November 26 stored collection. Reading the trial confirmed 649 pool members, 20 distinct selected snapshots, zero decisions, and hidden ranks/reasons. Twenty employers had current records in the India yield report; 57 postings were India-located or explicitly India-remote, one had a target/stretch title.
- `npm run build` compiled the new route and passed Next's TypeScript stage, then returned exit 1 with a security advisory for installed Next.js 16.4.2. `npm run test:ui` prepared a fictional trial and started the API; Next dev returned the same advisory before Playwright could start. Desktop/mobile behavior and a complete production build are unverified. A framework upgrade needs its own compatibility check.
- 2026-12-07: `pnpm audit` listed seven moderate Next.js advisories for 16.0.0–16.4.4, all patched in 16.4.5. Next.js is pinned to 16.4.6, the latest 16.4 patch; the lockfile changed only Next.js and its SWC binaries. `npm run build` passed. `npm run test:ui` passed 23 desktop/mobile tests, including the fictional trial on desktop (the mobile run skips it by design). The same audit still lists transitive advisories outside Next.js: body-parser and multer through NestJS's Express adapter, cross-spawn and minimatch through ESLint, and glob through node-pg-migrate. None blocks a command; they are left for a dependency review.
- 2026-12-07: the midpoint work was committed in five parts (detectors, scorer, trial, docs, Next.js). The confirmed-label export was built from the review page's 40 confirmed labels and checked against all 40 seed postings and snapshots. `npm run metrics` with it scored seed and active detectors; counts are in LABELING.
- 2026-12-07: `npm run daily` backed up PostgreSQL (8,634,713 bytes) and collected 20 feeds with no warnings: 1,320 fetched, 196 new, 495 changed, 629 unchanged. Ingestion assessed new snapshots with the v2 detectors; the follow-up reassessment over 2,041 snapshots added nothing. Checkout.com (147 of 165), Intercom (122 of 130) and Tide (78 of 96) again reported most postings as changed.
- 2026-12-07, D035: the unreviewed trial (20 cards, 0 decisions) was replaced. `trial:prepare --replace-unreviewed` built the new trial from 704 Europe-destination postings: 45 matching postings, 12 duplicate copies collapsed, 33 roles, 16 cards, 4 roles in both lists. A second run, made to read the India report, replaced that trial again with the same 16 unreviewed cards in a new shuffle. The India report found 43 India-located or India-remote postings across 20 employers and no target or stretch title: their engineering titles are management, mobile, security or data roles. `npm run lint`, `npm run typecheck`, `npm test` (222 passed), `npm run test:integration` (81 passed, including replacement that never removes a decided trial), `npm run build` and `npm run test:ui` (23 passed, 1 desktop-only skip) passed after the change. An unknown `trial:prepare` argument exits 2 without touching the database.
- 2026-12-07, matcher v3 (mobile, iOS and Android titles excluded): none of the 18 stored mobile engineering titles passed v2's role filter. A v3 dry run reproduced the prepared trial's 16 cards and both lists' ranks exactly, so that trial (0 decisions) was kept. `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` passed after the change.
- 2026-12-07, matcher v4 (role words, not team or product names, decide mobile and management exclusions): v3 and v4 gave the same result on all 1,646 stored employer titles, and a v4 dry run reproduced the prepared trial exactly. `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` passed.
- 2026-12-07, D036 trial card facts: `npm run lint`, `npm run typecheck`, `npm test` (226 passed, including salary, language and facts rules on fictional text) and `npm run test:integration` (81 passed; facts stored, returned while ranks are hidden, and NULL for items without facts) passed. `npm run db:backup` wrote 10,496,108 bytes, then `npm run db:migrate` applied the facts column. The owner chose to restart, so the 3 decisions on the running trial were cleared, and `trial:prepare --replace-unreviewed` rebuilt it. The new trial has 16 cards and 0 decisions, every card has facts, and membership and ranks equal a fresh dry run. Coverage across the 16 cards: posting date 11, known work model 9, stated sponsorship 2, salary lines 3, language lines 0. The running dev API and UI served the facts; desktop and mobile screenshots showed the panel and the pinned decision buttons. `npm run build` passed. `npm run test:ui` could not start its own Next.js dev server while the owner's ran in the same folder, so the same Playwright suite ran once with a temporary config serving the production build on the test ports: 23 passed and 1 skipped (the mobile trial skip), including the facts panel check.
- 2026-12-07, Europe trial result (counts only): the owner judged all 16 cards. Profile order: 9 of 10 useful (6 Save, 3 Needs verification, 1 Dismiss). Newest first: 10 of 10 useful (9 Save, 1 Needs verification). The 4 shared roles: 3 Save, 1 Needs verification. All cards: 15 of 16 useful, 300 seconds of visible review time, median about 17 seconds a card. The number of profile skills a card named did not separate the decisions: saved cards named 0 to 6, the dismissed card 4, the cards needing verification 2 to 4. Sponsorship was UNKNOWN on 14 of 16 cards; both OFFERED cards were saved. Not measured: the 17 pool roles outside both top tens, and roles the filter excluded.
- 2026-12-07, D037 Europe matches: `npm run lint`, `npm run typecheck`, `npm test` (228 passed, adding the uncapped newest-first list and one-pass skill matching) and `npm run test:integration` (82 passed; profile missing, draft and ready states, loopback-only reads, Origin and marker checks on writes, a revision from another posting refused, trial judgement shown until a view decision, Save, Dismiss and Undo kept as append-only rows) passed. `npm run build` passed. The Playwright suite ran with a temporary config serving the production build, because the owner's dev server held the web folder: 25 passed and 1 skipped, including the new page on desktop and mobile. Fixture sources are not live, so the permanent page test covers the empty state. A separate throwaway run replayed one fictional fixture as a live feed in its own test schema and clicked Save, then Undo, in Chrome; it passed and stored two rows (SAVE, then an undo). `npm run db:backup` wrote 10,497,339 bytes before `npm run db:migrate` added `posting_reviews`. On real data the API returned 36 roles (712 Europe-destination postings, 13 copies merged): 20 to review, and 12 Saved, 3 Needs verification and 1 Dismissed carried from the trial. Coverage: posting date 27, salary lines 8, language lines 1, stated sponsorship 4. Requests took about 0.5 seconds; profiling found per-skill normalization of each description, and normalizing once per call cut the list and facts steps from about 200 and 150 ms to about 40 ms each; a fresh API process then answered in 0.18 to 0.27 seconds. Desktop and mobile screenshots of the running app showed the page.
- 2026-12-07, D038 UK sponsor licence: `npm run lint`, `npm run typecheck`, `npm test` (233 passed; register CSV parsing with quoted names and malformed rows, asset-host-only attachment selection, no redirects, size limit, and the licence states for UK and non-UK roles) and `npm run test:integration` (83 passed; one stored copy per file, newly mapped names added to a stored file, last-listed date after a later register drops a name, and the API showing no line for non-UK roles, a listed licence beside an unstated posting statement, and no mapping for a broken file) passed. `npm run build` passed. The Playwright suite ran on the production build as for D037: 25 passed, 1 skipped. `npm run db:backup` wrote 10,501,452 bytes before `npm run db:migrate` added the two register tables. `npm run sponsors:refresh` downloaded the 2026-12-04 register: 142,600 rows, 0 malformed, all 21 mapped names listed, 32 rows stored. A second run found the same file and stored nothing. The running API showed a listed licence on all 27 Europe matches with a UK location and none on the other 9; 23 of the 27 postings state nothing about sponsorship. Desktop and mobile screenshots showed the licence line.
- 2026-12-15, D039 sponsorship outlook: `npm run lint`, `npm run typecheck` (after `npm run build`, since the web app reads the built contracts), `npm test` (234 passed; refusal wins over a licence, an offer from an unlisted employer is a conflict, a licence with a silent posting is "licensed", no register answer stays unknown, and the unconfirmed-mapping flag) and `npm run test:integration` (83 passed; the API returns UNKNOWN for a non-UK role and LICENSED with the proposed-mapping flag once a fictional register lists the employer) passed. `npm run test:ui`: 25 passed, 1 skipped. No migration. On real data the API returned 36 Europe matches: 23 licensed UK sponsor, 4 sponsors visas, 9 unknown; all 27 UK roles carry the proposed-mapping flag until the owner confirms the register names. A desktop screenshot of a real card in Chrome showed the tag under the title. Mobile layout and the conflict, refusal and not-licensed tags were not seen on real data, as no current match has them.
- Review time measures visible time on the final visit to each card. With up to 20 judged union members, pooled recall at ten is measurable. Full-corpus recall, recall at 25, follow-up completion, independently measured per-list session time and India shortlist quality remain unevaluated.

## Limits of the evidence

2026-10-22 Phase 3A research: eight-employer coverage matrix added in EMPLOYER_COVERAGE.md, with unresolved integrations recorded rather than guessed. Bounded read-only GETs to the employer-linked Greenhouse feeds returned Grafana 143/143 records (2,239,464 bytes), Razorpay 26/26 (378,269 bytes), and Wolt 202/202 (2,394,562 bytes). No database import, raw posting artifact, new dependency or application change in this research increment. Diff whitespace checks passed; application checks were not rerun for these research documents. Scheduler/ranking behavior remains unimplemented.

2026-10-22 planning update: daily cadence and repeat/coverage requirements are recorded in ROADMAP, DECISIONS (D019) and PHASE_3_HANDOVER. Reviewed existing persistence and ingestion code plus integration test cases for exact identity, unchanged observations, snapshots and page-limit outcomes. No application code, database contents or active schedules changed. Build, lint, typecheck, unit, PostgreSQL integration and browser suites were not rerun for this documentation-only update; the earlier pass counts remain historical. No daily scheduler, briefing-history behavior or completeness guarantee is verified by this update.

Windows/Node 24.3.0 and PostgreSQL 18.6 were exercised. Linux/macOS, API/worker container images, CI, authentication, broad employer coverage, and geography precision/recall on a labeled real-job corpus were not tested. The narrow classifier is a versioned source-text signal, not an overall eligibility or visa assessment. No automatic closure or fuzzy merges were implemented; Phase 3 work beyond the documented provider/coverage and private-configuration increments remains pending.
