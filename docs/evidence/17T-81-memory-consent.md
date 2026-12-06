# 17T-81 Memory consent checkpoint

Source `894ad202046bd029fe3a5e0a82c8b8581dfba876` on `feat/17t-81-memory-consent-crud`,
based on `7c636de7d70d48b1b589a5b2356b3b62f48b98ba`.
[Linear 17T-81](https://linear.app/17thedev/issue/17T-81/add-gigachat-personal-memory-consent-and-durable-crud-api)

## Consent behavior

The DRAFT settings handler reads a disabled default without creating a row.
Every successful authenticated PATCH advances the owner's revision. The
account lock serializes competing first writes and returns 409 for a stale
revision. Choosing automatic capture requires an existing opt-in. Disabling
resets automatic capture to suggest and invalidates earlier revisions.

The session supplies ownership. Existing Origin/Referer CSRF guards protect
the mutation. Responses use private, no-store caching. Migration 027 adds
the consent table and limits runtime update privileges to settings columns.
No memory text is stored by this milestone. Item CRUD, suppression,
retrieval and capture workers are still open.

## Executed checks

Windows, Node 24.20.0 and disposable PostgreSQL 18 on loopback. Synthetic
users and a separate fresh test database were used for the full run.

| Check | Result |
|---|---|
| `npm ci` in `apps/api` | Exit 0. Locked dependencies. |
| `npm run typecheck` and `npm run build` | Exit 0. |
| `npx tsx --test --test-concurrency=1 tests/memory/memory-consent.test.ts tests/observability.test.ts` | Initial focused run passed 12/12 with zero skips. |
| `npm test` with `NODE_ENV=test` and a fresh `TEST_DATABASE_URL` | Final run passed 720/720 with zero skips, including the separate auto opt-in check. |
| Migration registry with candidate SQL 025, 026 and 027 | Applied all three in numeric order on a fresh loopback database. Second run applied zero migrations. This verifies SQL coexistence. |
| `git diff --check` | Exit 0. |

The full suite verifies session, cross-account defaults, strict request shape,
CSRF, eight concurrent requests at revision zero, explicit re-opt-in, migration
file parity and runtime ACLs. Browser or production acceptance and peer review
remain open. No provider, worker, paid service or production datastore was used.

## 2026-12-07 CRUD continuation

Implementation commit `e771f48ac383690639b09242d68895ae732578dc` extends the consent candidate with owner-scoped Memory item list/read/create/edit/delete routes and migrations 028–029. This remains a Draft candidate for Linear 17T-81 and PR #71; it does not freeze the Memory API contract.

Create requires enabled consent, server-derived ownership, a valid idempotency key and the backend HMAC configuration. Inputs are bounded and recognized credential patterns are redacted before storage. Updates use optimistic revisions; pagination is bounded and cursor-based. Deletes remove plaintext while a PostgreSQL trigger records a per-owner keyed suppression fingerprint. A content-free idempotency tombstone prevents a retried create from resurrecting a deleted item. Runtime SQL privileges limit mutable columns and make suppression/idempotency records append-only. `MEMORY_SUPPRESSION_HMAC_KEY` is excluded from E2B sandbox environment forwarding.

### Checks on Windows / Node 24.20.0 / PostgreSQL 18 loopback

| Check | Result |
|---|---|
| `npm run typecheck` (`apps/api`) | Exit 0. |
| `npm run build` (`apps/api`) | Exit 0. |
| `npx tsx --test --test-concurrency=1 tests/db-safety.test.ts` without a test DB URL | 7/7 passed, zero skipped. |
| `npx tsx --test --test-concurrency=1 tests/memory/memory-items.test.ts` with isolated `giga_test_17t81_crud_final` | 10/10 passed, zero skipped on real PostgreSQL. Covers owner isolation, opt-in, redaction, idempotency, pagination, revision races, delete suppression/tombstone, opt-out races, runtime ACL, invalid fingerprints and user deletion cascade. |
| `npx tsx --test --test-concurrency=1 --test-reporter=spec tests/*.test.ts tests/**/*.test.ts` with newly created isolated `giga_test_17t81_full_20261207` | 731/731 passed across 112 suites, zero skipped, zero failures. Duration 91.6 seconds. |
| `git diff --cached --check` before implementation commit | Exit 0. |

An earlier full-suite attempt using the already-reused CRUD test database was interrupted after its child process remained busy in `chat-runtime.test.ts`. A standalone Chat runtime run passed 70 cases (13 real-PostgreSQL-only cases skipped because it had no `TEST_DATABASE_URL`); it is not counted as full acceptance. The clean, newly created PostgreSQL database run above is the final full-suite evidence.

### Remaining gates and limits

Migrations 028/029 and the complete API suite were tested locally only. No production key was generated or configured; no production migration, provider call, cloud allocation, deploy or live browser acceptance occurred. Credential redaction is pattern-based and cannot recognize every secret. HMAC key rotation/retention remains undefined and must be reviewed before production use. Source references, background extraction, retrieval/indexing, and suppression-history clearing remain unimplemented; the batch clear endpoint is an open design question in the DRAFT contract. Keep PR #71 Draft and 17T-81 In Progress pending contract/peer/independent security review and remaining acceptance evidence.
