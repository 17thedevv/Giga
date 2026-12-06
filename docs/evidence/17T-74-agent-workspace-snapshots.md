# 17T-74 — immutable Agent workspace snapshots and safe file reads

Issue: [17T-74](https://linear.app/17thedev/issue/17T-74/persist-agent-workspace-snapshots-and-expose-safe-files-rest-api)
Branch: `feat/17t-74-agent-snapshot-files-api`
Implementation commit: `e7ef61a1796e8e734db98b8526bd67a40798eb24`
PR base: `main` at `7c636de7d70d48b1b589a5b2356b3b62f48b98ba`. The original implementation base `5802bb3ac4017014317645c2abc815a62be25447` is an ancestor of main. Merge commit `5c61f5d31a9a430ace0db73bed5bba92403e5705` synchronized the branch with main so the existing frontend contract test could be updated without duplicating it.
Validated code/test commit and PR head at final CI: `39c29d2f33ed08795493d3010e52cf695ed4d762`.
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
| Web focused malformed-page client test | PASS, 8/8 |
| Full web suite after contract fixture remediation | PASS, 502/502 |
| Web `npm run typecheck` / `npm run build` / `npm run test:production-security` | PASS |
| `git diff --check` | PASS |

The workspace-files PostgreSQL coverage includes reload recovery, deterministic pagination, owner scope, stale compare-and-swap and cursors, single-winner concurrent publication, immutable rows/runtime grants, checksum mismatch, binary and invalid UTF-8 handling, and path/size validation. The full API suite also exercises E2B provider and sandbox failure paths with test doubles.

## PR and CI history

Draft [PR #68](https://github.com/17thedevv/Giga/pull/68) targets `main`. Initial PR head `b0d5664b1a1ead648e31722a212eb0d0deb544fe` had successful backend/Compose/Git checks but Frontend CI failed 1/502: an older client-boundary test marked `snapshotRevision: 12` malformed, although this implementation correctly permits positive snapshot revisions. The failure is preserved; the test now uses `snapshotRevision: 0` and commit `39c29d2f33ed08795493d3010e52cf695ed4d762` passes local focused 8/8 and full web 502/502, typecheck, build and bundle-security checks.

On code/test head `39c29d2`, [Frontend CI](https://github.com/17thedevv/Giga/actions/runs/47680454799), [Git workflow CI](https://github.com/17thedevv/Giga/actions/runs/47680454864), [Backend CI](https://github.com/17thedevv/Giga/actions/runs/47680454777) and [Compose smoke](https://github.com/17thedevv/Giga/actions/runs/47680454746) all pass. The PR was Draft and mergeable at that head; no submitted/requested reviewers were observed. Independent peer/security review is still required.

## Gates and remaining evidence

Backend CI on docs head `9468b2a76789dc30861f53a8178296057f8f5ada` exposed a race in the existing Chat reasoning Stop test. That test polled the database for `streaming`, which can precede the first provider read, then required cancellation of that provider reader. The fixture now waits for the first SSE delta before sending Stop and bounds the HTTP stream wait. The production Chat code is unchanged. API typecheck and the focused `tests/llm/model-reasoning.test.ts` on a dedicated PostgreSQL 18 database passed 14/14 with zero skips. [Initial failing run](https://github.com/17thedevv/Giga/actions/runs/47681303840/attempts/1)

No production migration, deployment, live E2B sandbox, provider call, browser journey, public Execute enablement, paid resource, or contract freeze was performed. Live isolation and browser acceptance remain unverified. Do not mark 17T-74 Done or merge until exact-head CI and independent human/security review satisfy repository gates.
