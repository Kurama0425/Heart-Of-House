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

Ingredient archive/restore is implemented for review on feat/ingredient-archive,
stacked on PR #16 independently of routine-editor PR #17. Default active-only lists,
archived-row restoration and protected recipe references use the existing API.
PR #18 full CI passed on 3a01a47 (run 49018603610), including 16 browser
workflows. It remains a sibling of PR #17; recipe archive/restore UI is next.

Recipe archive/restore UI is implemented for review in PR #19 (feat/recipe-archive),
stacked on PR #18 (which stacks on PR #16); sibling routine editor PR #17 remains
separate. Archive recipes before their ingredients; restore ingredients before
recipes. Original measurements/instructions/yield remain unchanged. Full CI
passed on 1af21c2 in run 49155835980, including 17 browser workflows. Next: review the lifecycle stack and verify together after authorized
base merges; authentication/restaurant authorization still blocks hosted data.

Read-only batch planning is implemented for review in PR #20 (feat/recipe-batch-plan),
stacked on PR #19. A cook enters a target yield and sees scaled original-unit
quantities and estimated batch cost without changing the recipe. Unknown cost
stays unavailable, true zero stays free, and small quantities never display as
zero. Fifteen local frontend tests/build pass; full CI passed on 2324dc9
in run 49377238367 with 18 browser workflows and real PostgreSQL. Next: verify this
workflow in the authorized integration stack, then improve kitchen prep usability.
