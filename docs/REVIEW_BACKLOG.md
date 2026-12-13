# Review backlog
| Status | Finding | Follow-up |
|---|---|---|
| FIXED | Independent restaurant selectors and empty-kitchen blocker | Shared persistent selection, setup form and opt-in seed in PR #5 |
| FIXED | Stale prep/checklist date records and overlapping task writes | October 14 main fix integrated; PR #5 uses serialized mutations and clears stale records |
| FIXED | Only mocked SQL coverage | PostgreSQL workflow suite passed in CI run 38618686952 |
| FIXED | Browser workflow needs final passing run | CI run 38619253553 passed create/edit/save/reload |
| FIXED | Recipe detail could mix an old yield with newly edited ingredient costs | PR #7 uses one repeatable-read snapshot; PostgreSQL regression and full CI passed in run 38644973634 |
| DEFERRED | Broader browser failure/race-path coverage | Current stale-data and mutation guards were reviewed; add focused failed-request/date-switch tests while expanding the frontend |
| DEFERRED | No authentication or restaurant authorization | Required before hosted operational data |
| FIXED | Recipe input measurements lost after normalization | Integrated f9731bd original measurement fields; verified in CI run 38620326532 |
| FIXED | Case-sensitive ingredient duplicates and unknown-price semantics | Integrated nullable prices and normalized uniqueness; legacy duplicates stop migration for manual reconciliation |
| FIXED | Concurrent migration processes can race | Dedicated locked connection; separate CLI process, rollback and legacy-data tests verified in sprint CI |
| FIXED | Bulk import was only a document | Preview/confirm API with immutable plans, transactional writes, idempotent receipts and scoped history |
| FIXED | Recipe/purchase unit decisions could race | Ingredient share/update locks and current-unit SQL checks; real blocked-editor regression test |
| FIXED | Payload-limit test used obsolete threshold | Test now exceeds the actual 256 KiB ordinary JSON limit; import limit has its own test |
| FIXED | Template routines could not be edited | Transactional template PUT; past runs remain unchanged |
| IN REVIEW / OPEN | Frontend exposes only older create/edit controls | CSV upload/preview/confirm/receipt/history in PR #15; archive controls in PR #18 and its recipe follow-up; template editor in PR #17 |
| OPEN | Preview/receipt retention has no cleanup policy | Keep local; decide retention before hosted operation |
| DEFERRED | Legacy migrations contain indexes redundant with UNIQUE indexes | Harmless for local use; remove later with a small reviewed migration after checking query plans |
| IN REVIEW | CSV files could not be checked or confirmed from the dashboard | PR #15 implements upload, server preview with errors/warnings and original/costing measures, explicit confirmation, receipts and catalog/history refresh; full CI passed on c586ab7 (run 47907800373) |
| IN REVIEW | Ambiguous confirmation responses could lose their retry reference | PR #15 persists the same ID per API/kitchen/browser, restores explicit retry after reload, blocks replacement until resolved and requires fresh preview on real 409; browser regressions passed including server-committed/truncated response and no duplicates |
| IN REVIEW | Saved previews could not be reopened after reload | PR #15 now reads/reviews a selected saved plan before explicit confirmation; failed reads retry, expired plans stay readable without confirmation, and uncertain confirmations block replacement review; nine local tests/build pass and full CI passed on 626fc19 in run 48147841862; earlier apt download delay resolved without weakening checks |
| IN REVIEW | Individually green frontend slices were not tested together | Separate integration/frontend-kitchen-review combines exact heads #9–#15; preserves main prep editor, reconciles ingredient filter/import-refresh conflict and both historical development logs; full combined CI passed on 31587e5 (run 48391800561), including all 14 browser workflows; consolidation candidate PR #16 |
| IN REVIEW | Search, unpriced filter and imported recipe costs need combined verification | New real-API browser flow imports with both filters active, prices an unknown ingredient and verifies current costs, original measures and reload; no source PR/main writes |
| IN REVIEW | Failed checklist reads claimed an empty day and exposed creation controls | PR #16 follow-up adds explicit load-failure state, retry, aborted stale reads and response-array validation; failed reads hide empty-day claims and creation/start forms; local 11 tests/build pass; full CI passed on c5c30f1, run 48632364605, with 15 browser workflows and real PostgreSQL |
| IN REVIEW | Ingredient archive/restore was only exposed by API | PR #18 (feat/ingredient-archive) is stacked on PR #16 independently of routine-editor PR #17; PATCH status controls, archived-row view, read retry and pending guards preserve purchases; active-recipe protection stays server-enforced; local 11 tests/build pass; full CI passed on 3a01a47 in run 49018603610 with 16 browser workflows |
| IN REVIEW | Recipe archive/restore required API commands and blocked the ingredient lifecycle | PR #19 (feat/recipe-archive) stacks on PR #18; active-only default, archived browsing, restore dependency errors, read retry and serialized writes retain original instructions/yield/measurements; local 11 tests/build pass; full CI passed on 1af21c2 in run 49155835980 with 17 browser workflows and real PostgreSQL |
