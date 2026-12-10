# Frontend integration review — 2026-12-09

This is a separate review branch. Main and source PR branches remain unchanged; no PR is merged or closed. The combined tree is based on main a2041e2 and preserves its prep wording editor and browser assertions. Older source branches use merge-base diffs, so their older prep files do not replace main's implementation.

| PR | Exact source head | Scope |
|---|---|---|
| #9 | 5cd6db34690b05534a0491e2306121a0287f4782 | Recipe search |
| #10 | 1c260e933021b48a60e27bd7b3cf3aea4e738751 | Unpriced ingredient filter |
| #11 | 6f0812b87e5a06fef2c034d0e8e4b61dc229c454 | Routine preview |
| #12 | c3244f662bc4ef131d1cb017cf74680062d6668f | Malformed API response rejection |
| #13 | 224b7b758d049c326bcbc0727ae7107e109a73b7 | Prep load recovery and prep/checklist rollback/pending guards |
| #14 | 146cce9e806de9e7b1373de0463fabc9a2231460 | Tiny positive ingredient cost display |
| #15 | fc673aa211b9234904a3af987b17b217ab05b16f | CSV preview/confirm/recovery/history |

All source heads had passing CI when inspected. Resolved the ingredient component signature conflict by retaining both catalogRevision refresh and onlyUnpriced state. Combined all additions to the primary kitchen browser test and both appended pricing/routine tests; retained every separate regression file. Combined PR #12/#13 development logs, and retained PR #14 dated logs. Source history is documented here rather than marking unmerged PRs as merged.

Local: 11 frontend unit tests and TypeScript/Vite build passed. Diff checks passed. Added a browser integration regression for CSV import with unpriced filtering and recipe search active, then price entry, recipe cost refresh, original measurements and reload. Full Kitchen checks passed on 31587e5: https://github.com/Kurama0425/Heart-Of-House/actions/runs/48391800561, including real PostgreSQL, repeated migrations/seeds, API/web tests/builds and all 14 Chromium workflows. No API/schema, migration, hosted-security or CI configuration changes. Authentication/restaurant authorization and backup/recovery remain required before hosted operational data.

Combined CI has passed; review this branch as a consolidation candidate. Sean's authorization is required before merging anything into main; do not independently merge source PRs over this branch without comparing their recorded heads.

Consolidation candidate: https://github.com/Kurama0425/Heart-Of-House/pull/16. Source PRs #9–#15 remain open and their heads unchanged. Review this PR as a single proposed integration; after any authorized main merge, reconcile/close source PRs explicitly rather than merging duplicate patches.

## Reliability follow-up — 2026-12-10

Beyond the recorded source snapshots, this branch now fixes failed checklist loads: explicit failure/retry state, no false empty-day claim or creation controls until successful reads, aborted stale requests and basic response-array validation. Browser regression covers template/run 503s, malformed run arrays, restoration of a completed run and legitimate empty-date behavior with no automatic writes. Local 11 frontend tests and production build pass; full Kitchen checks passed on c5c30f1 (run 48632364605), including all 15 Chromium workflows and real PostgreSQL checks. Source PR heads and main remain unchanged.
