# Agent durable step-history integration rehearsal

Status: DRAFT review candidate, 2026-12-06 (Asia/Bangkok). Linear: 17T-55.
Implementation owner is Codex under the user's takeover instruction; intended human DTO/UX reviewer remains Thư, with independent security review outstanding. No approval is claimed.

## Composition and behavior

Branch `test/17t-55-step-history-integration` composes backend PR #65 at
`b84f14825b52c661e954cf13ef27a3e6b712f1cb` with panel PR #64 at
`e6fd134be03525ff24eb6aa0888e406d664b73f8`. The user explicitly authorized a local/stacked integration candidate. This Draft PR targets the backend feature branch to keep its diff focused; reconcile/retarget with main after the constituent PRs receive actual review. Do not merge overlapping panel implementations twice.

The typed client validates the shared DRAFT DTO and run identity. The opt-in wrapper reconciles metadata-only REST pages, deduplicates rows, caps rendering at 100, fences late run responses, and clears verification on errors. Legacy run checks cannot supply PASS while enabled history is loading, missing or stale. 401/404/409 use safe fixed messages and explicit refresh, with no Mock fallback or automatic mutation replay. Real application wiring leaves `historyEnabled` false. Only the disposable browser harness enables it. Snapshot evidence remains unavailable; no snapshot or code execution success is inferred.

Cross-boundary reason: `apps/web` consumes the existing shared schema; `infra/docker/tests` hosts the explicit opt-in real HTTP browser rehearsal. No additional API, migration, production capability, provider or dependency is added by the integration delta.

## Executed verification

Windows, Node 24.20.0, PostgreSQL 18 on loopback port 55477; synthetic accounts, no real provider or sandbox worker.

- `cd apps/web; npm test`: 502/502, 29 files passed. Existing React act warnings remain visible in the local log.
- `npm run typecheck`, `npm run build`, `npm run test:production-security`: passed.
- Final UI explanation/source-label adjustment: `npm run typecheck` and focused `npm test -- tests/agent-durable-verification.test.tsx tests/agent-verification-panel.test.tsx`: 18/18 passed.
- `GIGA_AGENT_STEP_BROWSER_SMOKE=1 TEST_DATABASE_URL=<dedicated-loopback-test-db> CHROME_BIN=<Chrome executable> node infra/docker/tests/agent-step-browser.mjs`: final exit 0. Requires API build and installed API/web dependencies. The script rejects non-loopback/non-test database names, applies migrations only there, and removes only its own checked temporary directories.
- Browser: real Hono HTTP/PostgreSQL, authenticated first page 50 rows then 51 after Load more, current checks, safe detail drawer, no synthetic private output, no horizontal overflow at 1280x800 and 390x844. Cross-owner refresh returned HTTP 404 and cleared PASS; restoring owner and reloading reconciled current evidence. Zero provider calls; Cloud Execute remains disabled.
- [Desktop screenshot](desktop.png), [mobile screenshot](mobile.png), visually inspected. These are synthetic component integration fixtures, not deployed product acceptance.

Initial harness attempts exposed a JavaScript syntax error, a stopped local database, then a Chrome protocol timeout; corrected syntax/database setup and child cleanup, and reran successfully. No failed attempt is counted as PASS. No live isolation, production browser acceptance, human contract freeze or independent review was performed.

## Remaining gates

Exact published-head CI is recorded in the master execution ledger. Main remains unchanged. Actual peer review, constituent PR reconciliation and explicit contract/capability approval precede activation; retain DRAFT and do not close the issue from this rehearsal alone. The inherited main dependency advisories belong to separate security PR #61.
