# Employer coverage pilot

## Netherlands, Ireland, Germany and Denmark · 23 December 2026

Read-only check of about 80 employers' public boards, counting titles with the app's own rules. Five were added: Nebius, Stripe, MongoDB, SumUp and GetYourGuide. Matching titles are plentiful in Dublin and Berlin. In the Netherlands most came from Nebius. Most postings ask for Java, Kotlin or Go. Toast (Dublin) matched on 12 titles, nearly all Java or Kotlin, and was not added. Protex AI and Parloa have relevant roles, but no link from the employer's own site was confirmed. Booking.com, Picnic, Backbase, Mews and others were blocked, unsupported or not found, so zero is not implied. Nebius, Adyen, Mollie, Booking.com, Picnic and Catawiki are on the Dutch IND recognised-sponsor register.

## Latest research · 20 December 2026

The [India comparison](INDIA_COVERAGE.md) and [152-company list](INDIA_EMPLOYERS.csv) cover community discovery, job search APIs, employer links and measured title counts. The [UK sponsor review](UK_SPONSOR_REVIEW.md) checks the existing 20 employer mappings. See [verification](VERIFICATION.md) for the shared collection and Spotify warning.

## Original pilot

Research date: 2026-10-22, Asia/Kolkata. This is a small source-coverage study for the India & Global Remote and Europe Relocation tracks, not a shortlist or a claim of candidate eligibility. An accessible feed does not establish that every record is a current vacancy, that a role is relevant, or that sponsorship is offered. Counts describe the responses observed, not the whole hiring market.

## India follow-up, 2026-12-06

The employer's own open positions page listed senior backend and API platform engineering titles in Bangalore. This makes Postman a priority for verifying an employer-linked feed. Its application integration and role-specific permission for remote work still need verification. [Postman openings](https://www.postman.com/company/careers/open-positions/)

Trial preparation prints current counts for each represented employer. The independent `npm run coverage:india` report includes every active employer feed, even those without current postings. Compare India location or explicit India-remote evidence and the subset with target/stretch titles across collections when selecting the next employer.

## Employer/source matrix

| Employer / official starting page | Research track and rationale | Provider / verified board | Outcome and remaining gap |
| --- | --- | --- | --- |
| [Grafana Labs](https://grafana.com/careers/) | India remote research; observability and infrastructure | GREENHOUSE / global / `grafanalabs`; official careers page links directly to [board](https://job-boards.greenhouse.io/grafanalabs) | Public GET returned 143 records, meta.total=143, 2,239,464 bytes. Role-specific India employment permission must still be checked; remote roles restricted to other countries are not India matches. |
| [Razorpay](https://razorpay.com/careers/) | India product/payments research; city and work model remain role-specific | GREENHOUSE / global / `razorpaysoftwareprivatelimited`; official careers page links to [board](https://job-boards.greenhouse.io/razorpaysoftwareprivatelimited) | Public GET returned 26 records, meta.total=26, 378,269 bytes. Initial backend/platform/software-engineer title probe found no matches; do not substitute other roles to fill a briefing. |
| [Postman](https://www.postman.com/company/careers/) | India developer-tools research | Unresolved; official [open positions](https://www.postman.com/company/careers/open-positions/) page verified | Bounded HTML inspection did not expose a verified ATS board link. No provider identifier guessed and no feed imported. Official page describes a hybrid workplace; India remote eligibility is not established. |
| [GitLab](https://about.gitlab.com/jobs/) | Global remote/developer-platform research | Unresolved public board; official [job search](https://about.gitlab.com/jobs/all-jobs/) verified | Rendered search showed zero jobs and future-opportunity material; this is not a verified empty API feed. No board token established from the inspected HTML. Role/country hiring permission remains unresolved. |
| [Wolt](https://careers.wolt.com/en) | Europe research, including Finland/Sweden; product backend/platform | GREENHOUSE / global / `wolt`; [official job detail](https://careers.wolt.com/en/jobs/1/8166702) embeds its [Greenhouse posting](https://job-boards.greenhouse.io/wolt/jobs/8166702) | Public GET returned 202 records, meta.total=202, 2,394,562 bytes. Engineering roles exist, but per-role language, skills, authorization and sponsorship require assessment. |
| [Spotify](https://www.lifeatspotify.com/start-your-journey) | Europe research, Sweden first; backend/platform | LEVER / global / `spotify`; [board](https://jobs.lever.co/spotify) verified | Public board accessible with Stockholm/London backend roles. Official careers guidance is search-indexed and names this Lever board, but direct careers-page fetch returned 404 in this session. No collection performed at this research increment; sponsorship is unknown. |
| [Pleo](https://www.pleo.io/en/careers) | Europe/Nordic fintech research | ASHBY / `pleo`; official HTML links to [board](https://jobs.ashbyhq.com/pleo/) | Board identity verified by bounded official-page inspection. Unsupported by the application; no feed collected. This is evidence for a later Ashby comparison, not approval to add it now. |
| [Aiven](https://aiven.io/careers) | Europe/Finland data-infrastructure research | Unresolved board token; official [positions](https://aiven.io/careers/job) verified | Backend/ClickHouse and Kafka roles visible. Official careers text mentions Greenhouse recruiting domains, but bounded page inspection did not establish a board token. Do not guess one. |

The three Greenhouse checks used one GET each against `https://boards-api.greenhouse.io/v1/boards/{verified-board}/jobs?content=true`, a 10-second timeout, redirect rejection and an 8 MiB response cap. All three responses fit the cap and matched their declared totals. These checks inspected responses without writing postings to PostgreSQL. No real posting descriptions or raw response files were committed.

Coverage result: one verified Lever board, three verified Greenhouse boards, one verified unsupported Ashby board and three unresolved integrations in this eight-employer pilot. Greenhouse materially expands reachable employer coverage across both tracks. This does not measure matching accuracy or guarantee relevant openings. Pune-specific employers, Norway, the Netherlands and Germany beyond incidental multi-country feeds need further research; the pilot is not a complete target list.

## Connector contract and access review

Reviewed [Greenhouse Job Board API documentation](https://docs.greenhouse.io/job-board.html). Its GET endpoints expose public board data without authentication; no Harvest account, application POST, paid key or candidate endpoint is needed. This establishes the documented read path, not unrestricted redistribution rights. Keep collection local, paced and bounded; review terms again before public republication or expanding use.

- Use the job posting's numeric `id`, converted losslessly to a string, as external identity. Do not substitute `internal_job_id`, requisition ID or title; internal IDs may be absent and can group multiple postings.
- Use the documented list endpoint with `content=true`. It returns a jobs envelope and `meta.total`, rather than Lever's skip/limit pagination. Validate totals and response bounds. Preserve partial results when enumeration is explicitly incomplete; never claim all jobs found after a cap or malformed record.
- Map supplied `first_published` as the source's first-published timestamp when present; preserve `updated_at` separately. The detail example documents `first_published`, and all three observed list payloads also supplied that field. Missing publication dates remain unknown. Collection time is a separate observation.
- Retain `absolute_url` as the job/application-page URL without manufacturing an application endpoint. Preserve descriptions as plain text and raw payloads in local snapshot history. Keep unsupported geography/workplace/employment attributes unknown; a remote title or office name alone must not create India eligibility.
- Use the documented fixed `boards-api.greenhouse.io` host. The application source region is `global` for this endpoint, independently of the employer/job's country. Additional regional endpoints require separate verification.
- Reuse existing pacing (250 ms), timeout (10 seconds), response cap (8 MiB), at most three attempts, cancellation and terminal-access-error behavior. Respect Retry-After; do not evade restrictions. At this size a single feed request is sufficient; if future boards exceed bounds, expose that gap and revisit the collection design.

## Small implementation increment

Add Greenhouse alongside Lever in runtime input/output contracts, the CLI and a new migration extending the existing provider constraint. Keep all six domain tables and existing source/posting uniqueness. Share bounded JSON transport and HTML-to-text handling to keep both adapters' protections consistent. Add provider-specific mapping/fetch tests and isolated PostgreSQL/API tests for identity, repeat sightings, history, partial results and provider separation. No dependency upgrade is needed.

For the first real-data review, use the existing exact source filter from `/sources`. It excludes other sources from the job list; dashboard cards remain explicitly workspace-wide totals, including demos. This is a single-source pilot view, not a combined multi-employer real-search mode. A shared source-purpose contract and consistently scoped metrics/ranking remain a separate decision. Do not delete demonstration data or redefine LIVE to imply authenticity.

After offline checks, run a bounded collection and repeat against verified Greenhouse employer boards. Record actual outcomes and source IDs in VERIFICATION. Profiles, expanded eligibility rules, ranking, combined real-search views, Ashby and daily scheduling are subsequent increments; their absence must remain explicit.

Implementation outcome: the described Greenhouse increment is implemented. Local collections retained all 143 Grafana, 26 Razorpay and 202 Wolt records; a second collection of each returned all records unchanged, with zero rejected records and no additional postings or snapshots. Original sample/demo sources were preserved. Current evidence and source IDs are in [VERIFICATION](VERIFICATION.md). These 371 records span all departments and locations in those feeds; they are not 371 profile matches or verified actionable vacancies.

## UK and wider-Europe expansion (2026-11-07)

Research date: 2026-11-07, Asia/Kolkata. Prompted by the D022 profile priorities (England first, then Germany, the Netherlands and Ireland). The owner authorized looking beyond Greenhouse and Lever. Method: one bounded GET per official careers page (15-second timeout, 4 MB cap), extracting only ATS links that the employer's own page publishes; then one bounded GET per verified public feed. JavaScript-rendered pages with no published board link remain unresolved. No identifier was guessed from a company name.

### Verified boards

"Senior backend" counts senior/staff/lead titles in GB/DE/NL/IE that look backend/platform-oriented. These are title heuristics for coverage sizing, not candidate matches.

| Employer | Board evidence | Provider / token | Feed (2026-11-07) | Senior backend GB/DE/NL/IE | UK sponsor register (2026-11-06) |
| --- | --- | --- | --- | --- | --- |
| Monzo | monzo.com/careers links the board | GREENHOUSE / `monzo` | 58/58 | 5 | Monzo Bank Ltd, Skilled Worker (A) |
| GoCardless | gocardless.com careers links the board | GREENHOUSE / `gocardless` | 26/26 | 0 | GoCardless Limited, Skilled Worker (A) |
| Intercom | intercom.com/careers links the board | GREENHOUSE / `intercom` | 109/109 | 1 (Dublin) | Intercom Software UK Limited, Skilled Worker (A) |
| Tide | tide.co/careers links the board | GREENHOUSE / `tide` | 82/82 | 2 (Berlin) | Tide Platform Ltd, Skilled Worker (A) |
| N26 | n26.com careers embeds the board | GREENHOUSE / `n26` | 36/36 | 1 (Berlin) | n/a (Germany) |
| Canonical | canonical.com/careers links the board | GREENHOUSE / `canonical` | 316/316 | 0 (mostly remote/global) | Canonical UK Limited, Skilled Worker (A) |
| Octopus Energy | octopus.energy/careers links the board | LEVER / `octoenergy` | 165 | 3 | Octopus Energy Limited, Skilled Worker (A) |
| Zopa | zopa.com/careers links the board | LEVER / `zopa` | 32 | 3 (incl. C#/Java roles) | Zopa Bank Limited, Skilled Worker (A) |
| Spotify | board verified in the Oct pilot | LEVER / `spotify` | 85 | 13 (London/Stockholm) | Spotify Limited, Skilled Worker (A) |
| Checkout.com | checkout.com/careers links the board | ASHBY / `checkout.com` | 173 | 4 | Probable "Checkout Ltd", entity mapping unverified; NL: Checkout Group B.V. |
| Thought Machine | thoughtmachine.net/careers links the board | ASHBY / `thought-machine` | 31 | 3 | Thought Machine Group Limited, Skilled Worker (A) |
| Paddle | paddle.com/careers links the board | ASHBY / `paddle` | 15 | 1 (Go) | Paddle.com Market Limited, Skilled Worker (A) |
| Synthesia | synthesia.io/careers script names the board | ASHBY / `synthesia` | 32 | 1 | Synthesia Limited, Skilled Worker (A) |
| Pleo | verified in the Oct pilot | ASHBY / `pleo` | 38 | 1 | Pleo Technologies Ltd, Skilled Worker and GBM Senior/Specialist (A) |
| Cleo | meetcleo.com careers links the board | ASHBY / `cleo-2` | 19 | 0 | Cleo AI Ltd, Skilled Worker (A) |
| TrueLayer | truelayer.com/careers links the board | ASHBY / `truelayer` | 4 | 0 | TrueLayer Limited, Skilled Worker (A) |
| Wayflyer | wayflyer.com/careers links the board | ASHBY / `wayflyer` | 12 | 0 | Wayflyer UK Limited, Skilled Worker (A) |
| Snyk | snyk.io/careers/all-jobs links the board | ASHBY / `snyk` | 39 | 0 | Snyk Limited, Skilled Worker (A) |
| Benevity | benevity.com/careers links the board | ASHBY / `benevity` | 25 | 0 | not checked |
| Workhuman | workhuman.com/careers links the board | ASHBY / `workhuman` | 9 | 0 | not checked |
| bunq | bunq.com/careers script calls the Recruitee API | RECRUITEE / `bunq` | 23 | 0 | NL IND recognised sponsor: bunq B.V. |
| Fenergo | fenergo.com/careers links the board | WORKABLE / `fenergocareers` | 23 | 1 (Dublin) | Fenergo UK Limited, Skilled Worker (A) |
| Wise | wise.jobs footer: SmartRecruiters Attrax | Custom/SmartRecruiters; no public board token established | not collected | — | not checked |

The Netherlands IND public register (updated 2026-11-03) lists bunq B.V., Checkout Group B.V., Adyen N.V./Adyen Netherlands B.V. and Booking.com B.V. as recognised sponsors. Germany (EU Blue Card) and Ireland (Critical Skills Employment Permit) have no equivalent employer licence register; their route must be assessed per role and salary.

**A sponsor licence is not vacancy evidence.** It establishes only the employer-licence dimension (D022). Whether a specific role sponsors, and whether the employer hires applicants from India, must come from the posting or other employer statements.

Unresolved (JavaScript-rendered, rate-limited or blocked careers pages with no published board link): Adyen, Celonis, Cloudflare, Contentful, Datadog, Deliveroo, Delivery Hero, Elastic, GetYourGuide, HashiCorp, HelloFresh, HubSpot, incident.io, Lendable, Marshmallow, Miro, Mollie, MongoDB, Ocado (Greenhouse job IDs visible, board token not established), Personio, Revolut, Skyscanner, Starling, SumUp, Trade Republic, Zalando, Confluent, Bird.

### Provider evidence

Of 22 verified UK/Europe boards: Ashby 11, Greenhouse 6, Lever 3, Recruitee 1, Workable 1. Ashby hosts several high-fit UK fintech/infrastructure employers (Checkout.com, Thought Machine, Paddle, Pleo, Synthesia). It is the strongest case for the next adapter. Ashby's documented public posting API is a single unauthenticated GET per board with no pagination. Its `publishedAt` is the *last* publication time, not an original posting date, and the job `id` is present in responses but not in the documentation's field table; both need explicit handling (D023).

### Collection outcome

The eight boards supported by existing adapters were collected and repeated: Monzo 58, GoCardless 26, Intercom 109, Tide 82, N26 36, Octopus Energy 165, Zopa 32 and Spotify 85; all complete, zero rejected. The repeat runs returned every record unchanged, with no additional postings or snapshots. Canonical was not collected because it has no relevant England/Europe senior backend titles. Collection counts include every department and location; they are not profile matches.

After D023, nine Ashby boards were collected and repeated: Checkout.com 173, Thought Machine 31, Paddle 15, Synthesia 32, Pleo 38, Cleo 19, TrueLayer 4, Wayflyer 12 and Snyk 39; all complete, zero rejected, and the repeat returned every record unchanged. Benevity and Workhuman were not collected because they had no GB/DE/NL/IE engineering roles. Recruitee (bunq), Workable (Fenergo) and Wise remain uncollected.
