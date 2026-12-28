# Career Radar

Local-first engineering job-search intelligence. Collect published jobs from Lever, Greenhouse and Ashby, preserve posting history in PostgreSQL, and browse them in a local dashboard with geography evidence and source status. No paid AI provider is required.

## Prerequisites

- Node.js 24 (local verification starts with 24.3.0; prefer a patched 24.x release).
- npm (included with Node). The npm commands bootstrap pinned pnpm 12.14.0 internally; no global pnpm installation is required.
- Docker Desktop running with Linux containers and Docker Compose.

## Local setup (PowerShell)

```powershell
if (-not (Test-Path -LiteralPath .env)) { Copy-Item .env.example .env }
npm run setup
npm run db:start
npm run db:migrate
npm run demo
```

Start the backend and frontend in separate terminals, both from the repository root:

```powershell
# Terminal 1: API at http://127.0.0.1:3001
npm run backend
```

```powershell
# Terminal 2: dashboard at http://127.0.0.1:3000
npm run frontend
```

Both reload on code changes. `npm run backend` builds once, then recompiles `contracts`, `database` and `api` with `tsc --watch` and restarts the API with Node's `--watch` (about two seconds after a save). Use `npm run backend:once` for a single non-watching run. `npm run frontend` uses Next's dev server for `apps/web`; changes to shared `packages/contracts` still need a frontend restart. Only one Next dev server can run per app directory, so stop your own frontend before `npm run test:ui`.

The dashboard shows stored jobs, title/location/workplace/dataset/observation-date filters, pagination, posting details, geography evidence, version history and source health. On narrow screens, **Back to results** returns to the selected job with your filters intact. **Refresh** reloads stored data. Collection remains an explicit CLI command. The dashboard opens on **Real employer jobs**; choose **Demo data** for samples and provider demos, or **All stored data**. **Clear filters** keeps the current dataset and page size. **Reset to employer jobs** restores the defaults. The totals follow the same choice. **Sources** lists every source in one table: search by company, show only those that need attention, or sort by a column heading. Choose a company to see its jobs. Each source has a stored purpose: **Employer feed**, **Company discovery**, **Provider demo** or **Sample data**. Company discovery appears only under **All stored data**.

`npm run demo` imports three fictional postings from [baseline.json](fixtures/lever/baseline.json), simulating two Lever response pages without a network request. Repeating it reports three unchanged postings without duplicates. It is optional when using real employer sources. Baseline observation dates are fixed; a narrow observation-date filter may hide these samples.

PostgreSQL binds only to 127.0.0.1:54329. Compose uses disposable local credentials from .env.example. Never reuse these credentials for a shared or deployed system. JavaScript runs on the host; API/worker containers and Redis are deferred. If you change PostgreSQL credentials/port, update DATABASE_URL and TEST_DATABASE_URL to match. Stop each server with Ctrl+C; `docker compose stop` preserves PostgreSQL data. Setup requires network access for packages and the container image; installed fixture replay and tests make no ATS/LLM requests.

The frontend reads the API on the server using a private loopback origin, defaulting to API_PORT or 3001. Set CAREER_RADAR_API_ORIGIN in .env if needed. No browser CORS configuration or public database URL is needed. The frontend dev port defaults to 3000 (override with the process PORT environment variable).

## Europe shortlist trial

Run `npm run db:migrate` and `npm run trial:prepare` with the reviewed private profile and v1 selection manifest in place. Preparation uses current stored employer snapshots and resumes an unfinished trial. After a fresh collection, `npm run trial:prepare -- --replace-unreviewed` replaces a trial that has no decision yet; a trial with any decision is kept. Both lists draw from the same matching Europe roles: the profile shortlist, and the same roles newest first by posting date. Per-country copies of one role appear once. The terminal reports India employer coverage counts. Open `/trial` (linked from Jobs abroad, under How jobs are chosen) to review up to twenty shuffled roles, the union of two lists of up to ten each. Each card shows the same key facts drawn from the posting by fixed rules (country, work model, posting date, sponsorship sentence, profile skills named, salary and language lines) above the full text. Choose Save, Needs verification or Dismiss. Each first judgment is final within the blind comparison. A completed trial reveals the orderings, profile-match reasons, useful roles in the judged pool and time spent viewing each list’s cards. Refreshing an unfinished card restarts that card’s visible-time estimate.

**Jobs abroad** (`/europe`, D037), in the dashboard navigation, lists every stored employer role that passes the Europe filter: a destination in the reviewed private profile, a matching title and no refusal of sponsorship. Roles are grouped under a heading for each company, companies with the newest roles first; a company with one role is named beside it. Copies of the same job (same title and description) are merged. Untick **Group by company** for one list with the newest first. Sort by **Company**, **Visa** or **Posted**, choose a country, or filter by what is known about visas. Select a role and use **↑** or **↓** in the list to move between roles. The URL keeps the selection, order and filters. The visa label is green when support is stated or the employer's licence is confirmed, amber when something needs checking, and plain when the posting says nothing. **Where these facts come from** shows the quotes and register entry. Decision buttons stay in view, and a decision in **To review** names the job and offers Undo until you choose another job, list or filter. Save, Verify later, Dismiss and Undo are recorded per posting in an append-only table; trial judgements show until replaced. The page needs `.local/search-profile.json` marked reviewed, or a path in `CAREER_RADAR_PROFILE`. It is served to loopback only and is not ranked by profile fit.

**India jobs** (`/india`, D043) is the same screen for jobs you can do from India: a title from the profile, and either a location in India or a posting that clearly says people in India can do the job remotely. Remote jobs that don't say so are left out. Filter by city or **Remote**. Visa details are left out, and two openings with the same title are both listed. A decision belongs to the posting, so it shows in both lists. For every job in India whatever its title, open **How jobs are chosen** and follow the link.

UK roles on Jobs abroad also show the employer's entry on the GOV.UK register of licensed sponsors (D038). Run `npm run sponsors:refresh` (also part of `npm run daily`) to download the current register; it keeps only rows for the employer names in `config/uk-sponsor-register.json`, which maps each tracked employer to its exact register entries. A licence is shown beside the posting's own sponsorship statement and never replaces it. When adding an employer source, add its register names to the mapping.

The same local API now serves `GET /trial` and accepts a loopback-only review write from the dashboard's server action. PostgreSQL backups include trial decisions. Review history can be reopened with `/trial?id=<trial-uuid>`. The browser reads the frozen source text even if the posting later changes.

Run `npm run metrics` to verify the 40 evaluation snapshots and count prediction changes. With a confirmed export, `npm run metrics -- .local/labels/confirmed-v1.json` also scores original and active predictions. See [label input and scoring](docs/LABELING.md).

## Query the API (second PowerShell terminal)

```powershell
Invoke-RestMethod 'http://127.0.0.1:3001/health'
Invoke-RestMethod 'http://127.0.0.1:3001/ready'
$jobs = Invoke-RestMethod 'http://127.0.0.1:3001/jobs?mode=FIXTURE&limit=2&page=1'
$jobs.pagination
$jobs.data | Select-Object title, employer, lastSeenAt, eligibility
$jobId = $jobs.data[0].id
(Invoke-RestMethod "http://127.0.0.1:3001/jobs/$jobId").data.provenance
```

| Endpoint | Behavior |
| --- | --- |
| `GET /health` | Process liveness; works independently of database readiness. |
| `GET /ready` | Checks database access and that every migration shipped with the build is applied; returns 503 otherwise. |
| `GET /jobs` | List summaries; strict filters and bounded pagination; no raw descriptions in list responses. |
| `GET /sources` | Source-wide posting/remote counts, health, latest run state and completeness; includes sources with no runs. |
| `GET /jobs/:id` | Full description, source/run metadata, geography evidence, latest fetch provenance, current raw source payload, and metadata for up to 20 preserved versions. |

List filters: `title`, `source` (source UUID), `location` (primary or additional locations), `observedSince`, `firstSeenSince` and `changedSince` (ISO timestamps with timezone; changed includes new), `listing=CURRENT|NOT_SEEN`, `workplace=REMOTE|HYBRID|ON_SITE|UNKNOWN` (or a comma-separated set such as `REMOTE,UNKNOWN`), `mode=FIXTURE|LIVE`, `sponsorship=OFFERED|INDICATED|NOT_OFFERED|UNKNOWN`, `market=INDIA|EUROPE|OTHER|UNKNOWN`, and `dataset=REAL|DEMO` (REAL = employer feeds; DEMO = samples and provider demos; omitted = all). `GET /sources` accepts the same `dataset`. Pagination: `page` defaults to 1, `limit` to 20 (maximum 100). Filters combine with AND; title/location are literal case-insensitive substrings. Unknown or malformed parameters return 400.

Examples: `/jobs?title=Backend&workplace=REMOTE&mode=FIXTURE`, `/jobs?location=India`, `/jobs?observedSince=2026-10-20T00%3A00%3A00Z`. Freshness means last observed, not newly posted. Each posting also carries `revision`, `contentChangedAt` (when its current version was observed) and a derived `observation.state`: SEEN_IN_LATEST_COMPLETE, NOT_SEEN_IN_LATEST_COMPLETE (absent from its source's latest complete, successful collection; never closed automatically) or NO_COMPLETE_COLLECTION. `GET /sources` includes `notSeenCount`. The dashboard shows all stored postings by default, badges not-seen ones, and filters on new or changed windows instead of last observed. Lists return `{data, pagination}`; details return `{data}`; errors return `{error:{code,message,requestId,details?}}`. Each request receives an `X-Request-Id` header.

Eligibility labels apply only to the `INDIA_REMOTE` geography signal. `Remote` or relocation support alone stays `UNKNOWN`. Even an `ELIGIBLE` geography signal requires separate checks for work authorization, sponsorship, and other application requirements.

## Fixture changes and partial failures

After the baseline replay, `npm run ingest -- --fixture fixtures/lever/changed.json` changes one posting while retaining its previous version. `npm run ingest -- --fixture fixtures/lever/partial.json` saves its first page and deliberately fails the second, returning PARTIAL with a nonzero exit code. Missing postings stay open in either case. Replaying an older, different version after newer observations is rejected rather than replacing current content.

`npm run ingest -- --help` describes all arguments (build the ingestion workspace first with `npm run build` or `npm run demo`). The underlying CLI exit codes are 0 succeeded, 2 partial, 1 failed/input error, and 130 interrupted. pnpm can translate a child failure into exit 1; use `node apps/ingest/dist/main.js ...` when automation needs the exact CLI code. Fixture and live sources are isolated by mode.

## Live collection

```powershell
# Build after a fresh checkout or provider update, then apply pending migrations:
npm run build
npm run db:migrate
# Employer-linked public Greenhouse boards verified in the coverage pilot:
npm run ingest -- --provider greenhouse --site grafanalabs --employer "Grafana Labs"
npm run ingest -- --provider greenhouse --site wolt --employer "Wolt"
# Employer-linked Ashby boards verified in the UK/Europe study:
npm run ingest -- --provider ashby --site checkout.com --employer "Checkout.com"
# Existing Lever commands retain their default provider:
npm run ingest -- --site zopa --employer "Zopa" --region global
```

Use an independently verified employer board/site, not a guessed identifier. Lever supports `--region global|eu` and `--page-size 1..100`; Greenhouse and Ashby use only `global` (the API endpoint, not the hiring country), and reject `--page-size` because each documented job list is a full-board response. Only Ashby board names may contain single dots. These boards are added by hand; [company discovery](#company-discovery) is separate. See the [coverage study](docs/EMPLOYER_COVERAGE.md) for verified boards and unresolved gaps.

Requests are GET-only with fixed provider hosts, 250 ms pacing, a 10-second timeout per attempt, an 8 MiB response limit, at most three attempts, and at most 100 Lever pages. Long Retry-After values stop collection instead of retrying early. A full Lever page at the page cap is incomplete. Greenhouse validates its jobs envelope against `meta.total` and duplicate posting IDs; a mismatch is explicitly incomplete, with accepted records preserved. Byte/record caps and malformed responses are errors, never successful empty feeds. No application submission endpoint is implemented.

Greenhouse posting IDs are independent of internal job IDs. Supplied `first_published` and `updated_at` remain separate; missing dates stay unknown. Its adapter does not infer country, work model or employment type from title/location text, so those normalized attributes remain UNKNOWN/null. In particular, a `workplace=REMOTE` filter excludes every Greenhouse record; use `workplace=REMOTE,UNKNOWN` ("Remote or unspecified" in the dashboard) to keep them. Review the preserved text and narrow geography evidence separately.

Ashby job IDs identify postings. Its `publishedAt` is the latest publication, so it is stored as the source-updated time and the original posting date stays unknown. Ashby-supplied workplace (`OnSite`/`Hybrid`/`Remote`) and employment type are mapped; country stays null because Ashby supplies country names, and the structured address and any published compensation remain in the raw snapshot. Unlisted (direct-link-only) jobs are skipped.

Each stored posting version also gets an independent **Europe sponsorship statement** signal (`europe-sponsorship-v2`), separate from the India-remote signal. It recognizes a small set of complete statements: OFFERED ("We can sponsor visas"), INDICATED (visa support within a relocation package), NOT_OFFERED (explicit no sponsorship, or an existing right to work required) and UNKNOWN (no statement, conflicting or destination-scoped statements, or relocation help without a visa statement). It quotes the exact passages. It does not establish a legal visa route, an employer licence, salary thresholds or willingness to hire from India. Reobserving a posting adds a newly introduced context to its current version without creating a new version.

A third independent signal, the **location market** (`location-market-v2`), records where the source places the role: India, UK & Europe (EU, EEA, Switzerland, the UK and other states wholly in Europe), Other abroad, or unknown. It reads the posted location and every listed location, Lever's country code and Ashby's structured address country. It matches only unambiguous country and city names, US states and Canadian provinces, and trailing codes such as "(GB)". An explicit country or state within the same listed place decides which city is meant: "London, Canada" is Canada, not the UK. A posting listing several countries belongs to each market. "Remote", "Worldwide" and unrecognized places stay unknown. It is not the India-remote signal: an India market means the role is located in India, not that it can be done remotely from India.

`pnpm ingest --reassess` adds newly introduced signal contexts or classifier versions to every stored current posting version offline (no source requests, no new versions); it is idempotent.

Open **Sources**, choose the employer, and use **Browse postings** for an exact-source view. LIVE means network collection, not a guarantee of vacancy authenticity or eligibility; purpose, not mode, separates real employer data from demonstrations. Fixture sources are always sample data. New live sources default to employer feeds; mark a provider demonstration explicitly with `--purpose provider-demo`. An existing source is never silently reclassified: a conflicting `--purpose` fails with `SOURCE_PURPOSE_MISMATCH`, and omitting it keeps the stored purpose. Optional provider demonstration: `npm run ingest -- --site leverdemo --employer "Lever Demo" --max-pages 1 --page-size 10 --purpose provider-demo` intentionally reports PARTIAL when its page is full.

The fictional [Greenhouse fixture](fixtures/greenhouse/baseline.json) is available with `npm run ingest -- --fixture fixtures/greenhouse/baseline.json`. Europe matches uses the reviewed profile and lists roles newest first. India jobs works the same way. The daily briefing remains open.

The [India coverage study](docs/INDIA_COVERAGE.md) explains the [employer list](docs/INDIA_EMPLOYERS.csv), which tracks leads separately from active sources. Editing that list does not change collection. The [UK sponsor review](docs/UK_SPONSOR_REVIEW.md) documents confirmed mappings and unresolved hiring entities.

To measure India coverage, start PostgreSQL and run `npm run coverage:india` with a reviewed local profile (`.local/search-profile.json` or `CAREER_RADAR_PROFILE`). The command builds the ingestion workspace and reads stored postings. It needs no label manifest and never prepares a trial. The JSON summary gives totals, counts by provider/region/site, last successful run and warnings. `INCOMPLETE` means the latest run has no complete success, so any counts reflect the available observations. `EMPTY_POOL` flags a successful feed with no current published postings. A feed with no successful run has null counts. Title hits are for coverage research. They do not establish eligibility.

### Company discovery

`npm run digest`, run about once a week, looks for companies you may not know (D040). It collects software job ads for all of Sweden from the Swedish Public Employment Service's public API and the two newest Hacker News "Who is hiring?" threads. It also finds companies' own career sites hosted by Teamtailor, through all current Swedish job ads, and reads the software jobs listed there. It links everything to companies by organisation number, web domain or job board, then writes the openings not reported before to `.local/digests` (private, Git-ignored). Sweden comes first. Each company has a one-line reason, and every statement about sponsorship or company health is a quote with a link. Consultancies, recruiters and public bodies come last, and the end of the file counts what was left out and why. It needs `.local/search-profile.json`, or a path in `CAREER_RADAR_PROFILE`. Add `-- --stored` to skip collecting. `npm run discover` only collects.

Discovery is separate from `npm run daily`, and its postings never reach Europe matches, trials or India coverage. Run `npm run db:migrate` once first. Both commands print one JSON summary: each source's counters and errors, how many career sites were read, refused (by name) or failed, comments that were not hiring posts (`notHiringPosts`), companies created, postings without a usable identifier (`unidentified`), doubtful domains (`conflicts`), and openings that repeat a tracked feed or another ad (`repeats`). A repeated run adds only what changed. Exit codes match the ingestion CLI, with 2 when a source failed or was partial; the digest is still written and says so. Emails, phone numbers and personal LinkedIn addresses are removed before storage. The fictional fixtures for [JobTech](fixtures/jobtech/baseline.json) and [Hacker News](fixtures/hackernews/baseline.json) follow the recorded shapes, as does the one for [Teamtailor](fixtures/teamtailor/baseline.json).

`npm run site:add -- careers.example.com` adds one company's Teamtailor career site by hand, for a company with no public ad. Use the address the browser ends up on, because redirects are not followed. Sites are read only if DNS shows that Teamtailor hosts them and their robots.txt allows it.

### Daily collection, backups and scheduling

- `npm run collect:all` collects every stored live employer source one after another (provider demos and samples are skipped), then reassesses. It prints one JSON summary and exits 2 when any feed failed, was partial, or sharply shrank (a successful feed returning under half its previous successful size, from at least 10). One failing feed never stops the others; nothing is closed.
- `npm run db:backup` writes a custom-format dump to `.local/backups` (Git-ignored) and keeps the newest 14; add `-- --verify` to restore it into a scratch database and count postings. Backups stay on the same disk; copy them elsewhere for protection against disk loss. To restore (replaces current data; stop the backend first): `docker compose exec -T postgres pg_restore -U career_radar -d career_radar --clean --if-exists < .local/backups/<file>.dump`.
- `npm run daily` starts the database, backs it up, runs the collection, then refreshes the UK sponsor register (a failed register download keeps the last good one); it logs to `.local/logs/daily-<date>.log` and uses the already built `apps/ingest/dist`, so run `npm run build` after code changes.
- Collection currently runs on demand: run `npm run daily` whenever you want fresh data. The scheduled task below is optional and not registered.
- `powershell -ExecutionPolicy Bypass -File scripts/register-daily-task.ps1` registers a per-user Windows scheduled task (`CareerRadarDaily`) running the daily script at 07:00 local time; missed runs start when the PC is next available. It needs the PC on, you signed in, and Docker Desktop able to start. Remove it with `Unregister-ScheduledTask -TaskName CareerRadarDaily -Confirm:$false`.

## Checks

```powershell
npm run build
npm run typecheck
npm run lint
npm test
$testDbExists = docker compose exec -T postgres psql -U career_radar -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='career_radar_test'"
if ($testDbExists -ne '1') { docker compose exec -T postgres createdb -U career_radar career_radar_test }
npm run test:integration
npm run test:ui
```

To test desktop Chrome only, use `npm run test:ui -- --project=desktop`. After a production build, run `node scripts/test-review-reader.mjs` for the populated desktop queue. It requires port 3290 and uses a temporary local API with fictional matches and in-memory decisions.

TEST_DATABASE_URL must name a dedicated database ending in `_test`. Tests create and remove only random schemas within that database. The defaults use `career_radar_test`, separate from the working database. Unit tests cover mapping, fetch bounds, offline fixtures, ambiguous geography and UI query parsing. Integration tests exercise real migrations, concurrent idempotency, history, rollback, partial/failed crawls, and API contracts. UI tests require installed Google Chrome, start isolated servers on 3100/3101, and exercise desktop/mobile flows against a generated test schema. Screenshots and traces are ignored under test-results. [Verification evidence](docs/VERIFICATION.md) records exact results and a fresh-source setup check.

## Current limits

A validated private search configuration can be kept in `.local/search-profile.json` (ignored by Git). Run `npm run profile:validate`; see [profile layout and flow](docs/SEARCH_PROFILE.md) and the [fictional example](fixtures/profiles/example.json). It shares candidate/skills/roles across both tracks and keeps location/employment requirements separate. Schema version 2 adds languages, UK/Ireland and other relocation countries, sponsorship-evidence dimensions and flexible relocation pay guides. Jobs abroad, India jobs, the trial and the discovery digest read its roles, skills and destinations. Collection does not use it.

- No ranking by profile fit, embeddings, LLMs, resume generation, email, applications, deployment, hosted scheduler, or ATS connectors beyond Lever, Greenhouse and Ashby. Company discovery reads two public APIs and Teamtailor career sites, and writes a file; it has no page. Collection runs on demand; an optional local Windows task can schedule it.
- Geography rules recognize a small whitelist of explicit statements. Most real descriptions can remain UNKNOWN; no real-job precision/recall benchmark is claimed.
- No fuzzy cross-source merging or automatic closure. A posting absent from its source's latest complete collection is marked "Not seen in latest collection" but stays PUBLISHED.
- Offset pagination is internally consistent per response; separate pages can shift during ingestion.
- Abrupt termination can leave a RUNNING run until the next run for that source marks it ABORTED. Unfinalized counters can underreport committed records.
- History is append-only through the repository, with no claim of protection from local database administrators. The detail endpoint caps history metadata at 20 versions; older versions remain in PostgreSQL.
- The API binds only to loopback and has no authentication. Shared hosting requires a separate security review.

## Project map

- `apps/api`: NestJS HTTP entry point.
- `apps/web`: Next.js dashboard; server-side API reads and URL-based browsing state.
- `apps/ingest`: fixture/live CLI entry point.
- `packages/contracts`: shared domain and boundary contracts.
- `packages/core`: adapter, normalization, geography assessment and ingestion coordination.
- `packages/database`: SQL repositories and migrations.
- `fixtures/lever`, `fixtures/greenhouse`, `fixtures/ashby`, `fixtures/jobtech`, `fixtures/hackernews`, `fixtures/teamtailor`: fictional, network-independent source data.
- `docs`: [system design](docs/SYSTEM_DESIGN.md) (start here), [architecture](docs/ARCHITECTURE.md), [decisions](docs/DECISIONS.md), [roadmap](docs/ROADMAP.md), [research](docs/OPEN_SOURCE_RESEARCH.md), [verification](docs/VERIFICATION.md).

See verification and roadmap for completion evidence and the next review. The [Phase 3 handover](docs/PHASE_3_HANDOVER.md) covers real-employer coverage, profile requirements, evaluation and ranking proposals for the next implementation session. Original code is MIT licensed; research inputs are not imported dependencies. Implementation subtasks have incremental Git commits. Nothing is deployed.
