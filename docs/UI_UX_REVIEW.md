# Career Radar UI and UX review

27 December 2026 · Desktop first · Overall assessment **7.5 out of 10**

**Keep the table beside the reader.** It lets you compare roles without losing your place, and the pinned buttons keep decisions within reach during a long read. The biggest visual improvement would be to show each company once in grouped mode and give that space to the job titles.

**Fix two points of confusion first.** Undo can affect a different job from the one on screen. A visa summary can contradict the posting beneath it. Both can lead someone to act on the wrong information.

### Visual direction

| Element | Recommendation | Why it helps |
| --- | --- | --- |
| Surfaces | Keep the pale blue canvas `#E3EEFB` and list `#F5F9FF`. Try a white reader `#FFFFFF`. | White gives the long description a distinct reading area. |
| Selection | Try `#E1EDFF` with a 3 px left edge in `#3267B3`. Retain the keyboard focus outline. | A clear edge distinguishes selection from hover and the blue filters. |
| Typography | Keep Host Grotesk. Try 24–26 px semibold job headings, 16 px posting text and 15 px table titles. | Long descriptions gain legibility while the list stays compact. |
| Labels | Use 14 px column headings and 13–14 px secondary text. Show a sort cue on each sortable heading. | A user can see which columns respond to a click. |
| Actions | Keep green `#0B7351` for Search and Save. Keep Verify later and Dismiss neutral. | One primary action stands out. A reversible decision needs little visual alarm. |

### Scope

The review covers the merged redesign at `5f01fc6` and a separate preview of the India list in PR #2. Screenshots use fictional jobs. The score is a design judgment. The recommendations and visual study are proposals for discussion.

## Company grouping on a laptop

**Current design at 1280 × 720.** Eight full jobs fit. The same company name and initial repeat down the screen, and long titles wrap.

![Jobs abroad with repeated employer names and initials](assets/ux-review-2026-12-27/current.png)

**Design study at the same size.** Nine full jobs fit. All nine titles stay on one line. A blue edge marks the selected job, and a white panel separates the reader.

![Proposed grouped table with a single employer heading and wider job titles](assets/ux-review-2026-12-27/study.png)

Keep the company heading visible while scrolling within a group. For single-job groups, try an inline company name to save height. Restore the Company column when grouping is off. Compare both layouts with several small employers before adopting the change.

## Decisions and sponsorship evidence

### Undo can target a different job

After saving three roles, opening the Saved tab showed Payments. The footer still said “Saved · Undo”. Clicking Undo removed Capacity Management, the third row. The footer gave no indication that the action belonged to that role.

**Recommendation.** Name the affected job in the confirmation, for example “Saved Payments at Orbit · Undo”. Clear the message when the user switches tabs or deliberately selects another job. Keep it visible after automatic advance and reserve space so the decision buttons stay still.

### The visa summary can contradict its own evidence

A fictional Stockholm role said “We can sponsor visas for London only.” The summary and the Visa filter treated this as “Visa not mentioned”. A reviewer scanning the list could easily miss the location restriction.

![Visa not mentioned above a quote limiting sponsorship to London](assets/ux-review-2026-12-27/visa-evidence.png)

**Recommendation.** Label this case “Check location” and show the quote next to the summary. Reserve “Not mentioned” for an absence of visa wording. Distinguish a role offering sponsorship from a company holding a licence, including in the filters. Keep unconfirmed employer matches explicit.

## Browsing and smaller screens

### All jobs

At 1280 × 720, four full sample rows fit below two text fields and six dropdowns. Typing waits for Search, but changing a dropdown immediately submits the form, including any unfinished text.

![All jobs with six dropdowns and four fully visible sample jobs](assets/ux-review-2026-12-27/all-jobs.png)

Keep title, location, workplace and market in view. Put less frequent options behind “More filters” with an active count. Keep the dataset and removable filters visible. Let Search apply pending changes together so a reviewer can set several criteria in one pass.

### Show the evidence that matters for the selected market

For UK and Europe searches, lead with sponsorship. The current reader gives the largest warning to India-remote eligibility, even for a Stockholm job. Keep those details under Evidence. On India jobs, retain the quote explaining why a foreign posting accepts applicants in India. Use “Work model” and “View posting” for clearer labels.

### Narrow windows and phones

At 961 px, “Stockholm” and “Offered” broke inside words. Switch to fewer columns before labels split. At 390 px, Dismiss returned the browser to the top of the list, leaving the next reader and Undo over 8,000 px below. Give the reader a dedicated view with Back to results and restore the selected row on return.

## Response times and next steps

### Local Chrome measurements

| Interaction | Observed time | User experience |
| --- | --- | --- |
| Change jobs by arrow key | 47 ms median, 46–60 ms across 12 moves | Selection felt fast. Add a small keyboard hint. |
| Save and reach the next role | 268–387 ms across 3 saves | Keep controls steady and show “Saving…” during longer waits. |
| Change the workplace filter | 451–473 ms across 4 changes | The full reload interrupts comparison. Keep results visible while updating. |

The production build ran locally at 1280 × 720. The review queue used 73 fictional jobs and an in-memory service. All jobs used six sample records in a separate PostgreSQL test schema. Timings include browser automation overhead. These small samples describe a warm session and cannot predict live-data performance.

### Sources and Help

Keep the sortable Sources table, right-aligned counts and emphasis on failed runs. Pair the last successful date with “Last run succeeded” so an old collection does not sound current. On phones, replace bare counts such as “3 3 1” with “3 jobs · 3 remote · 1 missing”. Explain in Help how the review lists differ from All jobs and what Refresh reloads.

### Suggested order and acceptance checks

1. **Decision feedback.** Save three distinct jobs, switch tabs and select another row. Every visible Undo identifies its target and affects only that job.
2. **Visa wording.** Compare silent, location-limited, conflicting and explicit offers. The badge, filter, summary and quote agree in each case.
3. **Desktop design.** Compare grouped and flat lists at 961, 1024, 1280 and 1440 px. Titles stay readable, sort controls are discoverable and the selected row remains obvious with the mouse and keyboard.
4. **Filters and mobile recovery.** Apply several filters without submitting a partial search. At 390 px, dismiss a role mid-description and verify that the next title, confirmation and Undo remain in view.

For historical context, see the [earlier UX audit](UX_AUDIT.md) and the [design decisions](DECISIONS.md) under D037, D039 and D042.
