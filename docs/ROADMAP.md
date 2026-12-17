# Heart of House Roadmap

## Product focus

A practical kitchen tool for one independent local restaurant. Design it so a small
collection of locations could be supported later, without building chain-management
infrastructure now. The first goal is a useful portfolio demo that a local kitchen
could try alongside its existing tools.

## Completed foundation

- [x] Repository, architecture, and TypeScript/Express API
- [x] Database-aware health endpoint and PostgreSQL connection pool
- [x] Initial schema and repeatable migrations
- [x] Restaurant creation, listing, and lookup with validation
- [x] Automated HTTP tests with an injected database
- [x] React/Vite kitchen dashboard shell
- [x] Responsive navigation and live API/database status

The existing broader schema is retained as groundwork; it does not make every
table a current product commitment.

## First usable version — Recipes, costing, and prep

- [x] Minimal restaurant lookup and profile updates
  - [x] Lookup by ID with validation and automated HTTP tests
  - [x] Validated profile update API; kitchen name editor
- [x] Ingredient catalog: React form/list, restaurant-scoped create/list API, PostgreSQL persistence and input validation
- [x] Compatible recipe unit conversions (weight and US volume; normalized to purchase units)
- [x] Ingredient cost per purchase unit: live form preview and catalog column
- [x] Recipe creation, instructions, yield, ingredient quantities, saved list/detail
- [x] Recipe editing: load a saved recipe, replace its details/ingredients atomically, and refresh food costs
- [x] Batch cost, yield, and cost per portion
- [x] Simple recipe and costing screens
- [x] Daily prep lists: dated free-form tasks with persistent completion status
- [x] Opening and closing checklists: reusable templates and fresh dated shift runs with persistent completion
- [ ] Simple staff directory (names, roles, contact details), after core kitchen tools

Build one small finished increment at a time. Prefer a complete recipe-costing
workflow before starting several unrelated modules.

## Necessary quality and demo work

- [x] PostgreSQL workflow tests and CI (execution status in INTEGRATION_STATUS.md)
- [x] Opt-in fictional demo kitchen/ingredients seed; skips existing kitchens
- [x] Exact local setup, migrations, startup, troubleshooting and CI checks
- [x] Basic responsive interface
- [ ] Authentication and restaurant access controls before real operational/contact data is hosted
- [ ] Simple deployment, backup, and recovery instructions before a real pilot
- [ ] Screenshots and a short portfolio case study

## Deferred — Reconsider only after kitchen feedback

- Scheduling, availability, and labor management
- Payroll, payments, and messaging
- Advanced inventory, purchasing, and waste analytics
- Large reporting dashboards and integrations
- Enterprise administration and chain-wide management

## Next build target

**Frontend CSV upload/preview/confirm is in review in PR #15:** includes explicit confirmation, validated receipts, catalog refresh and same-ID recovery after a lost response. Saved previews now reopen from history for review; expired plans remain readable without confirmation. Full Kitchen checks passed on 626fc19 (run 48147841862). After integration, build archive controls and routine editing using FRONTEND_HANDOFF.md. Hosting still requires authentication and restaurant authorization.

Restaurant profile editing remains useful but no longer blocks the kitchen workflow.

Restaurant deletion is not required for the first version; avoid cascading removal
of kitchen data. Keep existing working code and narrow future development instead
of removing useful foundations.

- [x] Dashboard first-run restaurant setup: create a kitchen and unlock Ingredients/Recipes without API commands or refreshing.

- [x] Import preparation: original measurements, normalized ingredient-name uniqueness, optional unknown prices (migration 004). CSV preview/confirm backend is implemented; upload UI remains pending.

## Backend-ready checkpoint

- [x] Immutable ingredient/recipe CSV preview and explicit transactional confirmation
- [x] Durable idempotent receipts, source conflicts, stale/expired plans and import history
- [x] Ingredient/recipe lookup, archive/restore, and archived record browsing
- [x] Partial kitchen profiles, prep task wording edits, checklist template editing
- [x] Original measurements, unknown prices, normalized names and conversion guards
- [x] Real PostgreSQL concurrency/rollback/import/core tests and separate-process migration checks
- [x] Stable local API contract and chef-friendly frontend handoff
- [ ] Frontend import wizard, archive controls, template editor and pricing improvements

Completion verification for the sprint is tracked in BACKEND_SPRINT_STATUS.md;
unchecked hosting/security work remains a separate scope, not a claim of production readiness.

## Frontend consolidation candidate — December 9, 2026

PR #16 combines the exact reviewed heads of PRs #9–#15 and preserves main's prep editor. Full combined CI passed on 31587e5 (run 48391800561), including
14 browser workflows and real PostgreSQL checks. Review the source-head ledger in
FRONTEND_INTEGRATION_STATUS.md before an authorized merge. Source PRs and main
remain unchanged. Archive/restore and routine-template editing remain next.

Prep read validation is implemented for review in PR #21 (fix/prep-response-validation),
a separate child of PR #16 alongside the editor/lifecycle work. Only explicit
prep_list null means an empty day; malformed records/tasks and wrong-date payloads
show the existing retry state. Stale date requests abort. Fourteen local frontend
tests/build pass; full CI passed on 1848fe8 in run 49631735606, including
17 browser workflows and real PostgreSQL. Next: validate the authorized consolidated
frontend and extend mutation acknowledgement recovery separately.

Prep creation recovery is implemented for review in PR #22 (fix/prep-create-recovery),
stacked on PR #21. An unconfirmed save retains the in-memory draft and locks date
and create controls until Check saved prep list resolves the selected day. A saved
list is reopened without another POST; a confirmed empty day permits explicit retry.
Fifteen local frontend tests/build pass; full CI passed on 9e80f4c
in run 49888973073 with real PostgreSQL and 19 browser workflows. Next: validate task-update
acknowledgements and reconcile the frontend stack after authorized base merges.

Prep task acknowledgement validation is implemented for review on
PR #23 (fix/prep-task-acknowledgements), stacked on PR #22. Completion and wording changes
require a matching saved task and requested value before confirmation. Failed
completion reverts locally; failed wording keeps the draft. Explicit retries send
the same absolute value, including after the server saved an unreadable result.
Sixteen local frontend tests/build pass; full CI passed on a527d7d
in run 50142441539 with real PostgreSQL and 21 browser workflows. Next: reconcile and test
the complete frontend after authorized base merges; checklist acknowledgements
remain a separate reliability slice.
