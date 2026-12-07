# Giga V1 integrated verification candidate

Tracking: 17T-67; owner/reviewer remain as recorded in Linear, with Codex performing implementation under the owner's takeover directive. This is a V1 acceptance subset; broader Full-Agent criteria are not claimed or closed. Human review is absent.

Base: origin/main `7c636de7d70d48b1b589a5b2356b3b62f48b98ba`.
Integration source checkpoint: `a0f392b2f3dc2adae7766f23d0b3a40b8bb40c9c` before this evidence commit. Branch: `chore/17t-67-frontend-release-gate`. Worktree isolated from the six original primary-checkout edits.

| Existing candidate | Included source head | Purpose |
|---|---|---|
| PR #61 | d1e920ab7160dfedb2c41b8b031757e8a7cb56f0 | Runtime dependency security remediation |
| PR #62 and #78 | 9451ebd145e0437313ab2656169af3321ff6c375 | Settings, real-only application, fixture isolation and actual responsive remediation |
| PR #72 | c0c71f083722f0b29ac77e8984761eff37d5506b | Routing normalization, deep links and error boundary |
| PR #74 | 3527cee47cea99e2139b5d466726c5c7e483b43f | Application integration and controlled stream fixture delivery |
| PR #75 | 1074b69940e683a85d4ac8e055892064929f472c | Basic queue/tool latency and retry observability |
| Pagination stabilization | 279a7f31ceac1c0a2c6d2f30681224f09c457ae2 | Synchronous paging lock, stale-page fencing and deduplication |
| PR #77 | ad5cfd6 | Persistent execution directives, ledger and truthful closure/readiness state |

Integration exception: combine already implemented release-critical dependencies in one review/test candidate. This does not expand product scope, rewrite source branches, approve constituent PRs, merge main or authorize production migrations. Deferred Memory/Plugins/import/sandbox/artifact expansions are excluded; schema remains 001–024.

## Reconciliations in this owned candidate worktree

- App and router conflict: retain Real-only providers and Agent API views; retain the routing error boundary and safe same-origin normalization. Preserve Settings' safe section return target, stripping untrusted query parameters, and clear private return state even on same-path replacement.
- Stream regression conflict: retain the controlled delivery/act scheduling from the existing test PR and the real-client fixture setup/test-only import paths from Real-only work. Adapt the obsolete composed Mock-auth case to explicit real-client fixtures; keep the HTTP 401/no-fallback case.
- Chat pagination conflict: retain all unmount request fences and the synchronous pagination request token; remove source-mode dependencies. Existing opaque-cursor/deduplication tests retained with relocated test-only imports.

These reconciliations need focused and full integrated checks. No approval is inferred from a clean merge.

## Verification state

Dependencies are being installed from this candidate's lockfiles. Local API/web typecheck/test/build/audits, exact-head CI with real PostgreSQL and Compose, and final browser acceptance are pending. Earlier branch results are source history, not a combined PASS. Actual responsive evidence and its pg-mem/zoom limitations remain in the linked reports. Full deployed A/B/session/provider and human QA acceptance remain open.

Production still runs the previously observed image `giga-api:f9f81cc8dfd4d83b201a05303b97be5e596bfb13`, migration registry 001–019. No new production application deployment, migration, budget seed, provider spend or live Execute activation has occurred. Before starting this candidate on production, prepare and approve the exact migration 020–024 / budget / rollback plan. Ordinary deployment authorization is already recorded and need not be requested again.

## Integrated candidate verification — 2026-12-07

PR #80 source head `0fe92c7be4e5abd26cb13c501450f34a26ee55cf` is verified on its own branch, not inferred from constituent PRs. Local frontend: 521/521, typecheck/build (88 modules), bundle security passed. Clean API/web npm installs reported zero known vulnerabilities. API typecheck/build passed locally. Local pg-mem full run did NOT pass: 664 tests, 576 pass, 27 fail, 27 cancelled, 34 skipped, including unsupported migration/index/provenance behavior; this is not PostgreSQL acceptance.

Exact-source CI: Frontend 47741002940 SUCCESS; Backend 47741002822 SUCCESS, 715/715 against PostgreSQL 16.16 with zero skipped/cancelled/failures; Git workflow 47741002910 SUCCESS; Compose 47741002901 SUCCESS. Compose artifact records testedCommit 0fe92c7, 18 base checks PASS, Node 22.23.4 / PostgreSQL 16.15 / Chrome 158, zero live provider calls. Checks include auth/CSRF, persistence, roles, restore, fail-closed startup, browser/SSE/Skills/BYOK and fixture rollback. Do not turn this into live-provider or production acceptance.

See [rollout packet](GIGA_V1_DIGITALOCEAN_ROLLOUT.md) for exact migration 020–024 hashes, maintenance, separate budget approval and retained-copy rollback. Production metadata only establishes lower bounds: 8 retained/started Gemini generations, 7 completed/1 stopped, input357/output2036 and one missing output-usage value. No complete billing/attempt reconciliation is available. Old image cannot simply be rolled back against schema022's streaming trigger; no trigger bypass is proposed. Human review, migration/recovery GO, Gemini reconciliation/budget/live-call GO and final deployed acceptance remain open. Ordinary deployment is already authorized; do not ask again for that general permission.

Any evidence-only commit following this source needs its new-head CI status recorded before final deployment. No production application replacement or migration was performed.
