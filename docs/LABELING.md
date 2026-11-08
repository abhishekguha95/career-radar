# Labeled set (BACKLOG #12)

An owner-reviewed set of real stored postings used to measure the detectors and, later, to judge shortlisting. Labels are personal judgements and stay outside Git: the review page's private database holds the answers, and `.local/labels/` holds the selection manifest and seed files.

## Version 1 (2026-11-08)

40 current employer postings, chosen with a fixed seed across strata: India-located engineering and non-engineering roles, UK & Europe backend and platform roles, sponsorship offered / indicated / refused / unclear, stretch (staff, lead) roles, remote roles located abroad, unknown markets, a Greenhouse posting with unspecified workplace, and a posting not seen in the latest collection. Repeated titles from one employer (the same role per country) are skipped. Presentation order is shuffled so strata are not visible while labelling.

Finding during selection: the 70 India-located postings contain no senior backend role and only 7 engineering roles. India coverage (BACKLOG #22–23) is the main gap for the India track.

Each label records the posting ID, snapshot ID and revision it was made against.

## Label fields

| Part | Field | Values |
|---|---|---|
| Owner's call | Track | India & Global Remote, Europe Relocation, Both, Neither |
| | Verdict | Strong match, Worth checking, Stretch, Not for me |
| | Reasons | Tags: fits (skills, career step, company/domain, credible sponsorship, location) and blockers (too junior/senior, wrong role type, not engineering, location, no sponsorship / right to work needed, remote not open to India, stack mismatch, expert Go/Kubernetes/Kafka required, local language, pay, domain, low ownership) |
| | Note | Optional free text |
| Detector checks | Market, sponsorship statement, India-remote, workplace | Untouched means accepted. "Wrong" records the correct value(s) and an optional note |
| Role details | Role family, seniority | Drafted from the title; changes are flagged |
| | Skills | Drafted by matching the description against the private profile; an optional note records errors |

A posting is done once it has a track and a verdict.

## Use

- Detector precision and recall per result, from accepted versus corrected checks.
- Draft accuracy for role family and seniority, the first fit signals.
- The baseline for P3 shortlisting: whether strong matches rank in the top ten per track, and which relevant roles are missed.
