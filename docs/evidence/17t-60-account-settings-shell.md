# 17T-60 — Unify account, provider settings and session-expiry UX

**Status:** Draft frontend implementation; independent review pending. The initial implementation sections below are historical; the December 5 checkpoint supersedes their dependency status.\
**Branch:** `feat/17t-60-account-settings-shell`\
**Base:** `origin/main` at `c3749f757acdcdc71c1afb359be9fd5dc493f9d3`.\
**Code commit:** `24ca54efeda1ccf11de86f4ab4ff3167d66fbce8`.\
**Owner:** Thư (`thuac`) · **Backend/DTO Reviewer:** Trà.

## Scope and architecture

This change delivers a unified Central Settings experience for Giga (`apps/web`) without modifying any backend routes, shared contracts (`packages/contracts`), database migrations, or cloud configuration:

1. **Unified Settings navigation (`/settings`):**
   - Consolidates **Account**, **AI Providers & Credentials**, **Personalization**, and **Appearance** into a responsive two-column shell on desktop (`role="tablist"` with `ArrowUp`/`ArrowDown`/`Home`/`End` keyboard navigation) and a collapsible **Mobile Settings Menu** (`<= 768px`, `44px` touch targets, closes on selection and `Escape`).
   - Preserves backward compatibility with existing `/settings` (defaults to `providers`), `/personalization`, and `/skills` routes, while supporting deep-linking via `/settings?section=account|providers|personalization|appearance` and account-menu shortcuts in `Layout.tsx`.
2. **Consistent authentication, voluntary sign-out, and session-expiry UX:**
   - Voluntary sign-out (from both `AccountSettingsPanel` and `Layout`) clears `sessionExpired` and replaces history state on `/login` so a prior user's private `returnTo` route is never leaked to the next sign-in and no false "session expired" banner appears.
   - HTTP `401` session expiration sanitizes `returnTo` through `sanitizeReturnTarget()` (preserving allowlisted `/settings?section=...` targets while stripping untrusted query parameters such as accidental secrets), routes to `/login` with explicit no-auto-replay guidance, and restores navigation after sign-in without replaying interrupted state-changing requests.
   - `SessionExpiredModal` associates accessible `<label>`/`id` pairs, clears the password input on failed re-authentication, and states clearly that state-changing requests are never replayed automatically.
   - HTTP `403` (`FORBIDDEN` / `CSRF_MISMATCH`) and HTTP `409` (`CONFLICT`) are handled explicitly in Settings and Personalization without secondary reconciliation reads after `401`/`403` and with explicit user-initiated refresh recovery on `409`.
3. **Gemini BYOK & Giga Platform Key separation:**
   - Reuses `GeminiProviderCard`, `SaveCredentialModal`, and `DeleteCredentialModal`, preserving metadata-only display (`displayHint`, status, validation timestamp), zero plaintext secret exposure in DOM/URL/`history.state`/`localStorage`/`sessionStorage`, and no silent fallback from BYOK to Giga Platform Key when BYOK is missing or invalid.
4. **Giga Key Usage integration (`17T-93` dependency boundary):**
   - Backend dependency **Linear 17T-93** (PR #60, branch `feat/17t-93-giga-key-usage`) is still **In Review** and **not merged on `main`**.
   - `chat-usage-model.ts` and `GigaKeyUsageCard.tsx` implement strict runtime projection and UI states aligned with the reviewed candidate `ChatUsageResponse` contract (including UTC daily quota, Platform vs BYOK counts, optional `demoProviderBudget` with nullable `unavailable` counters, `401`/`429` quota & concurrency/`503` handling) and `ChatView.tsx` maps the candidate `17T-93` chat error codes.
   - **Fail-closed Real mode:** When no `usageLoader` is injected in Real mode, `GigaKeyUsageCard` stays explicitly in **`Pending 17T-93`** state — it does **not** call unmerged `GET /api/v1/me/chat-usage` and never falls back to Mock fixtures.
   - **Mock/Demo mode:** Displays a clearly labeled **`Demo fixture`** usage card synchronized with active key mode and credential status.

## Threat model and security controls

| Surface | Threat / failure mode | Control implemented | Verification |
| --- | --- | --- | --- |
| Gemini BYOK credentials | Plaintext API key leaked into DOM, URL, `history.state`, `localStorage`, `sessionStorage`, or error messages | Metadata-only rendering; `SaveCredentialModal` clears input on save/dismiss; `sanitizeReturnTarget()` strips non-allowlisted query parameters before writing `history.state`; `classifySettingsApiError()` sanitizes untrusted error text | `account-settings-shell.test.tsx` (zero secret across all 4 tabs, URL, `history.state`, storage); `byok-settings.test.tsx` Scenario 4 & 15 |
| BYOK failure handling | Silent fallback to Giga Platform Key when BYOK key is missing, invalid, or upstream fails | Explicit BYOK configuration/invalid error banners; `503`/`429` preserve prior validity without switching modes | `byok-settings.test.tsx` Scenarios 7, 8, 10, P1 regressions; `account-settings-shell.test.tsx` |
| Session expiry (`401`) & voluntary logout | Stale session UI remains visible; interrupted `PUT`/`POST` replayed silently; prior user's private `returnTo` leaked after voluntary sign-out | `SESSION_EXPIRED_EVENT` clears protected state and routes to `/login`; no automatic replay of mutations; voluntary logout resets `sessionExpired` and clears `history.state.returnTo` via `navigate('/login', true)` | `account-settings-shell.test.tsx` (`PUT` call count remains `1` after 401 + re-login; voluntary sign-out clears `returnTo`); `auth-guard.test.tsx`; `session-generation.test.tsx` |
| Authorization / conflict (`403`, `409`) | Secondary protected reads fired after `401`/`403`; silent overwrite on concurrent edits | `SettingsView` skips secondary reconciliation on `401`/`403`/`409`; `409` displays explicit `Refresh Settings` action; `PersonalizationView` preserves CAS `expectedRevision` conflict handling | `account-settings-shell.test.tsx`; `skills-personalization.test.tsx` |
| Unmerged backend dependency (`17T-93`) | Calling unmerged `/api/v1/me/chat-usage` in Real mode or silently showing Demo numbers as real quota | Fail-closed `Pending 17T-93` panel in Real mode with zero fetch to `/api/v1/me/chat-usage`; Demo fixture explicitly badged `Demo fixture` in Mock mode; strict allowlist projection in `projectChatUsageResponse()` strips unknown fields and preserves `null` unavailable counters without coercing to `0` | `account-settings-shell.test.tsx` (asserts zero `chat-usage` requests in Real mode; strict DTO projection & null-counter tests) |
| Accessibility & responsive layout | Keyboard traps, non-semantic clickable cards, unlabeled modal inputs, mobile overflow | Semantic `role="tablist"` with roving `tabIndex` and `Arrow`/`Home`/`End` navigation; semantic `<button aria-pressed>` cards in `PersonalizationView` and `AppearanceSettingsPanel`; `id`/`htmlFor` pairing in `SessionExpiredModal`; collapsible Mobile Settings menu (`44px` height, `Escape` close) | `account-settings-shell.test.tsx` + live Desktop (`1280x800`) and Mobile (`390x844`) browser QA |

## Implementation and test file mapping

- `apps/web/src/app/router.tsx`: allowlist-based `sanitizeReturnTarget()` preserving `/settings?section=...`, stripping untrusted query parameters, and clearing `history.state.returnTo` on `navigate('/login', true)`.
- `apps/web/src/app/context/AuthContext.tsx`: clears `sessionExpired` during voluntary `logout()`.
- `apps/web/src/app/Layout.tsx`: voluntary sign-out redirects cleanly to `/login` with replace semantics; Account menu links directly to `/settings?section=account` and `/settings?section=providers`.
- `apps/web/src/features/auth/LoginView.tsx`: session-expired banner explicitly states interrupted changes were not replayed automatically.
- `apps/web/src/features/auth/SessionExpiredModal.tsx`: accessible input `id` attributes, clears password on failed re-auth, explicit no-auto-replay guidance.
- `apps/web/src/features/chat/ChatView.tsx`: exports `describeChatError()` and maps `17T-93` error codes (`CHAT_USER_QUOTA_EXHAUSTED`, `CHAT_PLATFORM_QUOTA_EXHAUSTED`, `CHAT_CONCURRENCY_LIMIT`, `DEMO_PROVIDER_BUDGET_EXHAUSTED`, `DEMO_PROVIDER_BUDGET_UNAVAILABLE`, `PROVIDER_FAILURE`).
- `apps/web/src/features/settings/chat-usage-model.ts`: candidate `ChatUsageResponse` / `DemoProviderBudget` types, strict `projectChatUsageResponse()`, `classifySettingsApiError()`, `buildDemoChatUsageFixture()`, `formatUtcResetTimestamp()`.
- `apps/web/src/features/settings/AccountSettingsPanel.tsx`: account identity metadata, quick Settings shortcuts, session security summary, confirmation modal for voluntary sign-out.
- `apps/web/src/features/settings/AppearanceSettingsPanel.tsx`: Warm Light / Warm Dark theme selector with `aria-pressed` state and browser-storage boundary note.
- `apps/web/src/features/settings/GigaKeyUsageCard.tsx`: `pending-backend`, `loading`, `error` (`401`/`429`/`503`), and `ready` states for Platform daily quota, BYOK usage, UTC reset time, and optional `demoProviderBudget`.
- `apps/web/src/features/settings/SettingsView.tsx` & `index.ts`: unified 4-section Settings shell, URL sync including browser Back to `/settings`, desktop keyboard tablist, mobile Settings menu, `401`/`403`/`409`/`429`/`503` handling, and fail-closed `17T-93` usage card integration.
- `apps/web/src/features/skills/PersonalizationView.tsx`: semantic `<button aria-pressed>` preference cards, operation/mode fencing, retryable initial load error UI, and consistent `401`/`403`/`409`/`503` handling.
- `apps/web/src/styles/workspace.css`: responsive Settings shell, Account, Appearance, and Giga Key Usage styles using `--giga-*` theme tokens.
- `apps/web/tests/account-settings-shell.test.tsx`: 20 deterministic unit and integration tests covering all 17T-60 requirements.

## Local verification evidence

Environment: Windows, Node/npm from workspace `D:\duan\Giga-17T60`. All checks below were executed on the exact code commit `24ca54efeda1ccf11de86f4ab4ff3167d66fbce8`.

| Command | Result |
| --- | --- |
| `npm ci --prefix apps/web` | PASS (148 packages installed cleanly) |
| `git diff --check` & `git diff --cached --check` | PASS (0 whitespace/conflict errors) |
| `npm run typecheck --prefix apps/web` | PASS (`tsc --noEmit`, 0 errors) |
| `npm test --prefix apps/web -- tests/account-settings-shell.test.tsx` | PASS (1 file, 20 tests) |
| `npm test --prefix apps/web -- tests/byok-settings.test.tsx tests/auth-guard.test.tsx tests/skills-personalization.test.tsx tests/session-generation.test.tsx tests/security-boundaries.test.tsx` | PASS (5 files, 76 tests) |
| `npm test --prefix apps/web -- --reporter=dot` | PASS (28 files, 504 tests, 0 failed) |
| `npm run build --prefix apps/web` | PASS (89 modules; `dist/assets/index-DLcp3vN8.js` 418.91 kB / 119.41 kB gzip; `dist/assets/index-LLmFmqPp.css` 51.34 kB / 9.58 kB gzip) |
| `npm run test:production-security --prefix apps/web` | PASS (1 JavaScript asset scanned) |
| `npm audit --prefix apps/web --omit=dev` | PASS (0 production vulnerabilities) |
| `npm audit --prefix apps/web` | Reported 1 pre-existing high devDependency advisory (`ws` 8.0.0–8.22.2, `GHSA-37g9-w4hg-h9qr`, not mutated to avoid out-of-scope lockfile churn) |
| `node --test .agents/scripts/validate-git-workflow.test.mjs` | PASS (6/6 tests) |
| `node .agents/scripts/validate-skills.mjs` | PASS |
| Frontend lint | Not configured in `apps/web/package.json` |

## Live browser QA evidence (Desktop & Mobile)

Executed against local Vite dev server (`http://127.0.0.1:5180`) serving commit `24ca54efeda1ccf11de86f4ab4ff3167d66fbce8` (server stopped immediately after QA):

- **Desktop `1280x800` (Warm Light & Warm Dark):**
  - Signed in via Demo `/login`, verified Account menu shortcuts (`Account settings` and `AI Providers & Keys`), navigated all 4 Settings sections (`Account`, `AI Providers & Credentials`, `Personalization`, `Appearance`).
  - Verified Account identity metadata, voluntary sign-out confirmation modal (`Cancel`), Gemini BYOK synthetic key save (`••••7890`, zero plaintext in page text/DOM), `Giga Key Quota & Usage` Demo fixture card, embedded Personalization form + Skills Library shortcut, and Light ↔ Dark theme toggle (`ACTIVE: DARK` / `ACTIVE: LIGHT`).
  - Verified keyboard tab navigation (`ArrowDown` and `Home` on `[data-testid="tab-ai-providers"]`) and `0px` horizontal overflow.
- **Mobile `390x844`:**
  - Verified desktop sidebar tablist is hidden, `[data-testid="mobile-settings-menu-toggle"]` renders at `44px` height, opening the mobile menu reveals all 4 sections, switching to `Account` closes the menu and stacks in single column with `0px` horizontal overflow, and pressing `Escape` closes the reopened menu.
- **Real mode fail-closed check:**
  - Switching `MOCK` -> `REAL` cleared demo identity immediately and routed to `/login` with `MODE: REAL` and empty inputs (zero Demo credential or user leakage).
- **Console errors:** `0` console/page errors across all Settings flows (`3` expected `HTTP 500` proxy responses occurred while intentionally toggling to `REAL` mode without a local API server running).
- **Pre-existing visual note (out of 17T-60 scope):** On `/login` in Dark mode, the pre-existing `GigaLogo` (`tone="color"`) wordmark renders with low contrast against the dark login card; tracked as a separate polish follow-up since `LoginView` is tested without `ThemeProvider` in `auth-guard.test.tsx`.

## Remaining dependency & review handoff

- **Dependency `17T-93` (PR #60) — RESOLVED & INTEGRATED (`efd9cfd` / `6720823`):**
  - PR #60 (`feat/17t-93-giga-key-usage`) merged into `origin/main` at `efd9cfd7bfa82bbd7539f8a0ae986a90075ac4f7`.
  - Branch `feat/17t-60-account-settings-shell` merged `origin/main` cleanly (`c18739d`) and wired live `GET /api/v1/me/chat-usage` in commit `6720823ed32c0ca9bf5f8bffb22f19a7b320bff3`:
    - Reuses shared `ChatUsageResponse`, `PlatformAvailability`, and `DemoProviderBudgetAvailability` from `packages/contracts/chat.d.ts` (re-exported via `apps/web/src/lib/api/types.ts`).
    - Adds `apps/web/src/lib/api/chat-usage.ts` (`projectChatUsageResponse()`) and `realApiClient.getChatUsage()` in `apps/web/src/lib/api/client.ts` with `credentials: 'include'`, `sessionGeneration` fencing across accounts, `SESSION_EXPIRED_EVENT` on HTTP `401`, and fail-closed `502 INVALID_RESPONSE` rejection on malformed payloads (zero silent Mock fallback).
    - Connects `SettingsView` Real mode directly to `realApiClient.getChatUsage()` while keeping Mock mode explicitly badged `Demo fixture`.
  - Post-integration verification on `6720823ed32c0ca9bf5f8bffb22f19a7b320bff3`:
    - `git diff --check`: PASS
    - `npm run typecheck --prefix apps/web`: PASS (`0` errors)
    - `npm test --prefix apps/web -- tests/account-settings-shell.test.tsx tests/byok-settings.test.tsx`: PASS (`22/22` + `29/29`)
    - `npm test --prefix apps/web -- --reporter=dot`: PASS (`28` files, **`506/506` tests**)
    - `npm run build --prefix apps/web`: PASS (`90` modules; JS `419.14 kB` / `119.38 kB` gzip; CSS `51.34 kB` / `9.58 kB` gzip)
    - `npm run test:production-security --prefix apps/web`: PASS (`1` JavaScript asset)
    - `npm audit --prefix apps/web --omit=dev`: PASS (`0` production vulnerabilities)
- **Not tested:** Live deployed PostgreSQL / production Droplet acceptance (Chat remains paused on production per `17T-93` rollout gates).
- **Review status:** Keep PR **Draft** until Trà completes independent Frontend/DTO/Security review. Do not merge or deploy.


## December 5 master execution checkpoint

Resumed existing branch at `9aee6c121a5974c548fd4cf3630b0d4a0d462ca0`; the integrated Settings implementation and usage API were retained. PR #60 is merged into main; no backend dependency reimplementation was needed. Recorded Linear owner remains Thư and intended independent reviewer remains Trà. Codex continuation does not imply human review.

Fresh Windows Node 24.20.0/npm 11.19.0 verification exposed a reproducible suite-level failure: 505/506 tests passed but session recovery lost `history.state.returnTo`. The focused Settings file passed 22/22, so that isolated result was insufficient. Temporary instrumentation showed the guard wrote the correct sanitized `/settings?section=providers` target, followed by a late Chat history response navigating the browser to an old conversation after Chat had unmounted.

Remediation increments the existing conversation/message/model/skill request identities during Chat unmount, alongside the existing stream abort/operation fence. A deterministic regression holds a Chat history response, navigates to Account Settings, then releases the response and verifies both rendered route and browser URL stay on Settings. This protects the Settings/session-recovery journey and is the integration reason for the ChatView change. No request is replayed and no server contract changes.

Fresh checks after remediation:

- `npm ci --prefix apps/web`: PASS; no lockfile mutation. Install emitted the existing development-only high `ws` advisory and an esbuild install-script policy notice.
- `npm run typecheck --prefix apps/web`: PASS.
- `npm test --prefix apps/web -- tests/account-settings-shell.test.tsx --reporter=dot`: PASS, 23 tests.
- `npm test --prefix apps/web -- --reporter=dot`: PASS, 28 files and 507 tests, zero failures. Existing React act warnings still appear in unrelated asynchronous fixtures; they were not suppressed.
- `npm run build --prefix apps/web`: PASS, 90 modules; JS 419.19 kB / 119.39 kB gzip.
- `npm run test:production-security --prefix apps/web`: PASS, one JavaScript asset.
- `npm audit --prefix apps/web --omit=dev`: PASS, zero production findings. Full audit remains affected by the pre-existing development `ws` finding; no unrelated lockfile upgrade was bundled.
- Git convention tests: PASS, 6/6. Skill validation and `git diff --check`: PASS.

No deployed-browser acceptance, credential validation against Gemini, production migration, provider call, or release was performed. The earlier 1280x800 desktop and 390x844 mobile browser evidence remains historical. Fresh local Mock browser checks on the current PR head are recorded below; they do not replace deployed acceptance or independent review.

### CI recovery follow-up

[Frontend CI on 557989c](https://github.com/17thedevv/Giga/actions/runs/47493302363) passed typecheck/build/bundle checks but failed session recovery (506/507 tests): the login email was empty at submit even though the test entered it. The form's passive mode-reset effect can run after an initial paint/input. Move that reset to a layout effect so credentials are cleared before interactive paint, including Real/Mock transitions, rather than erasing newly entered values later. The same Settings recovery test and auth tests pass locally (30/30); typecheck passes. This is a remediation hypothesis awaiting new CI, not a claim that the failed run passed.

## Fresh local browser verification — 2026-12-07

Checked exact PR head `0a94b3c0aa3ae91ae6859d84ea4348ce52fddf93` with the local Vite app at `http://127.0.0.1:5182` in Mock mode. The in-app browser presented a narrow responsive viewport; its exact CSS viewport and device-pixel ratio were not controllable or recorded, so this is not reported as the specified 390x844 mobile or 1280x800 desktop acceptance.

- Signed in with the prefilled Demo fixture and opened `/settings?section=account` directly; Account identity and active Demo session rendered.
- Opened Providers, Personalization and Appearance. The Giga Key card was explicitly labeled `DEMO FIXTURE`; no Real API or provider call was made.
- Entered only the synthetic value `SYNTHETIC-DEMO-KEY-NOT-REAL-0001` in the local Mock credential form. After save, the UI exposed metadata `Saved Key: ••••0001`; the input value remained redacted in accessibility output. Explicitly selected My Gemini Key (BYOK), and the Mock fixture showed that mode as active without falling back to the platform key.
- Opened the responsive Settings section menu and verified section selection/navigation and Escape dismissal. Toggled Warm Dark and restored Warm Light before closing the tab.
- Inspected the destructive Delete confirmation, then canceled it. The synthetic fixture was not deleted or sent to Gemini; the temporary browser tab and local Vite server were closed.
- Browser screenshots were observed during the session but were not saved as repository artifacts. Existing component tests cover URL/history/storage secret absence; this manual run does not independently inspect browser storage.

Fresh verification on the same clean branch head: `npm test --prefix apps/web -- --reporter=dot` PASS (28 files, 507/507 tests; existing React `act(...)` warnings remain) and `npm run typecheck --prefix apps/web` PASS. Exact-head GitHub frontend, Compose and Git-conventions checks also pass (see PR #62). Remaining acceptance: exact-size desktop/mobile browser journeys, deployed/deterministic Real API and independent-account acceptance, independent Frontend/DTO/Security review, then human-authorized merge. Keep 17T-60 In Progress until those gates have evidence.

## Reconcile current main — 2026-12-07

PR #62 branch `feat/17t-60-account-settings-shell` was based on `efd9cfd7bfa82bbd7539f8a0ae986a90075ac4f7`; verified `origin/main` is `7c636de7d70d48b1b589a5b2356b3b62f48b98ba`. Merged current main into the existing branch without rewriting history. The only conflict was `apps/web/src/styles/workspace.css`: preserved both the 17T-60 Settings styles and the 17T-55 Agent verification styles from main.

Merge commit `1419094452a6473a766ea8d8074f18bb1b805f57` was tested before publication:

- `npm --prefix apps/web test -- --reporter=dot`: PASS, 30 files / 525 tests, zero failures. Existing React `act(...)` warnings remain visible.
- `npm --prefix apps/web run typecheck`: PASS.
- `npm --prefix apps/web run build`: PASS, 93 modules.
- `npm --prefix apps/web run test:production-security`: PASS, one JavaScript asset.
- `git diff --check origin/main`: PASS.

Pushed the merge commit to PR #62. GitHub reports the PR mergeable again; final-head Frontend and Compose checks were still running at the time of this note. No API/DTO, migration, credential, provider, cloud or production behavior changed. The PR remains Draft with no submitted peer review. Exact-size desktop/mobile and deployed Real-mode acceptance remain open; issue 17T-60 remains In Progress.
