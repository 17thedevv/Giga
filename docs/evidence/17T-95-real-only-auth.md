# 17T-95 — Real-only authentication milestone

Status: **PARTIAL / NOT RELEASE READY**. Branch `refactor/17t-95-real-api-only`, based on Settings candidate `4c1dce934bab58188ad3e8de31104a4d797f6dd3`. Parent PR #62 still requires independent review. This stacked preparation preserves Settings/session recovery changes and does not approve or merge the parent.

## Compatibility assessment

| Old behavior | New behavior | Impact |
|---|---|---|
| AuthProvider chose real or mock session/login/logout by ApiMode | AuthProvider always uses realApiClient and session generation fencing | Owner-authorized removal of client Mock authentication; HTTP routes/DTOs unchanged |
| Login prefilled fixture credentials and exposed mode switching | Empty credentials and no mode UI on login | No automatic fixture account access |
| Delayed getMe could outlive session generation | Existing generation/current-session guards retained | Expiry/login/logout fencing remains required and tested |

No public API, backend auth semantics, cookie/CSRF contract, provider selection or database migration changes. API remains DRAFT. Test-only client stubs model authentication; no real provider or production request was sent.

## Verification

- New Real-only auth tests 4/4: legacy Mock storage cannot authenticate, empty login form, API-client login and expiry, stale session response ignored.
- Focused auth/Settings/session-generation regression 44/44 passed.
- Full web suite **529/529 passed** after migrating authentication fixtures; initial failures 7 then 1 are superseded by the final passing run.
- Typecheck, production build (93 modules), existing production security scan and diff check passed.
- The existing bundle scanner checks secrets/debug globals, **not complete removal of Mock runtime**. Its PASS does not establish Real-only bundle acceptance.

## Remaining release blockers

App/Layout, Chat, Settings, Skills, Personalization, Agent exports and fixture modules still contain ApiMode/mock branches. Remove these and ApiModeContext/Provider/type, restrict test adapters to tests, clean exact legacy storage keys, strengthen production bundle assertions, and migrate remaining mode-dependent tests. Browser UI matrix, HTTP fixture E2E, PostgreSQL and final integrated verification are not performed by this milestone. Do not claim Real-only completion or ship this intermediate tree.

## Real-only Settings, Skills and Personalization milestone — 2026-12-07

Production Layout no longer exposes desktop/mobile API switching. Account identity reports the authenticated session. Settings credential operations and usage always use the real client; malformed/unavailable usage fails closed. Removed source-mode fencing while preserving mount and monotonically increasing request IDs. Skills and Personalization now use only authenticated HTTP client methods.

Tests use explicit realApiClient spies backed by deterministic fixtures. Removed three obsolete Real/Mock switching cases, replacing them with four real-data boundary regressions: skills failure never loads fixtures, preferences failure never loads local preferences, old usage cannot overwrite newer usage, and failed usage never fabricates counters. Existing provider/BYOK selection and quota metadata contract remain unchanged.

Validation: focused Settings/BYOK/data tests 53/53; Skills tests 13/13; full web suite 530/530; `npm run typecheck`, `npm run build` (93 modules), `npm run test:production-security`, and `git diff --check` passed. No live provider call, production application write, migration or contract change. Browser visual acceptance remains NOT RUN.

Still incomplete: Chat and Agent source selection, App ApiModeProvider/context/type, test-only fixture relocation, exact legacy-storage cleanup, stronger no-fixture bundle assertion and final integration/UI acceptance. Existing bundle scanner passing is not proof that all Mock code is gone. PR remains Draft; independent review is absent.

## Real-only production-path cleanup — 2026-12-07

App has no API-mode provider; production ApiMode context/type removed. Chat has one real client and retains operation/route fencing, durable Stop semantics and authoritative generation reconciliation. Agent entry points directly render the existing HTTP API views. Production now exposes the authenticated control-plane UI rather than blanket hiding Agent under a build-mode flag; every mutation/mode remains constrained by backend capabilities. No backend flag, sandbox GO, endpoint, DTO or migration changed. The UI exposure requires independent review; it does not authorize live Execute.

Moved mock adapter, workspace/file/diff fixture values, obsolete approval fixture UI and source-mode test helper into `apps/web/tests/fixtures`; production has no imports of those files. Presentation types remain in a value-free production module. Removed synthetic usage and obsolete pending-merge usage screen. Startup removes only `giga_api_mode`, `giga_demo_workspaces_v1`, `giga_demo_runs_v1` from localStorage and `giga_mock_auth_active` from sessionStorage; theme and unrelated data survive. Blocked storage does not prevent startup.

Bundle scanner now rejects retired source selectors, known fixture identities/workspaces and fixture-mode UI, while allowing legitimate server `demoProviderBudget` contract metadata and warnings describing sample evidence. It does not claim a blanket ban on every occurrence of the word Demo. Four negative scanner cases and three storage cases added. Deterministic mocks are test-only and never production fallback.

Validation: full frontend 509/509; typecheck; build (87 modules); strengthened production-bundle security; diff check passed. Four initial failures were stale test spies on the removed source, remediated by explicit realApiClient fixtures. Twenty-eight obsolete Demo UI/source-switching cases were removed; 15 relevant Agent boundary/fixture-validation cases retained and existing real Agent coverage preserved. No live AI calls. Local Login browser screenshots at 1440x900 and 390x844 were actually captured and visually inspected: no horizontal overflow, no source toggle; DOM confirmed both fields empty. This is partial local Login evidence only, not authenticated/deployed acceptance or the full viewport/theme/zoom matrix.

Screenshots: [desktop](17T-95/login-desktop-1440x900.jpg), [mobile](17T-95/login-mobile-390x844.jpg). Browser access is available again. Full UI matrix, final integrated CI/PostgreSQL/Compose/audits, independent review and production migration approval remain open. Local Docker command is unavailable, so no new local PostgreSQL/Compose PASS is claimed.

### Compose remediation — 2026-12-07 09:53 Asia/Bangkok

Exact head 4551f10 Frontend CI passed (47737815696), Git checks passed, but Compose smoke 47737815731 failed at the browser stage. The harness still asserted that startup writes `giga_api_mode=real` and hides all Agent UI, conflicting with this owner's Real-only directive. Updated those assertions to require removal of the retired selector, no mode button, an authoritative not-found run, and disabled `runExecution`, `execute`, `cloudRuntime` capabilities. Provider/auth/persistence/restore checks retained. This cross-boundary test edit is required to verify the frontend integration in the real Compose topology; no infrastructure permission or runtime flag changed. Local syntax/config validation passed; full Compose rerun remains CI-only because Docker CLI is absent locally. Do not count the failed run as PASS.
