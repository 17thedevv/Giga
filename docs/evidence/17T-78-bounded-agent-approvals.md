# 17T-78 bounded Agent approval evidence

Implementation commit `43bf3e3e06e35c1f77ccdb9993c58a45016f8ee2` is based on
`7c636de7d70d48b1b589a5b2356b3b62f48b98ba` on `feat/17t-78-agent-approvals`.
[Linear 17T-78](https://linear.app/17thedev/issue/17T-78/implement-bounded-approvals-for-external-agent-effects)

## Verified behavior

- The two DRAFT HTTP handlers use existing session and CSRF middleware. Resource
  lookup hides other owners with the same 404 as missing approvals and runs.
- The candidate accepts one typed private preview descriptor. The digest binds
  the target, branch, visibility, scope, expiry and policy revision. The database
  binds the pending request to its owner and run. The shared schema excludes
  arbitrary effect types and parameters.
- The decision path locks the run and approval in that order. Concurrent retries
  share one audit row. Wrong digests and reused keys cannot change that decision.
  The PostgreSQL clock controls expiry. Policy changes revoke pending or approved
  records, including same-key retries. Durable Stop revokes them atomically.
- A valid Execute lease and settled sandbox work are required to create a request.
  Superseded workers have no way to take over or grant permissions. The approval
  protocol leaves public capability discovery disabled and records intent only.
- Migration 026 adds two tables, write guards and restricted runtime grants.
  Number 025 belongs to the separate snapshot candidate in [PR #68](https://github.com/17thedevv/Giga/pull/68).
  The approval migration applies after 024 even when 025 has not landed.

## Local verification

Windows, Node 24.20.0, npm 11.19.0 and dedicated PostgreSQL 18 on loopback.
All integration sessions, targets and budget fixtures were synthetic.

| Command | Result |
|---|---|
| `npm ci --prefix apps/api` and `npm ci --prefix apps/web` | Exit 0. Existing lockfiles unchanged. |
| `npm run typecheck` and `npm run build` in `apps/api` | Exit 0. |
| `npm run typecheck` in `apps/web` | Exit 0. |
| `npx tsx --test --test-concurrency=1 tests/agent/agent-approvals.test.ts tests/agent/agent-cancel.test.ts` | Final full suite includes all 26 approval and cancellation cases. |
| `npm test` in `apps/api` with `NODE_ENV=test` and a fresh `TEST_DATABASE_URL` | Exit 0. 726 passed, 0 failures, 0 skipped. |
| `node --test .agents/scripts/validate-git-workflow.test.mjs` | Six tests passed, zero failures. |
| `git diff --check` | Exit 0. |

The first test connection used the wrong local role. A dedicated loopback
cluster resolved the setup issue. Early runs identified a PostgreSQL regex
bound, a SQL registry mismatch, a fixture at the expiry boundary and a role
assertion using a pooled connection after an expected error. The full suite
also caught the pg-mem and readiness fixtures. Migration 026 is verified in
real PostgreSQL. Use a fresh disposable database for each full run since a
Skills migration fixture changes earlier Chat schema state in its test DB.

## Review limits

The API remains DRAFT. The provider, scope grant, approval ID discovery, and
atomic consumption contract require independent review before any Real approval
controls or effect execution can be enabled. Approval records have no provider
client and issue no credentials. Deployed browser checks, live E2B, production
rollout and production database migrations were outside this verification.
