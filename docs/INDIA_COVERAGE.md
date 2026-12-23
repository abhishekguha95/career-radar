# India & Global Remote · employer research

**20 December 2026, India time** · [Company list (CSV)](INDIA_EMPLOYERS.csv) · [Employer coverage history](EMPLOYER_COVERAGE.md) · [Shared collection](VERIFICATION.md)

Of 152 employer leads, 26 additional boards passed the employer and feed checks below. Those 26 returned 1,162 postings across all locations, including 488 in the India pool. **15 employers contributed 42 target or stretch titles**. The other 11 boards yielded none this time. The 20 existing feeds returned 48 India postings and zero matching titles.

**Pilot completed later that day.** Seven of the 26 measured boards now participate in on-demand collection. Their first and repeat runs agreed on 269 postings. The resulting India pool has 194 postings with 17 target and 14 stretch titles. A title hit is a reason to read the role. Check seniority, stack, work authorization and remote conditions separately.

## Seven active pilot employers

These boards use the three existing adapters. Together they account for **31 of the 42 title hits** from 146 India postings out of 269 total. Counts are per posting ID before any grouping across employers or locations. The original research total includes these seven plus the 19 still marked Measured.

| Employer | India pool | Title hits | Why check it |
| --- | ---: | ---: | --- |
| [Zeta Global](https://www.zetaglobal.com/en-gb/about/join-our-team/) | 33 | 11 | Five hit titles mention backend or platform. Check seniority. Keep the banking company Zeta separate. |
| [Acceldata](https://www.acceldata.io/careers) | 15 | 5 | Backend and data platform work in Bengaluru. Both a community lead and a Rootconf participant. |
| [Hevo Data](https://hevodata.com/careers/) | 39 | 4 | Three platform titles. The employer link corroborates a Youth4work lead. |
| [Druva](https://www.druva.com/why-druva/explore/careers) | 7 | 4 | Pune lead. None of the four titles explicitly says backend or platform, so check responsibilities. |
| [JumpCloud](https://jumpcloud.com/careers/job-listings) | 19 | 4 | Some listings use “Bangalore, India - Remote”. The India-remote classifier gave no positive on the hits. Verify hiring scope. |
| [SigNoz](https://signoz.io/careers/) | 16 | 2 | Two backend titles. The official careers redirect identifies the Ashby board with case-sensitive spelling preserved. |
| [HackerRank](https://www.hackerrank.com/careers/) | 17 | 1 | Senior backend opening with a hybrid Bangalore location. Both Reddit and LeetCode led here. |

Glean is a useful next check. Only one of three matching titles explicitly names backend work. The others reference machine learning and support tools.

### Findings from the pilot

- Paytm's two public Lever pages again returned 188 postings, 184 in the India pool. A scan of engineering and development titles found database administration, DevOps, security, data engineering and forward-deployed roles. None named a matching backend or platform title under the reviewed profile. Keep the existing filter. This was a title audit only.
- Six hits carry REMOTE metadata (four JumpCloud, two SigNoz). All 31 have UNKNOWN India-remote results. The detector recognizes a narrow set of complete statements and a specific India (Remote) label. JumpCloud uses a city and a remote suffix. Its authorization posting also requires residence and authorization in the named country. Keep the source wording visible and evaluate any broader rule against labelled examples.
- Read descriptions as well as titles. One privileged-access role calls for C# and .NET, and an automation role centers on QA. Some general backend titles require JVM experience. Three Zeta Global postings have the same backend title but different IDs. Preserve them separately. A private six-item calibration sample and full list are in `.local/india-review-2026-12-20.md`. No personal decisions are stored in Git.

## How to maintain the list

After each on-demand collection run `npm run coverage:india` from the repository root. It reports the live employer inventory and title counts without changing the database. Use provider, region and site to reconcile each feed with the CSV. A warning and a zero should prompt a feed check before revising the employer list. The report covers up to 5,000 current postings and fails explicitly beyond that limit.

1. **Discover employers.** Use community discussions, directories and permitted public job searches to find names. Record the source and research date. Check the organization independently before accepting a link. Keep similarly named firms separate.
2. **Verify the board.** Start with the employer's own careers page. Look for a board link, an embedded provider identifier or the same job ID and title on both sites. No script execution or automatic following of external links. A working board with no employer link stays separate.
3. **Measure a whole feed.** Use the current provider adapter, validate each record and reconcile page limits, IDs and totals. A failed or incomplete check leaves counts unknown. Check high-yield boards again and review a sample before adding an employer to collection. Follow the [existing onboarding guidance](../README.md) for sponsor mapping.
4. **Recheck on evidence.** Compare title counts across collections. Revisit a company when its careers link changes, the feed shrinks or independent role evidence contradicts a zero. Retain earlier observations. Add a connector only after reviewing access rules and the number of worthwhile employers unreachable with current adapters (D032).

The CSV is a research record. A row never authorizes a network request. Career Radar's ingestion identity remains provider, region, site, mode and external job ID. No community text, usernames, contact details or private profile values are needed. The company link is for manual verification. Unstructured posts do not feed the matcher.

### Column guide

`checked_ist` dates this review, including leads for which no board could be verified. Blank counts mean unmeasured. Zero is a measured count. `india_pool` counts either IN from the location classifier or ELIGIBLE from the India-remote classifier, once per posting. `title_hits` applies the same `roleFit` test as D032 to that pool with the reviewed local profile. A worldwide listing without enough country evidence can fall outside this measure.

| Stage | Count | Meaning |
| --- | ---: | --- |
| Measured | 19 | Employer-linked public board with reconciled results using an existing adapter. Read-only research. |
| Active | 12 | Three original feeds in this study, the seven pilot feeds, and MongoDB and Stripe added on 23 December. The other 20 live feeds remain in the shared collection. |
| Scope check | 3 | GitLab links to a CRM board. Groww and Sahaj link to EU Greenhouse hosts. The global adapter returned counts for the tokens, but scope or regional equivalence needs checking. Excluded from totals. |
| Unlinked | 5 | The public board responded. Employer linkage is unresolved. Excluded from totals. |
| Blocked | 2 | The old Postman Greenhouse endpoint returned SOURCE_NOT_FOUND. Airwallex exceeded the 8 MiB response bound. |
| Other provider | 14 | Career pages indicated a provider outside the supported set. No integration tested. |
| Page | 61 | Careers or hiring page located. Provider unverified. |
| Redirect | 17 | Redirect observed. Check the destination before relying on it. |
| Lead | 19 | Employer name only, or careers URL missing, restricted or unresolved. |

## India search services

All tests used public endpoints with generic keywords on the first page. They had no login, profile or contact details. Results overlap between searches and can describe the same underlying job.

| Source | What the check established | Recommendation |
| --- | --- | --- |
| [Youth4work](https://blogs.youth4work.com/jobsearch/search-jobs-api-mcp/) | Public JSON search returned 11 results for `backend`, 14 for `platform engineer` and one for `Node.js`. The first two searches shared three IDs, leaving 22 distinct IDs across 11 company labels. The Node.js result had an unrelated title. | Best of the two tested search APIs for identifying employers. Use occasional targeted searches within the [terms](https://mcp.youth4work.com/terms). Avoid scraping or mirroring. Verify company names, especially abbreviations such as CBA. |
| [JobsForce India](https://jobsforceindia.com/developers) | The same queries returned 1, 1 and 0. Neither returned title was a close match. Many clients are confidential and the service advises short retention. | Low priority for a named company list with long-lived history. |
| [Hasjob](https://hasjob.co/) | Its linked [feed](https://hasjob.co/feed) returned 22 entries across mixed occupations. | Good format for occasional discovery. Check dates and employer links individually. |
| [Adzuna](https://developer.adzuna.com/docs/terms_of_service) and [Jooble India](https://in.jooble.org/api/about) | Documented search APIs. No accounts created, no authenticated queries and no measured India yield. | Evaluate access, attribution and retention before considering integration. |
| [Cutshort](https://cutshort.io/faq), [Instahyre](https://help.instahyre.com/en/article/your-profile-5pj32v/), [Hirist](https://www.hirist.tech/), [NCS](https://ncs.gov.in/job-listing) and Naukri | No public candidate vacancy API verified in this pass. Cutshort's advertised developer features focus on hiring. Naukri access was restricted. | Use as leads where access permits. Avoid undocumented endpoints. |

## Discovery sources in the CSV

The labels below identify where names surfaced. Several labels can point to one employer. A thread may be old or promotional, and conference participation only establishes a lead. Reddit contributed 80 names and LeetCode Discuss 19, with eight in common. Nine of the 91 distinct names had title hits on measured boards. No posted salary or forum judgement was used to rank employers.

- **Reddit** · [Bengaluru](https://www.reddit.com/r/bangalorejob/comments/1ymxh7c/whos_hiring_in_bengaluru_area_by_area_704_open/), [Remote](https://www.reddit.com/r/Daily_TechJobs_India/comments/1ymvmva/541_remote_engineering_data_and_security_jobs/), [Products](https://www.reddit.com/r/developersIndia/comments/1xgviyc/are_there_really_good_companies_out_there_that/), [Hiring](https://www.reddit.com/r/developersIndia/comments/1y9tvag/whos_hiring_monthly_megathread_december_2026/), [Pune](https://www.reddit.com/r/pune/comments/1f0atdo), [Roundup](https://www.reddit.com/r/Daily_TechJobs_India/comments/1vhb0sj/hiring_41_tech_jobs_across_india_remote_backend/), [Chennai](https://www.reddit.com/r/developersIndia/comments/1jb6k5f), [Offers](https://www.reddit.com/r/developersIndia/comments/1ycir3g/zendesk_pune_vs_delta_air_lines_bangalore_which/).
- **LeetCode Discuss** · [Interviews](https://leetcode.com/discuss/post/8582208/kekahr-senior-software-engineer-india-oc-cmi0/), [Payments](https://leetcode.com/discuss/post/8547106/), [Commerce](https://leetcode.com/discuss/post/7773726/), [Atlassian](https://leetcode.com/discuss/post/8585621/atlassian-backend-engineer-ii-interview-uqrkz/), [Salesforce](https://leetcode.com/discuss/post/7646255/salesforce-sde2-march-2026-by-anonymous_-gsuo/), [Glean](https://leetcode.com/discuss/post/6153421/), [HackerRank](https://leetcode.com/discuss/post/8546012/hackerrank-senior-backend-engineer-inter-gfiv/), [Swiggy](https://leetcode.com/discuss/post/7383296/), [Crypto](https://leetcode.com/discuss/post/4565817/CoinSwitch-or-SDE-2-Frontend-or-Offer/), [Trading](https://leetcode.com/discuss/post/4751509/Angel-One-or-SDE-2-Frontend-or-Remote-Bangalore-India-or-Offer/).
- **GeeksforGeeks interviews** · [PayU](https://www.geeksforgeeks.org/interview-experiences/payu-interview-experience-2-years-experienced/), [Flipkart](https://www.geeksforgeeks.org/interview-experiences/flipkart-interview-set-15-sde-ii/), [Amazon](https://www.geeksforgeeks.org/interview-experiences/amazon-interview-experience-set-428-experienced/), [Walmart](https://www.geeksforgeeks.org/interview-experiences/walmart-sde-iii-backend-3-yoe-interview-experience-bangalore/), [Livspace](https://www.geeksforgeeks.org/interview-experiences/livspace-interview-experience-for-full-time-sde-2-bangalore/).
- **Hiring thread and engineering events** · [HN](https://news.ycombinator.com/item?id=50716606), [Rootconf](https://hasgeek.com/rootconf/2026/), [PyCon](https://in.pycon.org/blog/). Rootconf led to Couchbase as well as companies already in the Reddit sample.
- **Peerlist** · [Peerlist](https://peerlist.io/jobs/role/backend-engineer/India), [BitGo](https://peerlist.io/jobs/role/nodejs-engineer/india/bengaluru). This is where Zeta Global surfaced.
- **Y Combinator** · [ClickPe](https://www.ycombinator.com/companies/clickpe/jobs/cXo6jPK-backend-engineer-full-time), [Infinity](https://www.ycombinator.com/companies/infinity/jobs/OFwxm4z-software-engineer-backend), [Explorex](https://www.ycombinator.com/companies/explorex/jobs/W4STL5S-backend-engineer-ii). **Wellfound** · [Recruiterflow](https://wellfound.com/jobs/5375724-backend-engineer-sde-2), [Velocity](https://wellfound.com/jobs/2026004-software-development-engineer-2-backend).
- **Youth4work** · See the targeted searches above. **Direct** means the company or board was examined independently of these discovery lists.
- **Public provider listings needing follow-up** · [Tilt](https://jobs.ashbyhq.com/tilthq/952a5a59-4763-4688-84ed-1f8d6e0b88d9), [Neuron7](https://jobs.lever.co/neuron7/9d4338a0-7d26-498b-af40-116a7e483cbe), [Eltropy](https://job-boards.greenhouse.io/eltropyinc/jobs/4451602009), [SupplyHouse](https://job-boards.greenhouse.io/supplyhouse/jobs/6208712004), [Quince](https://job-boards.greenhouse.io/quince), [Airwallex](https://jobs.ashbyhq.com/airwallex/a87cd83a-68cb-4421-810b-ec872110b317), [Old Postman](https://job-boards.greenhouse.io/postman/jobs/7761626003). These links show how the board was identified. Some may no longer resolve.
