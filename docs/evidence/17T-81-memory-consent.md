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
