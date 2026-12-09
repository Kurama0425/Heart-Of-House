# Development log

## 2026-11-27

Verified main a2041e2 (prep wording PR #8 merged), roadmap, review backlog and all four open PR heads. Finished verification of request parsing reliability PR #12: full CI passed on 7eb4827, including PostgreSQL migrations/tests, frontend tests/build and Chromium workflow. Existing regression checks malformed 200/502 responses, API error preservation and a valid payload. No database changes or test weakening.

Evidence:
- PR #12: https://github.com/Kurama0425/Heart-Of-House/actions/runs/45887885172
- PR #9 head 5cd6db3: https://github.com/Kurama0425/Heart-Of-House/actions/runs/44944237450
- PR #10 head 1c260e9: https://github.com/Kurama0425/Heart-Of-House/actions/runs/45255012597
- PR #11 latest head 6f0812b: https://github.com/Kurama0425/Heart-Of-House/actions/runs/45727363365

No current inspected PR head is red. These checks do not prove Sean's installed database/runtime or hosted security. Documentation follow-up triggers a fresh CI run; implementation verification above applies to 7eb4827. No PR merged. Next: CSV preview/confirm frontend using the existing API contract after maintaining green checks.

## 2026-11-28

Inspected main a2041e2 and latest heads of PRs #9–#12; all four current PR workflow runs passed before this change. Added browser failure/retry regression to PR #12: malformed HTTP-200 HTML must not clear an ingredient draft or show a saved record. Retry uses the real API/PostgreSQL. No tests skipped or schema/data changes. New revision CI pending; next step verify full workflow before advancing CSV import UI.

Verification: full Kitchen checks passed on 00cfa5d, including the new malformed-save/retry browser regression and real PostgreSQL workflow: https://github.com/Kurama0425/Heart-Of-House/actions/runs/46186227030. Local five frontend tests, TypeScript/Vite build and diff check passed. This result-recording follow-up changes documentation only.

## 2026-11-29

Inspected main a2041e2, roadmap/backlog and current open PR heads #9 5cd6db3, #10 1c260e9, #11 6f0812b, #12 c3244f6. All inspected PR heads have successful Kitchen checks. Added isolated prep browser regression: simulate a 503 completion save, verify unchecked rollback and 0/1 progress, reload to verify no persisted false success, retry against real API, then reload to verify completion. No production code, data or test-skip changes. Local four frontend tests and TypeScript/Vite build passed; diff check clean. Full CI pending for this revision. Next: verify CI, then CSV import UI. This file starts from main; PR #12 has a separate unmerged log that needs reconciliation at integration.

Full CI passed on 8ca6baf: https://github.com/Kurama0425/Heart-Of-House/actions/runs/46305241586, including PostgreSQL, migration/seed repeat checks, builds and both Chromium workflows. This result-recording follow-up changes documentation only.

## 2026-11-30

Inspected unchanged main a2041e2, roadmap/review backlog, open PRs #9–#13 and their actual current heads; all five have passing Kitchen checks, no current failure to repair. Extended PR #13 with isolated checklist completion failure coverage: 503 must restore unchecked/progress state, reload must show no saved false success, successful retry must persist after reload. Local four frontend tests and TypeScript/Vite build passed; diff check clean. No test skips or data/schema changes. New revision CI pending. Next: CSV import UI; integration must reconcile development logs from PR #12/#13.

Verification: full Kitchen checks passed on 9d391e7: https://github.com/Kurama0425/Heart-Of-House/actions/runs/46506130239 including PostgreSQL, migrations/seeds, builds and three Chromium workflows. This follow-up records the result only.

Follow-up diagnosis: run 46506453323 failed in prep-rollback.spec.ts:17 because Playwright check() requires a checked final state while the intentionally failed save can already have rolled back. Changed only the failing-save action to click(); explicit unchecked, error, progress and database assertions remain. Successful retry still uses check(). No assertion removed. Checklist regression passed in that run. New head CI pending.

## 2026-12-01

Inspected main a2041e2, roadmap/backlog and current open heads #9–#13; all have successful CI. Fixed a real prep failure-state issue: a failed GET no longer presents list creation as if no list exists. Separate load-failure state and Retry prep load action preserve the distinction; normal empty-day creation remains available after successful GET. Browser regression injects one GET 503 then retries against PostgreSQL and verifies the existing completed task. Four local frontend tests, TypeScript/Vite build and diff check passed. No data/schema changes. Full revision CI pending. Next: verify recovery path, then CSV import UI.

Verification: run 46734492332 initially failed because one-shot GET interception did not reliably hold the failure through development duplicate reads. Replaced the query glob with a URL predicate and kept GET failure active until explicit unroute before retry; all recovery assertions remain. Full Kitchen checks passed on 2120276: https://github.com/Kurama0425/Heart-Of-House/actions/runs/46734868004, including three Chromium workflows, PostgreSQL and builds. This follow-up records results only.

## 2026-12-02

Inspected main a2041e2, roadmap/backlog, all five current PR heads #9–#13 and PR #13 discussion (no comments); all inspected current heads green. Added a gated-request browser regression to PR #13 verifying pending prep PATCH disables date/checkbox/edit controls, issues one write, restores controls after server response and persists completion after reload. No sleeps in test, no test skipping or production/schema changes. Four local frontend tests, TypeScript/Vite build and diff check passed. New revision CI pending. Next: verify guard coverage, then CSV import UI. Main checks remain indirectly covered by branch workflows; installed runtime not verified.

Full Kitchen checks passed on 6be3b6f: https://github.com/Kurama0425/Heart-Of-House/actions/runs/46964355277 including real PostgreSQL, repeated migrations/seeds, builds and four Chromium workflows. This follow-up only records that result.

Dated December follow-ups are in `docs/development/`. The integration reconciliation preserves both original PR logs above.
