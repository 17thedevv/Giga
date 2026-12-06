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
