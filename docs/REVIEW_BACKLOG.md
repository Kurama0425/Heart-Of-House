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
| OPEN | Frontend exposes only older create/edit controls | Add import, archive and template editing screens using FRONTEND_HANDOFF.md |
| OPEN | Preview/receipt retention has no cleanup policy | Keep local; decide retention before hosted operation |
| DEFERRED | Legacy migrations contain indexes redundant with UNIQUE indexes | Harmless for local use; remove later with a small reviewed migration after checking query plans |

- November 29: added focused browser regression for failed prep completion rollback, accurate progress, unchanged stored state after reload and successful persisted retry. Existing production rollback code retained. New revision CI pending.

- November 30: added checklist completion 503 rollback/progress/reload/retry regression alongside prep coverage in PR #13. No production or schema change; new revision CI pending.

- December 1: fixed failed prep GET being displayed as an empty day with a create form. A failed load now offers explicit retry and blocks list creation until a successful read. Browser regression verifies recovery of an existing checked task. Revision CI pending.

- December 2: added deterministic pending-save browser regression: hold prep PATCH, verify date/task/edit controls disabled, one write, controls restored and completion durable. No production changes; new revision CI pending.
