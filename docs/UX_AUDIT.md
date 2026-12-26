# Career Radar UX audit · 27 December 2026

**Follow-up.** The desktop catalogue recovery and Europe reader have since been implemented on `codex/ui-ux`, and the India review list on `codex/india-review` (D043). The observations below describe the earlier build. Mobile work is deferred. See [verification](VERIFICATION.md).

**Original recommendation.** Fix misleading empty results first. Then make the existing Europe queue easier to read and resume. Keep the catalogue available at `/` while we test that workflow. No change to matching, ranking, stored decisions or collection is proposed for these first two increments.

## Where attention goes

Opening the app shows **4,523 stored postings**, six per page. All six on the first page came from one employer. The latest observation order tells you which feed was read recently. It says little about where to spend review time.

The most actionable number lives one screen away. **73 of 90 Europe matches await review** after merging 27 country copies. The remaining roles are accessible through the review tabs. A role awaiting review may be old. Calling this queue “new today” would misstate what the app knows.

| Task | Observed in the local workspace | Design consequence |
| --- | --- | --- |
| Decide whether coverage is current | 3,287 employer postings were seen in the latest complete collections. 1,236 were absent, about 27% of stored employer records. All 32 employer feeds last succeeded on 23 December. | Show collection dates and the two counts together. Link directly to each listing filter. Keep the all-stored default and avoid implying closure. |
| Check visa support | 4 of 90 roles offered or indicated support, 35 had a licence-based outlook and 51 were unknown. 19 outlooks flagged proposed mappings. | Keep the explanation beside the tag. Give a role statement and an employer licence distinct visual treatment. Put provisional status in the label itself. |
| Compare pay and dates | 7 matches had extracted pay lines. 12 had no posting date. | Surface a short, verbatim pay excerpt when available. Keep first-seen dates explicitly labelled. Defer visa salary comparisons to D039. |
| Understand the queue | The UK & Europe market filter returned 2,518 stored postings. The Europe page returned 90 matches using several additional rules. | Name the first “Browse by location” and the second “Europe matches”. Explain the profile, collection and duplicate rules beside the second count. |
| Check feed health | Sources mixes 32 employer feeds, two discovery sources, one demo and one sample. The only partial run belonged to the demo. Its warning was 5,547 px down the mobile page. | Group by purpose and show exceptions first within each group. Never report a demo failure as an employer coverage gap. |

## What broke during the walkthrough

1. **A filter disappears but stays active.** Open Sources, choose Browse postings, then change to the other dataset. The old source ID remains in the URL. Its chip disappears because the new source list does not contain it. The screen returns zero jobs. Drop incompatible source IDs on dataset change. For a pasted stale URL, show an explicit warning and a Remove source link.
2. **An unavailable page looks like a failed search.** At `/?page=755` the interface offered generic empty results above “Page 755 of 754 · 4523 total”. Offer the last valid page while preserving the query. Reserve search-empty guidance for zero total.
3. **Clearing a search can change its scope.** An empty demo query offered two Clear filters links. Both led to `/`, which switches to employer data. Give the local action a precise name such as “Clear search in Demo data”. Give a separate full reset an explicit destination.

## How far the controls move

Measurements in CSS pixels. The action distances are medians across all 73 pending cards, measured from each card’s top to its decision form. Each disclosure was tested separately.

| Browser measurement | Desktop 1440 × 900 | Mobile 390 × 844 |
| --- | ---: | ---: |
| First catalogue result starts at | 447 | 588 |
| Complete catalogue cards visible at load | 2 | 1 |
| Height of To review | 26,757 | 36,561 |
| Decision distance with card collapsed | 298 | 382 |
| Decision distance with Key facts open | 661 | 948 |
| Decision distance with Full posting open | 3,333 | 4,790 |

**Reading and deciding compete for space.** On mobile, expanding a posting moves the form more than five viewport heights down a typical card. At 320 × 800 even the first collapsed card’s actions began below the viewport at 849 px. A reviewer can collapse the posting again, but must find the disclosure after reading. The trial already demonstrates a sticky action row.

**The catalogue has a different navigation problem.** Mobile selection jumps below the result list. Back to results restored the selected card to 16 px from the top, but the tested mobile detail was 5,200 px tall with the return link at the top. The first card also appeared selected before a detail was visible at 320 and 768 px. Preserve the working return anchor, keep the return link accessible while reading, and show selection only when it represents a visible or explicitly opened detail.

**Filters need context.** Among 331 India-market postings seen in the latest complete collections, Remote returned 27 and Remote or unspecified returned 330. The difference is 303 records with unspecified workplace. Neither count establishes permission to work remotely from India. Show the included unknown count where available and keep that evidence separate. On the 390 px screen, the selected 30-day change label needed 144 px in a 136 px text area. Repeat active filters in full or let them wrap.

## Proposed navigation

| Destination | Primary job | Proposed change |
| --- | --- | --- |
| Opportunities · `/` | Find a role or resume work | Keep the catalogue and URLs. Replace some banner content with shortcuts to Europe review, India-market browsing and source coverage. Keep search above the fold. |
| Europe matches · `/europe` | Review, verify and revisit decisions | Keep To review, Saved, Needs verification, Dismissed and All. Add a compact list with one selected reader. Keep the trial as a secondary link close to the selection rules. |
| India & Global Remote · proposed | Review roles under that track’s rules | Until a dedicated endpoint exists, link to “Browse India locations” using `/?market=INDIA&listing=current`. Make the narrower scope explicit. Global remote needs separate evidence. |
| Sources · `/sources` | Understand gaps and inspect feeds | Show counts and date ranges by purpose. Separate last attempt from last success and label Refresh as a read of stored data. |
| How it works · `/guide` | Interpret unfamiliar labels | Keep the geography, freshness and sample explanations. Add the difference between market and match, employer licence and role support, and a review decision versus a detector warning. |

### Suggested review layout

```text
Europe matches                                    Latest collection · 23 Dec
To review (73)     Saved     Needs verification     Dismissed     All (90)
Country ▾          Sponsorship evidence ▾          Clear filters
───────────────────────────────────────────────────────────────────────────
Selected role                         Role title · employer · location
  Workplace · posted or first seen    Sponsorship outlook and uncertainty
  Sponsorship outlook                 Posting statement / register evidence
Next role                             Skills · disclosed pay · language
  Workplace · posted or first seen    Full text                           ↗
  Sponsorship outlook                 ─────────────────────────────────────
…                                     Save    Needs verification    Dismiss
```

On phones, open the selected reader as a single view with **Back to results** at the top and a persistent decision bar at the bottom. Keep the role name visible while deciding. Reserve space for the bar so it cannot cover text or keyboard focus. Preserve the queue, filters, selected ID and scroll position in navigation. After a successful decision, announce it and offer Undo. On a stale revision or failed write, retain the reader and explain recovery. Never advance before confirmation.

## Order of work

| Priority | Increment and cost | Acceptance check |
| --- | --- | --- |
| 1 · correctness | Small, frontend only. Fix the three empty-state cases, invalid-filter heading and retry controls. | A dataset switch cannot leave a hidden criterion. A stale page can be recovered in one action. Empty demo searches can be cleared within demo data. |
| 2 · review | Medium, frontend first. Prototype the reader above on Europe matches. Reuse existing snapshot-bound actions, newest-first order and server API boundary. | With long fictional text, each decision remains reachable without scrolling to the end. Back restores position, keyboard focus follows selection, Undo and stale-write recovery work at 320, 390 and 1440 px. |
| 3 · browse and coverage | Small independent changes. Expose page size, reduce mobile filter height, improve source warnings, contextualise the inspector and update the guide. | The existing `limit=20` returned 20 results. Allow 6, 20 and 50, reset page on size change and retain filters. EU browsing surfaces sponsorship before India-remote details. A partial demo run never raises an employer alert. |
| 4 · track entry points | Coordinate with the backend agent before adding counts or a new track. | Missing or draft profiles, incomplete collections and unavailable summaries have explicit states. No failed request becomes a zero count. |

**Trade-offs for discussion.** A sticky footer inside each expanded card is cheaper than a separate reader, but leaves a 36,561 px queue and no persistent place marker. Prefer the reader if a fictional long-list test confirms it saves navigation steps. Revisit if focus management or mobile back navigation becomes less reliable. A separate daily landing page would add an extra destination before the briefing exists. Keep direct links on Opportunities until both tracks can supply useful summaries.

**Backend handoff.** No changes are needed for the first fixes. The Europe All page rendered 90 forms and a decoded HTML response of about 2.63 MB. Avoid loading all descriptions just to put a count on the home screen. Start with a plain queue link. Discuss a lightweight count by review state, profile readiness and collection date, followed by a track-specific India response under [backlog #14](BACKLOG.md). If list size remains a problem, measure a summary response and lazy detail fetch. Keep the exact posting and snapshot identity, date basis, licence provenance and decision origin. Preserve D016, D017, D027 and D037–D039 in [Decisions](DECISIONS.md).

## Scope and limits

Production build at `d2b85bb`, local API and read-only PostgreSQL session. Chrome walkthrough on desktop and mobile, plus selected widths of 320, 768 and 1280 px. The completed trial, guide, sources, no results, invalid filters, missing route and API-offline states were included. The inspector’s keyboard tab navigation worked. No page-level horizontal overflow appeared on the routes measured. Offline Opportunities and Sources have retry controls but lack a top-level heading. Europe and Trial have headings but no dedicated retry. The completed trial has no in-content return to Europe.

The walkthrough did not measure owner task times or certify accessibility. No real decisions were submitted. The numbers describe this snapshot and should never be hard-coded into the interface. See [verification](VERIFICATION.md) for reproduction notes.
