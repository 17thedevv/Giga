# 17T-61 — Frontend routing and recovery evidence

**Date:** 2026-12-07 (Asia/Bangkok)

**Branch:** `feat/17t-61-frontend-navigation`

**Base:** `origin/main` at `7c636de7d70d48b1b589a5b2356b3b62f48b98ba`

**Implementation commit:** `e513c329d1db5f0fc11f46711d99be0ae68bfba2`

**Status:** Implementation candidate; PR review and deployed-browser acceptance remain open.

## Changes

- Router state now contains only same-origin pathname and query, not the URL fragment. External destinations are not passed to `history.pushState`; external `Link` targets retain native browser navigation.
- Login return paths are normalized to same-origin routes, restricted to the existing allowlist, and exclude query/fragment values before storing them in history state.
- Added an app route error boundary with a generic, privacy-safe fallback and a retry that remounts the failed view. A route change clears the prior route's boundary state.
- Added regression coverage for direct deep links, malformed IDs, root/default Chat, unknown routes, popstate, safe login return paths, external navigation and error-boundary retry.
- `apps/web/package-lock.json` now resolves `ws` 8.23.1. This fixes the High `GHSA-37g9-w4hg-h9qr` advisory in the development-only `jsdom` dependency chain; no direct dependency or runtime package changed.

## Local verification

From `apps/web` after a clean `npm ci`:

- `npm test -- --reporter=dot` — **PASS**, 31 files / 509 tests.
- `npm run typecheck` — **PASS**.
- `npm run build` — **PASS** (Vite production bundle).
- `npm audit` — **PASS**, zero vulnerabilities.
- `git diff --check` — **PASS**.

The full suite still prints existing React `act(...)` warnings in Chat/Auth tests; they did not fail assertions. The clean install also warns that the local npm policy has not approved esbuild's install script; typecheck, tests and build completed successfully.

## Local browser observations

Chrome against the local Mock app (`http://127.0.0.1:4173`, no provider call):

- A fresh load of `/chat/conv_8f3a1d94-3201-44dc-98ef-c1192da0e521` restored the authenticated Mock session and rendered the matching fixture conversation.
- `/unknown-route-check` rendered “Page not found” with “Go to Chat”. Browser Back restored the prior conversation and Forward restored the 404 page.
- `/` selected the default Chat route and loaded the available fixture conversation.
- A syntactically valid but absent conversation ID showed the recoverable “Conversation not found” state, not a blank page or render crash.

No screenshot artifact was saved; these are direct browser observations recorded alongside the reproducible route/component tests above.

## Limits and approval gates

- The malformed path `/chat/%E0%A4%A` is covered by component tests: route matching does not throw and `AppRoutes` renders Not Found. Direct browser verification could not reach the SPA: both Vite dev and Vite preview throw `URIError` in their own URL-decoding middleware before serving `index.html`. This is recorded as an environment limitation, not as a browser PASS. The deployed same-origin host has not been tested.
- Session-expiry and stale-response behavior are covered by existing Auth, Chat and Agent regression tests; no live backend session was used for browser testing.
- No API/DTO, database, cloud, production, credential, provider or sandbox behavior changed or was exercised.
- Independent human review, exact-head CI, deployed-browser acceptance and merge authorization remain required. API contracts remain DRAFT.
