# 17T-74 — immutable Agent workspace snapshots and safe file reads

Issue: [17T-74](https://linear.app/17thedev/issue/17T-74/persist-agent-workspace-snapshots-and-expose-safe-files-rest-api)
Branch: `feat/17t-74-agent-snapshot-files-api`
Implementation commit: `e7ef61a1796e8e734db98b8526bd67a40798eb24`
Base at implementation: `5802bb3ac4017014317645c2abc815a62be25447`, an ancestor of `origin/main` (`7c636de7d70d48b1b589a5b2356b3b62f48b98ba`).
Recorded owner: Trà. Intended peer reviewer: Thư (frontend DTO/UX); independent security review remains required. Implementation by Codex is not human review.

## Delivery

Migration 025 adds owner/workspace/run-scoped immutable snapshot metadata, bounded PostgreSQL byte blobs, path and checksum manifests, an active snapshot pointer, and least-privilege runtime grants. Execute completion captures file bytes only after current passing verification evidence; publication compares the expected workspace revision and commits the snapshot and completed run atomically. Cancellation or a changed revision fails closed.

Authenticated, owner-scoped `GET /api/v1/agent/workspaces/:id/files` and `/files/content` expose bounded opaque pagination and supported UTF-8 text previews. Path traversal, symlinks and special files, oversized content, invalid UTF-8, binary previews, cross-owner access, stale cursors, stale revisions, and corrupted manifests or bytes are rejected. Snapshot provenance is included in the DRAFT contract; the API remains DRAFT and is not frozen. No upload route or external object store was added. Provider snapshot capture fails closed if the runtime lacks byte-safe capture.

## Local validation

Windows, Node 24.20.0, PostgreSQL 18 on dedicated loopback port 55477. The database name is a dedicated synthetic test database; no ordinary `DATABASE_URL`, production database, cloud resource, paid provider, or live sandbox was used.

From `apps/api`:

```powershell
$env:TEST_DATABASE_URL='postgres://giga_test@127.0.0.1:55477/giga_snapshot_test_final_20261207'
$env:NODE_ENV='test'
npm test
```

Result: **PASS — 725 tests, 0 failures, 0 skipped**, 102.6 seconds. This final full API run includes the final execute-only snapshot gate and fail-closed behavior.

Additional checks:

| Check | Result |
|---|---|
| API `tsc.cmd --noEmit -p tsconfig.json` | PASS |
| API `tsc.cmd -p tsconfig.build.json` | PASS |
| Web `tsc.cmd --noEmit -p tsconfig.json` | PASS |
| Focused PostgreSQL workspace files suite | PASS, 8/8, 0 skipped |
| Final Agent orchestrator suite | PASS, 19/19, 0 skipped |
| `git diff --check` | PASS |

The workspace-files PostgreSQL coverage includes reload recovery, deterministic pagination, owner scope, stale compare-and-swap and cursors, single-winner concurrent publication, immutable rows/runtime grants, checksum mismatch, binary and invalid UTF-8 handling, and path/size validation. The full API suite also exercises E2B provider and sandbox failure paths with test doubles.

## Gates and remaining evidence

No production migration, deployment, live E2B sandbox, provider call, browser journey, public Execute enablement, paid resource, or contract freeze was performed. These require separate acceptance evidence and any applicable human GO. GitHub CI and independent human/security review for this branch are pending; do not mark 17T-74 Done or merge based only on local results.
