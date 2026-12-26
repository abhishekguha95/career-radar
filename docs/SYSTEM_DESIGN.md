# System design

Career Radar copies job postings from sources it doesn't control into one PostgreSQL database, keeps their history, and shows the few that fit your profile.

This describes the app as built on 27 December 2026, checked against the code and the live database. If it disagrees with the code, trust the code and fix this file. "You" is the person running the app.

- [The app in two minutes](#the-app-in-two-minutes)
- [High-level design](#high-level-design)
- [Data model](#data-model)
- [Jobs and commands](#jobs-and-commands)
- [Ingestion in detail](#ingestion-in-detail)
- [Sources and rules](#sources-and-rules)
- [Company discovery and the digest](#company-discovery-and-the-digest)
- [The read path and matching](#the-read-path-and-matching)
- [HTTP API](#http-api)
- [The web app](#the-web-app)
- [Failure, concurrency and safety](#failure-concurrency-and-safety)
- [One job, from feed to Save](#one-job-from-feed-to-save)
- [Design decisions and what they cost](#design-decisions-and-what-they-cost)
- [Poke holes](#poke-holes)

## The app in two minutes

```mermaid
flowchart TB
  feeds["Employer feeds<br/>Lever, Greenhouse, Ashby"] -->|HTTPS GET| daily
  register["GOV.UK sponsor register"] -->|HTTPS GET| daily
  found["Discovery sources<br/>Swedish job ads, Hacker News, career sites"] -->|HTTPS GET| digest
  daily["npm run daily<br/>back up, collect, run rules, refresh register"] --> db
  digest["npm run digest<br/>collect, link companies, write a private file"] --> db
  db[("PostgreSQL<br/>18 tables, the only shared state")]
  db <-->|"SQL reads, and your decisions"| api["API, port 3001<br/>works out matches on every request"]
  api <--> web["Web, port 3000<br/>never opens the database"]
  web <--> browser["Your browser"]
```

A command copies postings into PostgreSQL. The API reads them back, applies your profile, and the web app shows the result. Five facts explain most of its behaviour:

- **Nothing runs by itself.** There is no scheduler, queue or background worker. Data is as fresh as the last command you ran, and Refresh in the browser only re-reads the database.
- **Matches are not stored.** Jobs abroad and India jobs are worked out again on every page load, so a profile change shows at once.
- **Rule results are stored.** Sponsorship, location and India-remote rules run when a posting is saved. Each result keeps the sentence that led to it.
- **A job is never marked closed.** The app only knows whether the latest complete collection still contained it.
- **It is built for one person on one computer.** Every port listens on this machine only, and there is no login.

The chain to keep in mind: source → run → posting → version → rule result → match → decision.

Numbers here come from the live database on 27 December 2026 unless a line says otherwise. Each part ends with what it assumes. Those lines are the best place to push.

## High-level design

The app is one TypeScript repository that runs as two servers, a set of commands and one database. Apart from the web app calling the API, the programs only meet in PostgreSQL.

### What runs

| Program | Started by | Lives for | Writes to the database? |
| --- | --- | --- | --- |
| PostgreSQL 18, in Docker | `npm run db:start` | Until stopped | It is the database |
| API, port 3001 | `npm run backend` | Until stopped | Only your decisions |
| Web, port 3000 | `npm run frontend` | Until stopped | No. It calls the API |
| Commands in `apps/ingest` | You, or a script | One run | Yes, everything else |

### Where the code is

| Folder | Owns | May use |
| --- | --- | --- |
| [packages/contracts](../packages/contracts/src) | Shapes of data shared by every part, checked at run time with zod | Nothing else |
| [packages/core](../packages/core/src) | Source adapters, the ingestion loop, rules and matching. No SQL | contracts |
| [packages/database](../packages/database/src) | All SQL, transactions, locks and migrations | contracts |
| [apps/ingest](../apps/ingest/src) | The commands. Joins core to the database | all three packages |
| [apps/api](../apps/api/src/app.ts) | Five controllers in one file | all three packages |
| [apps/web](../apps/web/src) | Pages and the review screen | contracts only |

The key boundary is between core and database. Core describes the storage it needs as an interface, `IngestionStore`, and the database package fits it. So the ingestion loop can be tested without PostgreSQL, and a new source never touches SQL.

**This part assumes** that one shared database is enough coordination between programs, and that one person starts each command. Both hold for a single computer. Neither holds for a hosted version.

## Data model

Eighteen tables in five groups. The first two groups are the heart of the app: what was seen, and what the rules made of it.

| Group | Table | One row is | Rows |
| --- | --- | --- | --- |
| Collecting | `job_sources` | One feed: provider, region, site and mode | 181 |
| Collecting | `ingestion_runs` | One attempt to read a feed, with status, counts and up to 50 errors | 357 |
| Collecting | `job_postings` | The current state of one posting | 6,723 |
| Collecting | `job_snapshots` | One version of a posting: raw reply, cleaned-up job and where it came from | 8,576 |
| Collecting | `opportunities` | A vacancy that could one day group several postings. Today always one each | 6,723 |
| Rules | `eligibility_assessments` | One sponsorship or India-remote result for one version | 20,672 |
| Rules | `location_market_assessments` | The countries found for one version | 9,870 |
| Discovery | `companies` | One company | 697 |
| Discovery | `company_identifiers` | One proof of identity: organisation number, web domain or job board | 1,017 |
| Discovery | `company_postings` | A link from a posting to its company | 2,057 |
| Discovery | `career_sites` | One company career site and its last check | 1,102 |
| Discovery | `discovery_digests` | One digest, text included | 2 |
| Discovery | `discovery_digest_items` | A posting that has been reported, once ever | 409 |
| Sponsors | `sponsor_register_snapshots` | One downloaded edition of the UK register | 3 |
| Sponsors | `sponsor_register_entries` | A register row for an employer you follow | 107 |
| Decisions | `posting_reviews` | One click: Save, Verify later, Dismiss or undo | 20 |
| Decisions | `shortlist_trials` | The one-off blind test of the matcher | 1 |
| Decisions | `shortlist_trial_items` | One job in that test | 16 |

The database takes 153 MB, of which versions are 82 MB.

```mermaid
erDiagram
  job_sources ||--o{ ingestion_runs : "is read by"
  job_sources ||--o{ job_postings : publishes
  opportunities ||--o{ job_postings : groups
  job_postings ||--|{ job_snapshots : "has versions"
  ingestion_runs ||--o{ job_snapshots : stored
  job_snapshots ||--o{ eligibility_assessments : "judged by"
  job_snapshots ||--o{ location_market_assessments : "located by"
  job_postings ||--o{ posting_reviews : "decided in"
  job_snapshots ||--o{ posting_reviews : "version shown"
  companies ||--|{ company_identifiers : "proved by"
  companies ||--o{ company_postings : has
  job_postings ||--o| company_postings : "linked by"
  discovery_digests ||--o{ discovery_digest_items : reports
  job_postings ||--o| discovery_digest_items : "reported once"
```

### Rules the database itself enforces

- A feed is unique by provider, region, site and mode. Sample data (`FIXTURE`) can never overwrite real data (`LIVE`).
- A posting is unique by feed and the provider's own ID. This is the only thing that decides "same posting".
- A posting must point to a current version, and version numbers can't repeat.
- A rule result is unique by version, question and rule version. New rules add rows beside old ones.
- Swedish ads, Hacker News and career sites can only be stored as discovery sources.
- A posting can be in a digest once.

### Posting and version

`job_postings` is what the app reads. `job_snapshots` is what it can prove. A decision, a rule result or a label can point at the exact text it was based on, even after the employer edits the job.

**This part assumes** that a provider's ID keeps meaning the same job, that history is worth more than disk space, and that every version is kept forever. Nothing deletes old versions.

## Jobs and commands

Two commands matter week to week: `daily` for employers you follow, and `digest` for companies you don't know yet. They share the ingestion code but nothing else, and neither starts the other.

### npm run daily

The script is [scripts/daily.mjs](../scripts/daily.mjs). It runs four steps in order:

1. Start PostgreSQL and wait until it is ready. Stop if this fails.
2. Back up the database to `.local/backups` and keep the newest 14. Stop if this fails.
3. Collect all 32 employer feeds, one after another, then run any missing rules on stored postings.
4. Download the UK sponsor register. A failure keeps the last good copy.

Output goes to `.local/logs/daily-<date>.log`. The exit code is 0 for clean, 2 for "collected with warnings" and 1 for "could not run or a step failed". One bad feed never stops the others.

A run takes about 1 to 2.5 minutes. The script uses the last build, so after pulling new code you must run `npm run build` first. A Windows task that would run it at 07:00 exists as a script, but it isn't registered.

### npm run digest

The code is [apps/ingest/src/digest.ts](../apps/ingest/src/digest.ts).

1. Read your profile first. Without a valid one, nothing is collected.
2. Collect Swedish job ads and Hacker News threads, and look for new career sites, side by side.
3. Read the career sites that are due, five at a time.
4. Link postings to companies.
5. Choose openings not reported before, then save the digest text and its list of postings in one transaction.
6. Copy the text to `.local/digests`. If that file goes missing, the next run writes it again from the database.

`npm run digest -- --stored` skips collecting. This command doesn't make a backup.

### Everything else

| Command | What it does |
| --- | --- |
| `collect:all` | Step 3 of `daily` only |
| `ingest` | One feed. Also adds a feed, replays sample data, or re-runs rules with `--reassess` |
| `discover` | Steps 2 to 4 of `digest`, without writing one |
| `site:add` | Add a career site by hand |
| `sponsors:refresh` | Step 4 of `daily` only |
| `coverage:india` | Report how many followed feeds have matching India jobs |
| `metrics` | Score the rules against 40 hand-labelled postings |
| `trial:prepare` | Build a blind test of the matcher |
| `db:migrate`, `db:backup` | Update the schema, make a backup |

**This part assumes** that you will remember to run things. Between 8 November and 23 December, `daily` ran five times.

## Ingestion in detail

Every feed goes through the same loop, whatever its provider. The loop is [ingestion.ts](../packages/core/src/ingestion.ts) and the storage is [repository.ts](../packages/database/src/repository.ts). If you read only two files, read these.

### One run

1. Check the feed's settings and find or create its `job_sources` row.
2. Take the feed's lock without waiting. If another run holds it, stop with `SOURCE_BUSY`.
3. Mark any run left as `RUNNING` by a crash as `ABORTED`, then start a new run.
4. Fetch a page, up to 100 pages.
5. For each item: clean it into the common job shape, run the three rule sets, and save it in its own transaction.
6. When the source says there are no more pages, mark the run complete.
7. Save the run's status, counts and errors, set the feed's health, and release the lock.

An item that can't be cleaned up is counted as rejected and the loop continues. A database error stops the run, because the next item would probably fail too.

### Saving one posting

```mermaid
flowchart TD
  start["Open a transaction, lock the posting,<br/>check the run is still active"] --> seen{"Seen this ID<br/>in this feed before?"}
  seen -->|no| created["Created<br/>add opportunity, posting and version 1"]
  seen -->|yes| same{"Same content<br/>as stored?"}
  same -->|yes| unchanged["Unchanged<br/>update last seen, add no version"]
  same -->|no| older{"Fetched before the<br/>last sighting?"}
  older -->|yes| rejected["Rejected as stale<br/>roll back, the run carries on"]
  older -->|no| updated["Updated<br/>replace the posting, add the next version"]
  created --> commit["Save the rule results for this version, then commit"]
  unchanged --> commit
  updated --> commit
```

The fingerprint covers the raw reply, the cleaned-up job and the version of the cleaning code. So a change to an adapter's version gives every posting a new version, even if the employer changed nothing.

### How a run is judged

| Status | When | What the app may conclude |
| --- | --- | --- |
| `SUCCEEDED` | Read to the end with no errors | Postings missing from it are "not seen" |
| `PARTIAL` | Something saved, but an error or an early stop | Nothing about missing postings |
| `FAILED` | Nothing saved | Nothing about missing postings |
| `ABORTED` | Interrupted, or found unfinished later | Nothing about missing postings |

This is the app's most important rule. **A missing posting counts only after a complete, clean run.** Even then the app says "not seen", never "closed".

### Why a repeat or a crash is safe

- Running twice gives the same rows, because the feed plus the provider's ID decides whether a posting is new.
- A crash halfway keeps every posting already saved. The next run picks up the rest.
- The feed lock belongs to a database connection, so it disappears if the program dies.
- If a program loses its lock but keeps going, its run gets marked `ABORTED` when another run starts. Its next save is then refused, because each save checks that the run is still active.

**This part assumes** that a provider's "no more pages" is honest, that feeds are small enough to read in full every time, and that 100 pages is always enough.

## Sources and rules

An adapter knows one provider and has two jobs: fetch a page, and turn one item into the common job shape. Rules then read that shape. They never see which provider it came from.

### The six providers

| Provider | Used for | How it reads | Worth knowing |
| --- | --- | --- | --- |
| Lever | 6 employer feeds | 100 per page, until a page isn't full | Gives workplace, country and posting date |
| Greenhouse | 15 employer feeds | Whole board in one reply | Compares the count with the board's own total. Workplace and country stay unknown |
| Ashby | 11 employer feeds | Whole board in one reply | Skips unlisted jobs. No first posting date |
| JobTech | Discovery | Swedish software ads, 25 per page | Contact details are removed before storing |
| Hacker News | Discovery | The two newest "Who is hiring?" threads | One comment becomes one posting. User names are never requested |
| Teamtailor | Discovery | Each company's own `/jobs.json` | Software titles only, after a DNS check that the site really is Teamtailor |

### How it behaves on the internet

Most requests go through one client, [http.ts](../packages/core/src/http.ts):

- GET only, 250 ms before each request, and a 10-second limit.
- Replies over 8 MiB are refused. Two employers can't be followed today because of this.
- Three attempts at most, with growing waits, for network errors, timeouts, 429 and temporary 5xx replies.
- A `Retry-After` of up to 30 seconds is respected. A longer one ends the attempt.
- Redirects are never followed, and 401 or 403 is final.

Addresses are built from stored settings, not from text inside a posting. Career sites are the one exception, covered in the next part.

### The three rule sets

| Question | Possible answers | How it decides |
| --- | --- | --- |
| [Does it sponsor visas?](../packages/core/src/sponsorship.ts) | Offered, indicated, not offered, unknown | Whole-sentence patterns. "You must have the right to work in the UK" counts as not offered |
| [Which countries?](../packages/core/src/market.ts) | Any number of countries | Lists of countries and cities. A named country beats a city |
| [Can someone in India do it remotely?](../packages/core/src/eligibility.ts) | Eligible, not eligible, unknown | A few exact sentences, or the location "India (Remote)" |

No evidence means unknown, never no. For sponsorship and India-remote, contradicting evidence also means unknown. Every answer other than unknown keeps the words that led to it.

Each rule set has a version. To change a rule, raise its version and run `ingest --reassess`, which adds results for stored postings without fetching anything. The app reads only the version named in the code, so old results stay for comparison.

**This part assumes** that precise rules with many unknowns beat broader rules with mistakes. Of 4,523 employer postings, 4,372 have an unknown sponsorship answer.

## Company discovery and the digest

Discovery finds employers you haven't heard of. It uses the same ingestion loop, but its 2,187 postings never reach Jobs abroad or India jobs. Its only output is the digest file.

### Finding career sites

1. Read all current Swedish job ads and collect the web addresses in them.
2. Keep addresses that are on `teamtailor.com`, or whose DNS record points there.
3. Check each site's `robots.txt`, then read its job list. A site is due again after 20 hours.
4. Start storing a site's jobs once it lists a software job.

Of 1,102 known sites, 908 have been read and 145 of those list software jobs.

### Deciding that two postings share a company

Names are not trusted, because "Bolt" and "Bolt AB" may be different firms. Postings are grouped by exact identifiers, in this order:

1. Swedish organisation number.
2. Web domain.
3. Job board address.

An identifier belongs to one company only. If a new posting would join two companies already stored, they stay separate. A domain that doesn't look like the company's name is flagged, not dropped.

### Choosing what to report

The digest looks at place, job title, sponsorship words, company health and Swedish language. Each signal is strong, some, unknown or negative, and all but unknown carry a quote. Openings are sorted by those signals, and the file counts what was left out and why.

The chosen postings and the digest text are saved together. That is why an opening is never reported twice, even if writing the file fails.

**This part assumes** that Sweden is the right place to look first, that an exact identifier is safer than a similar name, and that a weekly file is something you will read. It also assumes discovery and following are separate activities. That last one deserves a hard look.

## The read path and matching

Matching happens inside the API on every request, in memory. The database only narrows the pool to postings you could still apply for. The rules are in [shortlist.ts](../packages/core/src/shortlist.ts).

| Step | Jobs left |
| --- | --- |
| Stored employer postings, 32 feeds since October | 4,523 |
| In the latest complete collection of their feed | 3,287 |
| In one of your destinations | 1,265 |
| Title fits, sponsorship not refused | 117 |
| After merging copies: what Jobs abroad shows | 99 |

Of the 1,265 jobs in your destinations, 121 have a title that fits. The sponsorship rule then removed none of them, and the Java and Kotlin rule removed four. So the title rules shape this list more than anything else.

### One request for Jobs abroad

1. Read your profile from `.local/search-profile.json`. If it's missing, invalid or not marked as reviewed, return that state and no jobs.
2. Load all current employer postings without their descriptions. More than 5,000 is an error.
3. Keep those that pass the place, title and sponsorship rules.
4. Load descriptions for the ones kept, and merge copies.
5. Add your latest decision for each job.
6. Work out the facts shown on the page: pay, language, skills and visa answer.
7. Sort by posting date, newest first. If the source gives no date, use the day the app first saw it.

This takes about 0.4 to 0.7 seconds and returns 614 KB. PostgreSQL accounts for a third to a half of it. The rest is text matching in Node.

### The two lists

| | Jobs abroad | India jobs |
| --- | --- | --- |
| Place | A country in your destination list | India, or a posting that says people in India can do it remotely |
| Title | Fits your target or stretch roles | Same |
| Sponsorship | Left out if refused | Ignored |
| Java or Kotlin in the title | Only if sponsorship is offered or indicated | Kept as a stretch |
| Copies | Merged if employer and title match and 70% of the text is shared | Never merged |
| Jobs today | 99 | 40 |

Titles naming junior, graduate, intern, frontend, full-stack, mobile, C#, C++ or .NET roles are left out. So are managers and sales. Staff, principal and lead titles, and Go titles, count as stretch.

### The visa answer

The posting's own words come first, then the UK register:

| The posting says | Employer on the UK register | Shown as |
| --- | --- | --- |
| Offered or indicated | Yes, or not known | Offered or Suggested |
| Offered or indicated | No | Check first |
| Nothing | Yes | Licensed, or Check licence if the company match isn't confirmed |
| Nothing | No | No licence |
| Nothing | Not known | Not mentioned |

The register applies only to UK jobs, and only to employers matched by hand in [uk-sponsor-register.json](../config/uk-sponsor-register.json).

**This part assumes** that a job title is enough to decide fit, that newest first is the best order, and that the pool stays small. The order was tested: in a blind trial of 16 jobs, sorting by profile match did no better than newest first.

## HTTP API

The API has ten endpoints, all in [app.ts](../apps/api/src/app.ts). Eight read and two write, and both writes only record decisions. No endpoint starts a collection.

| Endpoint | Returns | Used by |
| --- | --- | --- |
| `GET /health` | The program is running | Checks |
| `GET /ready` | 200 if the database answers and every migration is applied, else 503 | Checks |
| `GET /sources` | Each feed with its purpose, health, posting counts and latest run. Optional `dataset` | Sources page |
| `GET /jobs` | One page of stored postings, newest sighting first | All jobs |
| `GET /jobs/:id` | One posting with rule evidence, origin and its last 20 versions | All jobs, open job |
| `GET /matches/europe` | Every Jobs abroad match, complete | Jobs abroad |
| `GET /matches/india` | Every India jobs match, complete | India jobs |
| `PUT /matches/:track/:posting/:snapshot/:action` | Records `SAVE`, `VERIFY`, `DISMISS` or `CLEAR` | Both lists |
| `GET /trial` | The blind trial. Optional `id` | Trial page |
| `PUT /trial/:id/:snapshot/:decision/:seconds` | Records one trial answer. The first answer wins | Trial page |

### Filters on GET /jobs

`page`, `limit` (20 by default, 100 at most), `title`, `location`, `source`, `workplace`, `market`, `sponsorship`, `listing` (current or not seen), `observedSince`, `firstSeenSince`, `changedSince`, `mode` and `dataset`. They combine with AND. Text filters match any part of the text. An unknown filter name is an error, not ignored.

### Errors

Every error has the same shape, and `requestId` is also in the `X-Request-Id` header:

```json
{"error": {"code": "INVALID_QUERY", "message": "Query parameters failed validation", "requestId": "…", "details": []}}
```

| Code | When |
| --- | --- |
| 400 | A filter or ID is malformed |
| 403 | A review request without a local address, or a write without the review header |
| 404 | No such job or endpoint |
| 409 | The version doesn't belong to that posting, or the trial answer was already given |
| 500 | Anything unexpected, including more than 5,000 postings in the pool |
| 503 | `/ready` only |

### Who can call it

There is no login. The API listens on this computer only. Match and trial endpoints also check that the request's `Host` is local. Writes need the header `X-Career-Radar-Review: 1` and must have no `Origin` header, so another website open in your browser can't record a decision.

**This part assumes** that everything running on your computer is trusted. Any local program can call these endpoints.

## The web app

The web app is a Next.js server that builds pages from API replies. Think of it as a second backend that returns HTML. It has no database access and no logic for choosing matches.

| Page | Address | Reads |
| --- | --- | --- |
| All jobs | `/` | `/jobs`, and `/jobs/:id` for the open one |
| Jobs abroad | `/europe` | `/matches/europe` |
| India jobs | `/india` | `/matches/india` |
| Sources | `/sources` | `/sources` |
| Help | `/guide` | Nothing |
| Trial | `/trial` | `/trial` |

### How a page loads

1. The browser asks the web server for a page.
2. The web server calls the API, with a 5-second limit and no caching.
3. It checks the reply against the same shapes the API used. A mismatch shows a load error instead of wrong data.
4. It sends HTML, plus the data that the interactive part of the page needs.

Only the review screen, [workspace.tsx](../apps/web/src/review/workspace.tsx), does much work in the browser. It filters, sorts and groups the jobs it already has. The current tab, filters and open job are kept in the page address, so Back works and a link reopens the same view.

### What happens when you press Save

1. The form sends the posting, the version you were reading and the action to the web server.
2. The web server checks that the request came from its own page, then calls the API with the review header.
3. The API adds a row to `posting_reviews`, if that version belongs to that posting.
4. The page is built again, and the job moves to its new tab.

Decisions are only ever added. The newest row wins, and Undo adds a row that says "no decision". The same job in both lists shares one decision.

**This part assumes** that loading every match at once is fine, which holds for about a hundred jobs. It also assumes that a decision about an old version still holds for the new one, because the page doesn't compare them.

## Failure, concurrency and safety

The design prefers to stop or say "unknown" over guessing. The cost is that some failures are quiet, and you must read a log to notice them.

### When something goes wrong

| What fails | What happens | What you see |
| --- | --- | --- |
| One feed is down | Three attempts, then that run fails. Old postings stay as they were | A warning in the daily log, and the feed's health on Sources |
| A provider sends one broken item | It is rejected, the rest are saved, and the run is partial | Same |
| A feed returns under half of last time | The run still succeeds | One warning in the daily log |
| A feed returns nothing | The run succeeds, and all its jobs leave both lists | One warning, the first time only |
| The program crashes mid-run | Saved postings stay. The next run marks the old one aborted | Nothing until the next run |
| The backup fails | `daily` stops before collecting | Exit code 1 |
| The register download fails | The last good copy is used | Exit code 1, and an older register date |
| The API is down | The web app shows a load error | A page message |
| Your profile is missing or invalid | No matches are worked out | A page that says why |

### What stops two things from clashing

| Risk | Protection |
| --- | --- |
| Two runs of one feed | A lock per feed. The second one stops at once |
| Two saves of one posting | A lock per posting, inside the transaction |
| Two digests at once | A lock around choosing and saving |
| A page read during a collection | Each query sees a consistent moment. Different queries may see different moments |
| Two clicks on one job | Both are stored, and the later one wins |

These are PostgreSQL advisory locks: named locks that belong to a connection or a transaction, not to a row.

### Safety

- Text from postings is treated as untrusted. It is stored as data, shown as text, and never used as an address to fetch.
- The one exception is career sites, which must pass the Teamtailor DNS check.
- All SQL uses parameters.
- Your profile, labels, logs, digests and backups stay in `.local`, which Git ignores. The repository is public.
- The sample feed is fictional and marked as such, so it can't mix with real jobs.

**This part assumes** that you look at the log or the Sources page after a run. Nothing sends an alert.

## One job, from feed to Save

This follows a made-up posting: "Senior Backend Engineer" at Example AB, in Berlin, with the ID `4711` on a Greenhouse board.

1. **You run `npm run daily`.** The database is backed up, then feeds are collected in order. Example AB's feed gets its lock and a new run.
2. **Fetch.** The Greenhouse adapter reads the whole board in one request. It compares the number of jobs with the board's own total.
3. **Clean up.** The adapter turns the item into the common job shape: title, employer, location "Berlin", plain-text description, dates and link. Workplace stays unknown, because Greenhouse doesn't state it.
4. **Rules.** Location finds Germany from "Berlin". The description says "We offer visa sponsorship", so sponsorship is offered, with that sentence as evidence. India-remote stays unknown.
5. **Save.** ID `4711` is new for this feed. One transaction adds an opportunity, the posting, version 1 and three rule results.
6. **Finish.** The board was read to the end without errors, so the run is `SUCCEEDED`.
7. **You open Jobs abroad.** The API loads the pool. The job is current, Germany is in the profile's destination list, the title fits and sponsorship isn't refused. It appears, marked Offered.
8. **You press Save.** One row in `posting_reviews` records the posting, version 1 and `SAVE`. The job moves to the Saved tab.

### Two weeks later

The employer changes the title to "Staff Backend Engineer" and removes the sentence about visa sponsorship.

1. The next run finds the same ID with a different fingerprint, so it stores version 2. Version 1 is kept.
2. Version 2 has no sponsorship sentence, so its sponsorship result is unknown.
3. The job stays under Saved, now with the new title and marked Not mentioned. Your decision still points at version 1, and nothing on the page says the posting changed.

Step 3 is how the app works today, not an invented flaw.

### Later still

Example AB fills the role and removes it. The next complete run doesn't contain ID `4711`, so the job leaves Jobs abroad, even though you saved it. All jobs still finds it under "not seen", with both versions.

## Design decisions and what they cost

Each choice below bought something and gave something up. The codes refer to [DECISIONS.md](DECISIONS.md), which has the full reasoning.

| Choice | Why | What it costs | What would change it |
| --- | --- | --- | --- |
| PostgreSQL only, no queue (D002) | One computer and a few minutes of work a day. Its locks are enough | No automatic retry later, no spreading work over machines | Many users, or work that must continue without you |
| Two separate programs, API and commands (D001) | A long collection never slows a page | Two entry points to keep in step | Collection started from a page |
| Handwritten SQL, no ORM (D004) | Locks and transactions are visible in the code | Row types are maintained by hand, and need tests on a real database | Many more queries |
| Keep every version (D005) | You can prove what a rule or decision was based on | Versions are over half of the database | Disk space, or a rule for deleting old ones |
| Never mark a job closed (D005, D027) | Feeds fail and shrink, so absence is weak evidence | You must judge "not seen" yourself | A source that states closing dates |
| Unknown is a real answer (D006, D025) | A false "yes" costs you an application | Most sponsorship answers are unknown | Labelled examples that support broader rules |
| Fixed rules, no AI model (D025) | Same result each time, with a quote, for free | Wording nobody wrote a rule for is missed | Measured misses, and a budget |
| Newest first, no ranking (D037) | The blind trial found no gain from ranking | A long list gives no help | A list too long to read |
| Work out matches on each request | A profile or rule change shows at once | Every page load repeats the work | A pool many times larger |
| Exact identifiers for companies (D040) | Wrong merges are hard to undo | Some duplicates stay separate | A review step for suggested merges |
| API between web and database (D016) | One place for checks and queries | An extra network call and shared shapes to maintain | Dropping the separate API |

## Poke holes

Try the questions first, then open the known weak spots and compare. If you find something that isn't listed, that's the valuable part.

### Questions to start from

1. A company's feed returns an empty list by mistake. What do you see tomorrow, and the day after?
2. You saved a job. Name three different ways it could later vanish from the page.
3. A posting says "We are unable to offer visa sponsorship". Follow it through the sponsorship rule. What does the page tell you?
4. A good job never appeared. How would you find out which rule removed it?
5. The digest finds a great company. What are all the steps until its jobs show up in Jobs abroad?
6. The app has 50 users next year. Which assumption breaks first?
7. Your disk dies tonight. What can you get back, and what is gone?

### Known weak spots

Closed on purpose. The most costly for your search come first.

<details><summary>1. The sponsorship rule misses ordinary refusals</summary>

The rules match whole sentences seen in past postings. "We are unable to offer visa sponsorship" and "We do not offer visa sponsorship for this role" are not among them, so both give unknown. Unless the UK register has an answer, the page then says "The posting doesn't mention visas", which is false.

Of the 99 jobs shown today, 25 ask for existing permission to work in wording the rule doesn't know. One plainly refuses sponsorship. Twenty-four share one employer's standard sentence, which may not be a refusal at all. So a broader rule needs care: treating that sentence as a refusal would remove every Dutch job on the page.

</details>

<details><summary>2. A decision doesn't notice that the job changed</summary>

Each decision stores the version it was made on, but nothing compares it with the current one. Of 20 current decisions, 9 were made on an older version, and 2 of those jobs now have a different title.

</details>

<details><summary>3. An empty feed counts as a success</summary>

If a feed returns nothing, all its jobs leave both lists. You get one warning in a log. The next run compares with zero and says nothing. Feeds that had fewer than ten jobs never warn. Spotify's feed is in this state: it once had 110 jobs and now returns none, as a successful run.

</details>

<details><summary>4. Saved jobs can vanish</summary>

Both lists show only current matches. A saved job leaves every tab if it isn't seen, if its new text refuses sponsorship, or if a rule or your profile changes. The decision is still stored, but no page shows it.

</details>

<details><summary>5. Both lists fail above 5,000 current postings</summary>

The API returns an error instead of a partial list. The pool has 3,287 now. The 24 employers waiting for a decision would take it to about 5,770.

</details>

<details><summary>6. Nothing shows what the title rules removed</summary>

Titles take 1,265 jobs down to 121. A wrongly excluded title leaves no trace on any page, so you can't tell a quiet week from a bad rule.

</details>

<details><summary>7. Freshness depends on you</summary>

`daily` ran five times in about seven weeks. The review pages show one collection time for all feeds, so one stale feed is hidden behind the others.

</details>

<details><summary>8. Discovery leads nowhere by itself</summary>

Jobs from 145 career sites are collected, then kept out of both lists. Following a discovered company means finding its feed and adding it by hand. No employer posting is linked to a company record, so the two halves of the app don't know they mean the same firm.

</details>

<details><summary>9. A repost looks like a new job</summary>

If an employer posts the same job under a new ID, your earlier decision doesn't carry over.

</details>

<details><summary>10. "Changed" is often noise</summary>

Of 1,853 new versions stored so far, 785 have the same title, description and location as the one before. An unchanged posting is also rewritten in full on every run.

</details>

<details><summary>11. Backups live on the same disk</summary>

Collected jobs can be fetched again. Decisions, labels, your profile and version history can't. The digest doesn't make a backup before it writes.

</details>

<details><summary>12. Small leftovers</summary>

`opportunities` always has one row per posting and adds nothing yet. `/health` still reports phase 1. In `--all`, a provider the code doesn't recognise would be read as Lever.

</details>

### Probably not worth attacking yet

- **No queue or worker.** A full collection takes under three minutes.
- **Matching on every request.** It takes under a second. Filtering more in SQL would save little, because most of the time goes on reading text in Node.
- **No login.** Nothing outside this computer can reach the app. This changes the day it is hosted.
- **NestJS, Next.js and plain SQL.** None of the weak spots above comes from a framework.
