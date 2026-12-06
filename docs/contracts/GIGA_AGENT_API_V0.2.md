# GigaAgent — Workspace-first REST/SSE API v0.2

## 17T-76 cancellation implementation candidate (DRAFT)

Additive `POST /api/v1/agent/runs/:id/cancel` requires the authenticated owner,
the existing trusted Origin/Referer CSRF policy, `Idempotency-Key` (existing bounded
key syntax), and an empty JSON object. Query parameters are rejected. Response
200 `{ run: AgentRun }` uses the existing shared Run schema, with private/no-store.
It acknowledges a persisted stop and terminal `cancelled` status; it does **not**
prove provider teardown, reverse an external effect, or claim verification success.
No public provider/session/lease IDs or request keys are added. No new event name:
one existing `run.status` event contains `{ runId, status: 'cancelled' }`.

Authorization hides other owners and missing runs with the same 404. Session
failure is 401, CSRF failure 403, malformed body/key/query 400. Completed/failed
runs and `applying` external-action states return 409 unchanged. Concurrent cancel
and completion have one durable terminal winner. Repeated valid requests for an
already cancelled run return 200 without another event. Keys are SHA-256 hashed
and durably scoped to owner; reuse for a different run returns 409. In-flight DB
lock waits are limited to 2 seconds and statements to 5 seconds; contention returns
a safe 409 requiring refresh/reconciliation before explicit retry.

The transaction locks run → exact attempt fence → session/operations, revokes the
lease, and queues durable cleanup while preserving live cleanup leases. Allocations
or writes with unknown provider outcomes remain unresolved; a separate finalizer
and restart-safe reconciler retain existing authority. Provider resolution/destruction
responses are bounded (default 5 seconds); timeout retains cleanup/retry state and
is never proof of no resource. An already submitted external call may finish after
cancellation. Public execution and cancellation discovery remain disabled pending
actual runtime integration and review; this candidate does not activate Cloud Execute.

Compatibility: previously absent endpoint → additive DRAFT candidate; existing Run
DTO/status/event format unchanged; new migration 024 stores private request identity.
Existing clients keep their capability gate. Review questions: approve stop-versus-
teardown wording and terminal/applying conflict UX before enabling Stop discovery.


## 17T-77 step-history implementation candidate (DRAFT)

Additive `GET /api/v1/agent/runs/:id/steps` returns shared `AgentStepHistory`, validated by
`agentStepHistorySchema`. Session ownership of both run and workspace is checked before
cursor interpretation. Missing/cross-owner run returns 404; unauthenticated returns 401.
Success is `Cache-Control: private, no-store`. No execution, replay, cancellation or
permission grant is triggered by reading history. No new SSE event names or ordering.

Query: default 50, limit 1–100; one canonical value per supported parameter. Unknown,
repeated, malformed or wrong-run cursor returns 400. Canonical base64url cursors are
opaque values, not authorization tokens. They bind the run, current attempt, workspace
metadata revision, exclusive last step and a captured high-water step. New appends are
visible after refreshing the first page, without gaps/duplicates in the captured window.
Attempt/workspace revision changes return 409 and require a fresh first page. Step
status may advance while observing active work; keyset pagination is not a frozen snapshot.

Response fields: `runId`, `workspaceId`, `attempt`, `workspaceRevision`,
`snapshotRevision: null`, `throughStep`, `items`, `nextCursor`, `verification`.
Each item has `stepNumber`, allowlisted `toolName` (otherwise `unknown_tool`),
`status: running | completed | failed | timed_out | interrupted`, nullable duration,
server-generated summary, allowlisted nullable error code, nullable attempt/workspace
revision, and timestamps. Summaries are fixed metadata labels; raw arguments, stdout,
result JSON, raw error text, provider/sandbox IDs, lease/worker credentials and model
reasoning are never selected into the public projection. Unknown error codes map to
`TOOL_ERROR`. A running old-attempt or terminal-run step is shown as interrupted;
failed TIMEOUT is shown as timed_out. No exit code is inferred from text.

Migration 023 adds immutable attempt/workspace revision stamps for new steps and
optional verification stamps on runs. Historical rows remain unknown (null), with no
invented provenance backfill. Existing persisted snapshots do not yet exist: the null
snapshot field is explicit, and a workspace metadata revision must not be described as
a source snapshot checksum/revision. Snapshot-aware integration remains dependent on
the snapshot workstream. Migration is forward-only and is NOT authorization to run it
on production or initialize any provider budget.

Verification states: `current`, `stale`, `missing`, `not_run`. Checks appear only for
current completed-run evidence with matching attempt, workspace revision and step high
water, no outstanding current-attempt step, and matching durable latest build/test steps
after the most recent mutating step (including a failed/timed-out mutation). Check labels
are generated (`Verification check N`); no raw summary/name is exposed. Any missing,
legacy or stale proof returns an empty checks array. Empty completed-run checks are not_run.
The orchestrator captures a durable version before reading runtime verification and
finalization compares it under run/workspace locks, preventing intervening writes from
committing the stamp. A current stamp by itself cannot relabel an old pre-mutation PASS.

Compatibility: existing Run/Workspace/Message schemas and routes, seven run statuses,
SSE stream and unavailable public execution admission are unchanged. The existing Run
result is retained for compatibility; consumers requiring attempt/revision freshness
must use this page's verification state, not infer it from historical events or legacy
Run result fields. No Real-mode step-pagination capability is enabled by this candidate.
Frontend/backend and independent security review remain required; API stays DRAFT.

> **DRAFT / NOT FROZEN.** Reconciled for [17T-68](https://linear.app/17thedev/issue/17T-68)
> against merged control plane, orchestrator, messages and sandbox adapter code.
> Owner: Trà (Backend/Agent); reviewer: Thư (Frontend/UX); independent security review pending.
> [ADR-001](../decisions/ADR-001-api-compatibility.md) governs compatibility. Joint sign-off,
> deployed browser checks and fixtures are required before freeze. Interfaces and mocks
> are not evidence that a public feature is operational.

## 1. Authority and implementation boundary

Public wiring: `createApp → createAgentRoutes → AgentService → AgentRepository.admitRun`.
It admits and persists runs but does not dispatch an execution worker. Every newly admitted
Ask/Plan/Execute run commits `failed` with `RUNTIME_UNAVAILABLE`. HTTP 201 means a durable
run was created, not that a task can execute. No Cloud runner is enabled.

Shared public types and runtime response validators:
[`agent.d.ts`](../../packages/contracts/agent.d.ts), [`agent.js`](../../packages/contracts/agent.js).
Backend `types.ts` re-exports public DTOs; worker leases, steps and sandbox sessions remain
internal. Web `agent-contract.ts` re-exports the same definitions. No DB migration.

### Implementation candidate — 17T-44

Workspace create/list/get, Run admission/list/get and durable event replay are implemented.
Blank Workspace means durable metadata, not a created directory or saved snapshot.
See [ADR-008](../decisions/ADR-008-agent-control-plane-foundation.md) and
[control-plane evidence](../evidence/17T-44-agent-control-plane.md).

### Merged foundations — 17T-45 / 17T-46 / 17T-47

- 17T-45: durable orchestration, steps/events, worker leases/fencing and deterministic fake
  runtime. Internal foundations only; public admission does not enqueue execution.
- 17T-46: persisted initial user message, message lists and idempotent follow-up to
  nonterminal runs. Normal public admission is terminal, so usable follow-up is disabled
  in discovery. Internal orchestration can persist bounded/redacted assistant/tool summaries.
- 17T-47: isolated sandbox adapter and simulated provider tests. No production provider
  dispatch, approved Cloud activation, public files or artifacts. Internal stop/cleanup
  methods alone do not implement public cancellation; the separate candidate above does.

## 2. Implemented endpoint matrix

Prefix `/api/v1/agent`. All require a session cookie (401 `UNAUTHENTICATED` otherwise).
Ownership comes from the session; clients cannot select owner or permissions. Missing and
cross-owner resources return generic 404 `NOT_FOUND`. POSTs retain exact trusted-Origin/
Referer CSRF protection (403 `FORBIDDEN`). Unknown body/nested source fields are rejected.
Body bound: 100,000 bytes. Malformed JSON, oversized body and validation errors return
400 `VALIDATION_ERROR`, not 413. Unexpected failures use 500 `INTERNAL_ERROR` without secrets.

| Method / route | Request | Success DTO | Owner / cursor / idempotency | Status |
|---|---|---|---|---|
| GET `/capabilities` | No query parameters | 200 `AgentCapabilities` | Session only; no resource data; no-store | Implemented |
| POST `/workspaces` | `CreateAgentWorkspace` | 201 `{ workspace: AgentWorkspace }` | Session owner; no retry deduplication | Implemented |
| GET `/workspaces` | `limit?`, `cursor?` | 200 `Page<AgentWorkspace>` | Owner list; workspace cursor | Implemented |
| GET `/workspaces/:id` | UUID | 200 `{ workspace }` | Owned workspace or 404 | Implemented |
| POST `/runs` | `CreateAgentRun`, `Idempotency-Key` | 201 `{ run: AgentRun }`; 200 duplicate | Owned workspace; owner/key; mismatch 409 `CONFLICT` | Implemented admission; execution Disabled |
| GET `/runs` | `limit?`, `cursor?`, `workspaceId?` | 200 `Page<AgentRun>` | Owner list; owned workspace filter; run cursor | Implemented |
| GET `/runs/:id` | UUID | 200 `{ run }` | Owned run; PostgreSQL authoritative | Implemented |
| GET `/runs/:id/events` | `Last-Event-ID?`; no query | 200 `text/event-stream` | Owned run before cursor validation; per-run sequence | Implemented |
| GET `/runs/:id/messages` | `limit?`, `cursor?` | 200 `Page<AgentMessage>` | Owned run; ascending sequence cursor | Implemented |
| GET `/runs/:id/steps` | `limit?`, `cursor?` | 200 `AgentStepHistory` | Owned run/workspace; bounded ascending step cursor | 17T-77 implementation candidate, review pending |
| POST `/runs/:id/messages` | `CreateAgentMessage`, `Idempotency-Key` | 201 `{ message }`; 200 duplicate | Owned nonterminal run; owner/run/key; mismatch or terminal 409 | Implemented endpoint; usable follow-up Disabled |

All implemented routes can return 401; resource routes can return 404; validated inputs,
UUIDs and cursors can return 400; POSTs can return 403. Only keyed admissions use 409.
No implemented Agent route currently returns 202, 302, 429, 502 or runtime-unavailable HTTP
503. `RUNTIME_UNAVAILABLE` is a persisted run error inside successful admission, not an
HTTP error or an eighth run status.

## 3. Capability discovery

`GET /api/v1/agent/capabilities` returns this complete authenticated response with
`Cache-Control: private, no-store`. It reflects actual application wiring, not interface
existence, fake adapters, Chat config, environment credentials or client flags. No runtime
activation config is connected to public admission. Future discovery and real dispatch
must change together under runtime/security/cost gates.

```json
{
  "schemaVersion": 1,
  "capabilities": {
    "workspaceManagement": { "available": true },
    "runAdmission": { "available": true },
    "runHistory": { "available": true },
    "runExecution": { "available": false, "reason": "runtime_unavailable" },
    "ask": { "available": false, "reason": "runtime_unavailable" },
    "plan": { "available": false, "reason": "runtime_unavailable" },
    "execute": { "available": false, "reason": "runtime_unavailable" },
    "durableMessages": { "available": true },
    "followUp": { "available": false, "reason": "runtime_unavailable" },
    "eventReplay": { "available": true },
    "cancellation": { "available": false, "reason": "not_implemented" },
    "sandboxFiles": { "available": false, "reason": "not_implemented" },
    "artifacts": { "available": false, "reason": "not_implemented" },
    "artifactDownload": { "available": false, "reason": "not_implemented" },
    "externalApproval": { "available": false, "reason": "not_implemented" },
    "cloudRuntime": { "available": false, "reason": "runtime_unavailable" }
  }
}
```

`workspaceManagement`: create/list/get blank metadata only, not patch/delete/import.
`durableMessages`: read persisted conversations, including initial task. `followUp`: an
instruction can reach an active execution loop. `runAdmission` never enables execution
controls. Artifact listing/access and download have separate flags. No provider names,
credentials, worker/lease IDs, internal quotas or host paths appear in this response.

Server `agentCapabilitiesSchema.parse` requires complete, coherent known metadata and
projects public fields. Shared client `readAgentCapabilities(unknown)` follows these rules:

- Missing/invalid envelope or unknown schema version: every feature disabled.
- Missing known entry, invalid boolean, conflicting metadata or unknown reason: that entry
  becomes `{ available: false, reason: 'unknown' }`.
- Unknown capability names/additive fields ignored, never interpreted as permissions.
- Execution requires Cloud runtime and run admission; modes require execution; follow-up
  also requires durable messages; download requires artifacts. Inconsistent affirmative
  metadata fails closed; server schema rejects it.
- UI checks `isAgentCapabilityAvailable(response, name)` for explicit affirmative support.
  Auth/network errors still need error handling. A 401 never grants a capability.

Discovery is not an authorization token. All server resource/mutation checks remain active.

## 4. Public DTO compatibility

Shared response schemas validate required fields and project known public fields while
accepting additive fields. HTTP responses remain explicit repository projections, never
whole database rows or `ClaimedRun` objects.

| DTO | Actual public fields |
|---|---|
| `AgentWorkspace` | `id`, `name`, `sourceKind: 'blank'`, `revision`, `createdAt`, `updatedAt` |
| `AgentRun` | `id`, `workspaceId`, `task`, `mode`, `runtime: 'cloud'`, `modelId`, `status`, `createdAt`, `updatedAt`; optional `phase`, `finishedAt`, `error`, `result` |
| `AgentMessage` | `id`, `workspaceId`, `runId`, `sequence`, `role: 'user' \| 'assistant' \| 'tool_summary'`, `content`, `createdAt` |
| Run `result` | `summary`, `artifactIds: string[]`, `verifiedChecks: { name, outcome: 'passed' \| 'failed' \| 'not_run', summary? }[]` |
| Run `error` | `{ code: string, message: string }` |
| `Page<T>` | `{ items: T[], nextCursor: string \| null }` |

IDs: UUIDs; timestamps: UTC ISO with milliseconds. Seven statuses unchanged: `queued`,
`running`, `awaiting_approval`, `applying`, `completed`, `failed`, `cancelled`. Optional
phases: `waiting_runtime`, `planning`, `executing`, `observing`, `verifying`. Queued REST
rows currently expose `waiting_runtime`; orchestrator phases may appear in events without
being in REST projections. Enum support does not imply an operational public action.
Internal fake completions have empty `artifactIds`; artifact storage is not implemented.

Normal admission exposes only run error `RUNTIME_UNAVAILABLE`. Existing internal worker
paths can persist `STEP_LIMIT_EXCEEDED`, `TOOL_ERROR`, `EXECUTION_FAILED`,
`VERIFICATION_FAILED`, `CANCELLED`, `UNKNOWN_TOOL`, `INVALID_ARGUMENTS`, `POLICY_VIOLATION`,
`INTERNAL_ERROR`, `ABORTED`, `PERMANENT_ERROR`, `TIMEOUT`, `SECURITY_VIOLATION` and
`RUNTIME_UNAVAILABLE` (the decision-provider allowlist in `types.ts`). Error `code` remains
a string: clients must tolerate unknown additive codes and display safe `message`, not
reinterpret an unfamiliar code as success or a new public status. This task does not
wire those workers into public admission or alter existing internal error semantics.

Candidate quota admission errors for a future execution-enabled run path:

| Code | HTTP | Meaning | Retry indication |
|---|---:|---|---|
| RATE_LIMITED | 429 | Rolling request or usage budget has no remaining reserved capacity | Retry-After may be returned |
| LIMIT_EXCEEDED | 422 | Configured upper bound or measured run usage exceeds a hard resource limit | No automatic retry |
| WORKSPACE_BUSY | 409 | Owner or workspace writable-run capacity is held by an active or unreconciled attempt | Retry-After may be returned |

These are sanitized error codes; reservation records, policy thresholds, lease
fingerprints, usage from other workspaces and provider diagnostics remain private. The
current public POST /runs path remains execution-disabled and returns its existing
RUNTIME_UNAVAILABLE run result. An execution-enabled admission must invoke the durable
quota reservation before queue dispatch and map these errors through the common error DTO.

Request types:

- `CreateAgentWorkspace`: `{ source: { kind: 'blank' }, name? }`; default `New Workspace`;
  supplied name trims to 1–255 UTF-8 bytes.
- `CreateAgentRun`: `{ workspaceId, task, mode?, runtime?, modelId? }`; defaults `ask`,
  `cloud`, sole alias `giga-agent-default`. Supplied values are strictly allowlisted.
- `CreateAgentMessage`: `{ content }`. Task/content trim to 1–16,384 UTF-8 bytes, reject NUL.
- No repository/baseRef, owner ID, native provider options, tool grants or client capabilities.

| Before | After 17T-68 | Impact / evidence |
|---|---|---|
| Backend local Workspace/Run/Message types | Same fields shared and re-exported | No response change; real API fixtures |
| No discovery | Authenticated capability metadata | Additive route; 401/fail-closed tests |
| Admission accepts modes, fails unavailable | Unchanged; discovery distinguishes execution | 201/200/409/replay regressions |
| Legacy web repository/baseRef/prUrl demo | Preserved; separate shared workspace boundary and discovery method | Legacy demo incompatible with real admission; needs Thư migration review |
| Proposal routes beside shipped routes | Explicit implemented/disabled/proposed matrix | No implied cancel/files/approval handler |
| Auth/Chat/Memory | Unchanged | Full API regressions |

Canonical fixtures: [`fixtures/agent.json`](../../packages/contracts/fixtures/agent.json),
checked against real responses and web consumers. Mock discovery uses the same disabled
runtime response. Historical `apps/web/mocks/agent` lifecycle/PR fixtures remain demos,
not current API fixtures. Full workspace UI migration is outside this task. No frontend
compatibility sign-off is claimed.

## 5. Idempotency and pagination

- Keys: 1–128 ASCII chars; first alphanumeric, rest alphanumeric or `._:-`. Missing/invalid
  required key is 400. Workspace creation has no idempotency semantics.
- Run key namespace: authenticated owner. SHA-256 fingerprints normalized workspace/task/
  mode/runtime/model. Defaults, UUID case and whitespace normalize before comparison.
  First admission 201, exact retry 200 with current persisted run, changed tuple 409.
  Run, initial message (migration 013), queued/failure events commit atomically. Replay
  creates no new messages/events/execution.
- Message namespace: authenticated owner + run. Fingerprint uses normalized user role/content.
  First 201, exact retry 200, changed content 409. Exact replay is checked before terminal
  conflict; new follow-up to terminal run is 409. Messages cannot escalate mode/tools,
  approve effects or modify worker leases.
- Workspace/run lists: default 20, max 100; `createdAt DESC, id DESC`. Base64url cursors bind
  collection kind and optional workspace filter, preserving PostgreSQL microseconds.
  UUID/time/calendar/query validation happens before SQL.
- Message list: **default 50**, max 100; `sequence ASC`, exclusive cursor bound to a run.
  This corrects the old document's default 20; implementation remains unchanged.
- One value per supported query parameter. Unknown/repeated params, noncanonical limits
  and malformed/mismatched cursors return 400. Cursors never authorize access; owner
  predicates still apply. Keyset pages are not transaction snapshots.

## 6. SSE replay and reconciliation

1. Authorize run before interpreting `Last-Event-ID`. Per-run cursor, never global.
   Missing/empty = 0. Canonical decimal integers 0–2,147,483,647; malformed/future IDs
   return 400 before headers. Query `after` is not implemented.
2. Replay strictly greater sequences ascending, at most 100 per DB read; drain committed
   pages before terminal close. Terminal cursor returns empty 200 SSE. Admission commits
   ID 1 `run.status` (`queued`, `waiting_runtime`) and ID 2 `run.failed`
   (`RUNTIME_UNAVAILABLE`) with failed row atomically. Historical queued replay cannot
   override a terminal run fetched from PostgreSQL.
3. Poll active durable state every 500 ms; nonpersisted `heartbeat` with `{}` and no ID
   every 15 seconds idle; close after 60 seconds observation. Disconnect, timeout,
   backpressure and DB failure close observation only, never execution or saved run state.
4. Client retains last processed ID separately per run, deduplicates replay and ignores
   unknown additive names/fields while advancing its cursor. Transport safely parses
   unknown names; Agent reducer/reconnect integration remains frontend work. Heartbeat
   is not completion or a new business event.
5. After disconnect/error/timeout, GET Run (PostgreSQL terminal state authoritative),
   reload messages as needed, reconnect with that run's last processed ID. Closed SSE
   never implies success. Refresh reconstructs via REST/replay, not browser-only state.
   No retention/truncation/replay-expired behavior is implemented yet.

Persisted admission/internal-orchestrator events:

| Event | Public data |
|---|---|
| `run.status` | `{ runId, status, phase? }` |
| `plan.updated` | `{ runId, version, steps: string[] }` summaries |
| `tool.started` | `{ runId, toolCallId, name, stepNumber }` |
| `tool.completed` | `{ runId, toolCallId, outcome: 'success', durationMs, summary? }` |
| `tool.failed` | `{ runId, toolCallId, code, summary }` |
| `run.completed` | `{ runId, artifactIds, verifiedChecks, summary? }` |
| `run.failed` | `{ runId, code, message }` |

Internal cancellation uses `run.status` with `cancelled`, not a new `run.cancelled` event.
Public cancellation is the separate DRAFT candidate above. Results/events persist before observation. No raw tool bodies,
chain-of-thought, provider credentials or worker/lease metadata in public DTOs.
`approval.required`, `approval.decided`, `artifact.ready`, `run.phase` are future proposals.

## 7. Reserved endpoints and implementation candidates

Routes marked Proposed have no handlers. All schemas in this document remain DRAFT.

| Method / route | Proposed request/result | Status |
|---|---|---|
| PATCH `/workspaces/:id` | name + expectedRevision → workspace; stale 409 | Proposed |
| DELETE `/workspaces/:id` | Authorized lifecycle/retention cleanup → 204 | Proposed |
| GET `/workspaces/:id/files` | Safe path → saved snapshot file tree | Proposed |
| GET `/workspaces/:id/files/content` | Bounded text → content/encoding/revision | Proposed |
| POST `/workspaces/:id/uploads` | Checked upload/import → upload metadata; protocol TBD | Proposed |
| POST `/runs/:id/cancel` | Durable bounded stop acknowledgement; provider cleanup remains separate | DRAFT implementation candidate, human review pending |
| GET `/runs/:id/artifacts` | Owner-scoped durable artifact list/cursor | Proposed |
| GET `/artifacts/:id/download` | Short-lived authorized URL or streamed download | Proposed |
| GET `/approvals/:id` | Owner-scoped `{ approval }` | DRAFT 17T-78 candidate |
| POST `/approvals/:id/decision` | decision + effectHash + idempotency → `{ approval }` | DRAFT 17T-78 candidate |

External approvals must bind actor, run, exact action hash, target, expiry and current policy.
Normal isolated sandbox writes do not require a GitHub PR. Real runner activation remains
gated by [ADR-003](../decisions/ADR-003-agentic-workspace-and-isolated-runtime.md), locked
INV-07, security and cost approval. No host execution fallback. Legacy `/runs/:id/proposal`
and `/runs/:id/decision` are historical GitHub mock proposals, not shipped compatibility
adapters. No deployment, E2B provisioning or external effects are authorized by this contract.

## 8. Acceptance

See [17T-68 evidence](../evidence/17T-68-agent-api-capabilities.md) for exact commands,
results, HEAD SHA, CI links and review risks.

- [ ] Trà approves admission, DTOs, tenant filters, public events and capability mapping.
- [ ] Thư independently approves schema, disabled-mode UX, new workspace imports, mock
  separation, 201/200/409, message default 50 and per-run replay/dedup/reconciliation.
- [ ] Independent security review confirms no internal leak/grant escalation/Cloud execution.
- [ ] Deployed browser Auth/CSRF/SSE compatibility passes before explicit API freeze.

**No joint approval or API freeze is claimed.**

## Bounded external effect approval candidate (17T-78)

Both routes use session authentication and return `200 { approval: AgentApproval }`
with `Cache-Control: private, no-store`. Missing and other-owner approvals return
the same 404. The decision route uses the existing trusted Origin/Referer CSRF middleware,
the bounded `Idempotency-Key` header, and exactly `{ decision: "approve" | "reject", effectHash }`.
Malformed requests return 400. Decisions on expired, revoked, mismatched or previously
decided effects return 409. Same-key/same-decision retries return the current projection
without a second audit record. Reusing the key for a different decision, effect hash,
or approval ID returns 409. Policy revision changes invalidate approvals, including retries.

The candidate descriptor represents one private preview proposal with a repository
reference, branch, fixed preview scope and expiry of at most 15 minutes. Its hash binds
effect type, target, exact parameters, scope, policy revision and expiry. Database records
bind the owner and run. Free-form tool arguments and other effect types are rejected.
There is one approval record per Execute run. Request creation requires a current lease
and settled sandbox work. Cancellation revokes pending and approved records in the same
transaction as the run transition. Status uses `pending`, `approved`, `rejected`,
`revoked`, or `expired`. Existing run state and SSE schemas are preserved.

The decision records human intent. The executor and `externalApproval` discovery are
disabled. Real controls require agreement on the DTO, independent review, approved
provider and scope validation, and an approved execution path that rechecks and consumes
the exact approval. No public discovery method for a run's approval ID is proposed here.
