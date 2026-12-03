# 17T-93 Giga Key backend

[Backend delivery](https://linear.app/17thedev/issue/17T-93) · [Settings integration](https://linear.app/17thedev/issue/17T-60)

## December 2 baseline

Development starts from `origin/main` at `f9f81cc8dfd4d83b201a05303b97be5e596bfb13`. The original checkout is on `feat/17t-80-agent-llm-decider` at `cbfc2330b904ab427271268f08048c9355926458` with six local web edits. This work uses a separate worktree. GitHub showed open Draft PRs [#53](https://github.com/17thedevv/Giga/pull/53) for operations and [#54](https://github.com/17thedevv/Giga/pull/54) for Agent UX.

The [public GigaChat site](https://gigachat.44b7bb0c.sslip.io) returned HTTP 200 for the site and `/health` with trusted TLS. HTTP redirected with 308 and the browser rendered the login screen. The operator record identifies `f9f81cc` as the provisioned revision. Live SSH timed out. The observed operator egress was absent from the current SSH allowlist, so the running image, container health and logs still need host verification. The trusted certificate expires February 28, 2027. DigitalOcean listed one active Singapore Droplet. The approved demo record ends at 07:00 Bangkok time on December 7. The local operator record and Windows teardown task show roughly 14:07 that day. Reconcile those timestamps with the owner before scheduling final live acceptance.

The off-host Windows folder contained an encrypted November 30 dump and a recovery canary. The latest scheduled backup reported exit code 1. The November 30 dump is outside the 24-hour recovery target as of this review. A current encrypted copy and disposable restore remain release blockers. Previous Compose restore evidence is available in [17T-12's test record](../release/GIGA_LIVE_DEPLOYMENT_EVIDENCE.md).

Main already contains owner-scoped Gemini credential save/validate/replace/delete, authenticated encryption and explicit Chat preference. It also has a bounded server pool, a process-local request throttle, a PostgreSQL-backed per-account concurrency limit, persisted generation states, and provider-reported completion tokens. The new usage ledger adds daily enforcement and accounting to those paths.

## Accounting and rollback

A new prompt or variant is charged once in its successful PostgreSQL admission transaction. The database clock sampled during admission defines the UTC calendar day. The owner lock serializes account admissions and credential preference mutations. A separate transaction advisory lock serializes platform-wide admission across API processes sharing the database. Migration 021 seeds a single database quota policy at 20 requests per account and 200 globally. The API role can only read it. Platform admission and usage reads fail closed when the process configuration differs or the policy is missing. Change the database policy and every process configuration together while Chat writers are paused. BYOK records use their own mode and leave platform quota untouched. Existing idempotency replays keep the generation and charge. Daily quota and concurrency rejections roll back any generation/message writes.

Every dispatched provider attempt is recorded immediately before transport. A crash or Stop between that commit and dispatch can leave a conservative attempt count. Cooldown rejections invoke no transport; an authorized pool failover may use two or more attempts for one admitted generation. Completion, Stop, failure, interruption and stale reconciliation use the existing state machine. The ledger retains the last safely observed provider tokens when available. Missing values stay null. Cancellation and failure leave the charge intact. Conversation deletion retains its minimal usage record. Account deletion detaches ownership while preserving platform accounting.

Migration 020 adds a table, indexes, narrow runtime grants and a trigger. Existing rows and idempotency bindings are preserved. Historical generations are unmetered because their credential source cannot be reliably reconstructed. Rehearse using an encrypted backup and a disposable restore. Application rollback can leave 020 in place. Older API images skip accounting, so pause Chat if rolling back during an active quota window and reconcile before re-enabling it. The daily limit caps admitted generation requests. The academic demo's separate approval ceiling on actual Gemini calls and tokens still needs operator enforcement.

## Verification

- Windows frontend typecheck, build, all 424 tests and production bundle security check passed.
- The Git workflow validator unit suite passed all 6 cases.
- The runtime dependency audit reported 1 critical and 2 high advisories in the existing API lockfile. The web runtime audit found zero. The full web dependency audit reported a high advisory in a development dependency.
- Live provider requests and authenticated public browser acceptance were outside this development pass.

## Frontend handoff for Thư

Use the [canonical DRAFT contract](../contracts/API_CONTRACT_V0.1.md#giga-key-usage-candidate) and the shared `ChatUsageResponse` type. Wire the real client in `apps/web/src/lib/api/client.ts`. Reuse `features/settings/SettingsView.tsx`, `GeminiProviderCard.tsx`, and the existing credential save/delete dialogs. Keep the credential form input ephemeral and show only existing masked metadata. Build Real mode around the authenticated API, including a typed response boundary. Use deterministic fixture responses for local tests.

Show the selected mode, credential status, user quota and the UTC reset converted to the display timezone. Respect the availability enum independently of the remaining personal allotment. Refresh usage after a successful admission, after credential/mode changes and at reset. Handle quota and concurrency HTTP 429 before SSE starts. Keep the existing provider error and generation reconciliation paths, including expired-session handling. Provide loading, empty, disabled and retryable error states. Test real API with independent accounts, mobile and desktop layout, keyboard focus, quota transitions, credential replacement/deletion, Stop/Retry/Regenerate and login/session expiry. Trà reviews the DTO and integration.
