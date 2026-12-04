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

- December 3: fixed positive ingredient unit costs below $0.0001 displaying as $0.00. Display now uses <$0.0001, consistent with recipe costing; actual quantity/price/calculation values remain unchanged. Regression covers threshold, zero and unknown. CI pending.

- December 4: added real browser coverage for tiny-positive, free and unknown ingredient unit costs in live preview, saved catalog and reload. PR #14 remains separate from unpriced filter PR #10. New revision CI pending.
