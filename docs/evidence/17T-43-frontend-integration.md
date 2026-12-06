# 17T-43 Frontend integration and regression evidence

- **Branch:** `test/17t-43-frontend-integration`
- **Base:** `7c636de7d70d48b1b589a5b2356b3b62f48b98ba`
- **Scope:** deterministic frontend test coverage only. No API, contract, database, cloud, credential, or provider changes.

## New application-level coverage

`apps/web/tests/app-core-flows.integration.test.tsx` mounts the actual `AppRoutes` tree with Theme, API mode, Auth, and Router providers:

- Mock Chat reaches the message composer, identifies fixture-backed mode, and makes no `fetch` or Real client calls.
- A Real settings request that returns 401 routes the authenticated app to Login and does not call the Mock session or credential adapters.

The test uses synthetic identity data and a stubbed fetch response. It uses the existing Vitest and Testing Library stack; it makes no provider or network calls.

## Existing flow coverage retained

The existing focused suites already cover the requested feature behaviors, so this change does not duplicate them:

- Chat prompt, streaming, loading/empty/error, cancellation, retry/regenerate, duplicate actions, and stale-response fencing: `chat-conversation-streaming.test.tsx`, `chat-generation-controls.test.tsx`, `chat-stream.test.tsx`.
- Credential add/replace/delete, validation, masking, errors, and Real/Mock isolation: `byok-settings.test.tsx`.
- Capability-driven reasoning: `chat-reasoning-controls.test.tsx`.
- Workspace, approval, diff, timeline, verification, and empty/error Agent states: `agent-workspace-ux.test.tsx`, `agent-real-views.test.tsx`, `agent-change-review.test.tsx`, `agent-diff-viewer.test.tsx`, `agent-run-timeline.test.tsx`, `agent-durable-verification.test.tsx`, `agent-verification-panel.test.tsx`.
- Route/auth, keyboard, accessible names, and visible status/error behavior: `auth-guard.test.tsx`, `app-core-flows.integration.test.tsx`, and the feature suites above.

## Verification

Ran from `apps/web` on this branch:

| Command | Result |
|---|---|
| `npm test -- --reporter=dot tests/app-core-flows.integration.test.tsx` | PASS, 2/2 tests |
| `npm test -- --reporter=dot` | PASS, 504/504 tests across 30 files |
| `npm run typecheck` | PASS |
| `npm run build` | PASS |
| `npm run test:production-security` | PASS, one JavaScript asset checked |
| `git diff --check` | PASS |

The existing full suite emits React `act(...)` warnings in earlier Chat/Auth tests; no test failed. `package.json` has no lint script, so lint was not run.

## Limits and gates

### V1 freeze stabilization — 2026-12-07

The earlier T58 worktree full suite intermittently failed the Chat finalization assertion (506/507); its isolated Chat file passed. A fresh baseline on this T43 branch passed 504/504, so no production defect or universal reproduction is claimed. The finalization fixture now explicitly waits for stream admission before delivering all three deltas in one controlled React `act` batch. This removes creation/navigation scheduling from the final-answer assertion while retaining the same lossless accumulation and exactly-one-persisted-answer assertions. No runtime code, timeout increase, skipped assertion or API change was introduced.

After this change: focused Chat suite 3/3, full frontend suite 504/504, typecheck, production build (88 modules), production bundle security and diff check passed locally. Existing `act` warnings remain. New commit CI and independent review are still required. Raw JSON runner output is local scratch and is not included in the commit.

This is local deterministic test evidence. It does not claim deployed browser acceptance or replace the separate browser E2E/release gates. Exact-head CI passed at implementation commit `cf8df56a1195654ccaa8c50e2d3f24a087ff3320`: [frontend](https://github.com/17thedevv/Giga/actions/runs/47700219257), [Compose](https://github.com/17thedevv/Giga/actions/runs/47700219146), and [Git conventions](https://github.com/17thedevv/Giga/actions/runs/47700219182). Independent peer review remains pending; keep the PR Draft until review.
