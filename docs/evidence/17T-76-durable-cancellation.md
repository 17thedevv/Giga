# Durable Agent cancellation and worker fencing — DRAFT

Linear: [17T-76](https://linear.app/17thedev/issue/17T-76/implement-durable-gigaagent-run-cancellation-and-worker-fencing).
Verified 2026-12-06, Asia/Bangkok. Implementation owner: Codex under the user's project takeover instruction. Intended human DTO/UX reviewer: Thư; independent security review remains required. No review or approval is claimed.

## Recovery and composition

Branch `feat/17t-76-agent-cancel`, worktree `.cache/17t-76-agent-cancel`, base
`b84f14825b52c661e954cf13ef27a3e6b712f1cb` (backend PR #65). The source audit confirmed internal leases, exact-attempt fences, provider-authoritative finalization and crash-safe cleanup already existed; they were retained. The missing public stop request and bounded provider response handling are implemented here. This stacked backend dependency avoids a competing migration 023. Retarget/reconcile after actual review of the base; never merge to main automatically. The exact published implementation head is recorded by the PR and master execution ledger; this evidence is committed with the implementation rather than claiming its parent SHA passed changed code.

## Behavior and security boundary

- Additive DRAFT POST `/api/v1/agent/runs/:id/cancel`: authenticated owner, existing exact trusted Origin/Referer CSRF, required bounded Idempotency-Key and empty JSON object. 200 returns the existing shared `{run}` DTO; private/no-store. No new SSE event: one durable `run.status` cancelled event.
- In one transaction, lock run → exact-attempt fence → session/operations, persist SHA-256 request identity, revoke lease, mark cancelled and queue cleanup. Concurrent completion/cancel has one terminal winner. Duplicate requests do not revive a run or duplicate its event. Cross-run key reuse, completed/failed and applying external-action states return safe 409. Cross-owner and missing remain generic 404.
- New forward migration 024 only: append-only runtime SELECT/INSERT request table, owner/run FK and runtime startup gate. No applied migration SQL is edited. Schema 023 upgrade is tested with populated state. Migration registry and SQL file match exactly.
- Request lock budget 2 seconds and statement budget 5 seconds bound contention; safe 409 prompts refresh before explicit retry. HTTP acknowledgement performs no provider call.
- Provider cleanup/settlement response timeout defaults to 5 seconds. Timeout preserves unknown resource outcome, pending/retry facts and existing finalizer authority. Existing live cleanup leases remain intact. An already submitted external call may still finish; stop does not claim rollback or provider destruction.
- Capability discovery remains disabled with its existing response; no public Cloud Execute, live runtime, production rollout, new provider credentials or billing is enabled. Do not enable Stop UX from route existence alone.

Cross-boundary reason: API persistence/control plane needs a DRAFT contract update and migration/ACL readiness checks; web DTO impact is checked against the unchanged shared Run schema. No frontend activation is included.

## Executed checks

Environment: Windows, Node 24.20.0, dedicated loopback PostgreSQL 18, synthetic accounts/providers only. Guarded test DBs `giga_17t76_test` and `giga_17t76_final_test`; no production DATABASE_URL is used.

- `cd apps/api; npm run typecheck; npm run build`: PASS.
- `NODE_ENV=test TEST_DATABASE_URL=<dedicated-db> npm test`: final full regression **714/714**, zero failures/skips, ~96 seconds. This run includes the first 14 cancellation cases. The additional runtime-role case passed in the final focused suite below; CI runs all 715 cases.
- `npx tsx --test tests/agent/agent-cancel.test.ts`: final focused **15/15**, zero skips. Covers before-claim, strict session/CSRF/key/body and cross-owner denial, 12 concurrent duplicate requests, cross-run key reuse, late tool/check/message callbacks, no takeover, terminal winner, applying conflict, in-flight and never-started allocation, restart reconciliation, provider destroy/settlement no-response, cleanup lease preservation, bounded lock contention, runtime-role execution/ACL and populated 023→024 upgrade.
- `cd apps/web; npm ci --ignore-scripts; npm run typecheck`: PASS (no DTO change).
- `node --test .agents/scripts/validate-git-workflow.test.mjs`: 6/6 PASS; skill validator and `git diff --check`: PASS.
- Initial test iterations exposed incorrect fixture field assumptions/type annotations and a hard-coded latest migration list. Corrected those fixtures without relaxing authorization, fencing, SQL constraints or security assertions. Initial full 711/713 failed on the not-started admission assertion (actual correct response was ConflictError) and pending-migration list; final full run above passed. Failure history remains explicit.

Final mechanical helper-name/import/comment cleanup is additionally typechecked and focused-tested before publishing. Exact-head Linux Node 22/PostgreSQL 16 and Compose CI will be recorded in the master ledger; do not infer success before observing them.

## Remaining gates / NO-GO

This is not live provider isolation evidence or a deployed acceptance result. No paid provider calls, real sandboxes, cloud resources, production migration 021/022/024, budget seed, deploy, main merge or production credential changes occurred. Unresolved provider operations remain durably unresolved until authoritative reconciliation; timeout is not deletion proof. Inherited main dependency advisories are handled by separate PR #61, not duplicated here. Human contract/security review, frontend Stop integration and runtime activation gates remain open; issue is not marked Done.
