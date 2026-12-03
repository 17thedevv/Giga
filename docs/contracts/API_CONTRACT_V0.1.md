# Giga API Contract v0.1 — DRAFT

> **Status:** PROPOSED / NOT IMPLEMENTED · **Date:** 2026-10-12 · **Primary:** Trà (backend) · **Reviewer:** Thư (frontend).
> This document is a frontend–backend interface proposal, not evidence of implemented endpoints. Review proposed routes and DTOs together at the W1 contract gate; mark the concrete v1 contract FROZEN only after W2 browser auth/SSE integration checks and compatibility tests pass.
> **Compatibility policy:** [ADR-001](../decisions/ADR-001-api-compatibility.md) · [Architecture Invariants](../architecture/INVARIANTS_V0.1.md). The **policy** is locked; the exact v1 endpoint schema remains DRAFT until sign-off.
> **References:** [Project Plan v0.1](../01-project-plan-v0.1.md) · [W1 daily plan](../planning/W01-daily-plan.md) · [Linear Giga](https://linear.app/17thedev/project/giga-cloud-mini-project-0656a578ee3b).

## 1. Principles

- Public API prefix: `/api/v1` (except `/health`). JSON properties use `camelCase`, timestamps use UTC ISO 8601, resource IDs are opaque strings (UUID initially).
- HTTPS only on public cloud. All protected endpoints require an authenticated session. No API keys or GitHub tokens are sent to the browser.
- Errors use a stable shape; validate all request bodies server-side; typed DTOs shared under `packages/contracts` after review.
- Streaming uses standard Server-Sent Events (SSE). For POST chat streams, the browser uses `fetch()` + readable stream, NOT native `EventSource` (which only sends GET).
- Routes and payloads below are tentative. Every change affecting compatibility must update this contract with a PR.

## 2. Common types

```ts
type ID = string;
type ISODateTime = string;
type User = { id: ID; email: string; displayName: string };
type Conversation = { id: ID; title: string; createdAt: ISODateTime; updatedAt: ISODateTime };
type Message = { id: ID; conversationId: ID; role: 'user' | 'assistant'; content: string; createdAt: ISODateTime };
type AgentRunStatus = 'queued' | 'running' | 'awaiting_approval' | 'applying' | 'completed' | 'failed' | 'cancelled';
type AgentRun = { id: ID; workspaceId: ID; status: AgentRunStatus; task: string; mode: 'ask' | 'plan' | 'execute'; runtime: 'cloud'; createdAt: ISODateTime; updatedAt: ISODateTime; result?: { summary: string; artifactIds: ID[] }; error?: ApiError };
// ChangeProposal is an OPTIONAL GitHub integration artifact, not a required Agent outcome.
type ChangeProposal = { id: ID; runId: ID; baseCommitSha: string; files: Array<{ path: string; status: 'added' | 'modified' | 'deleted'; unifiedDiff: string }>; createdAt: ISODateTime };
type ApiError = { code: string; message: string; details?: Record<string, unknown>; requestId?: string };
type ReasoningEffort = 'low' | 'medium' | 'high';
type ModelMetadata = {
  id: string;
  capabilities: ('text' | 'streaming' | 'structured' | 'embeddings' | 'tool_calling')[];
  reasoning: { supported: boolean; efforts: ReasoningEffort[] };
};
```

**JSON response convention:** one object for single-resource operations; collection responses contain `{ items: T[], nextCursor: string | null }`; failures contain `{ error: ApiError }`. HTTP status conveys success/failure.

**Recommended error codes:** `VALIDATION_ERROR` (400/422), `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `CONFLICT` (409), `RATE_LIMITED` (429), `UPSTREAM_ERROR` (502), `INTERNAL_ERROR` (500). Do not expose upstream secrets, stack traces, or sensitive prompts in public errors.

## 3. Auth & session

| Method | Path | Input | Output |
|---|---|---|---|
| POST | `/api/v1/auth/register` | `{ email, password, displayName }` | `201 { user }` |
| POST | `/api/v1/auth/login` | `{ email, password }` | `200 { user }` + session cookie |
| POST | `/api/v1/auth/logout` | session | `204` + expired cookie |
| GET | `/api/v1/auth/me` | session | `200 { user }` |

- Passwords must be hashed with a current password hashing algorithm (Argon2id recommended). Do not log raw passwords.
- **Proposed session:** server-managed session ID in `HttpOnly; Secure` cookie; browser sends credentials where necessary. All state-changing cookie-authenticated routes require CSRF protection and strict allowed origins.
- **Cloud deployment decision gate:** Render static site and API may be cross-site; cookie `SameSite` and browser third-party restrictions require real-browser testing. Prefer a same-origin API proxy/custom domain; if separate cross-site origins are retained, document browser support and implement correct `SameSite=None; Secure`, CORS and CSRF measures. Do not claim this is solved until W2 cloud test passes.
- Account registration may be restricted to demo users if public signups increase abuse risk.

## 17T-12 same-origin hosting candidate

Render static-site rewrites were measured buffering POST SSE on the demo deployment.
The opt-in `SERVE_WEB=true` server configuration serves the reviewed
`apps/web/dist` bundle from the API origin, using the existing Node adapter.
It adds GET/HEAD assets and known frontend navigation paths; it does not rename
API endpoints or change DTOs, SSE events, session cookies, authorization or persistence.
Unknown API routes and unsupported methods retain structured JSON errors.
Without the flag, the API-only behavior remains the default.

Frontend and backend review must confirm deep-link/asset boundaries, the deployed
browser cookie/CSRF behavior and incremental SSE at that shared origin.
This deployment candidate does not freeze API v1.


## 4. Conversations & Chat

The [17T-37 Chat BYOK candidate](CHAT_BYOK_API_V0.1.md) adds optional,
owner-scoped encrypted Gemini credentials and a dedicated Chat preference.
Platform mode stays the default; API v1 remains DRAFT.

The [17T-41 Model Reasoning candidate](GIGACHAT_RUNTIME_API_V0.2.md#model-reasoning-capability-candidate--17t-41)
and [ADR-007](../decisions/ADR-007-model-reasoning-capability.md) add provider-agnostic
model reasoning controls (`reasoningEffort: 'low' | 'medium' | 'high'`) and trusted model capability
discovery via `GET /api/v1/models`.

The [17T-32 implementation candidate](GIGACHAT_RUNTIME_API_V0.2.md#implementation-candidate--17t-32)
specifies the first persisted POST stream + GET generation slice, required Idempotency-Key,
duplicate reconciliation and failed terminal events. The
[17T-34 durable Stop candidate](GIGACHAT_RUNTIME_API_V0.2.md#durable-stop-implementation-candidate--17t-34)
adds cancel, stopped state and a stopped SSE terminal. The
[17T-35 streamed variant candidate](GIGACHAT_RUNTIME_API_V0.2.md#streamed-retry--regenerate-candidate--17t-35)
adds latest-turn Retry/Regenerate SSE, variant inspection and completed-only selection.
API v1 remains DRAFT.

> **Current implementation status; API remains DRAFT:** See [GigaChat Runtime v0.2](../architecture/GIGACHAT_RUNTIME_V0.2.md), [Shared LLM Engine v0.1](../architecture/LLM_ENGINE_V0.1.md) and [Runtime API/SSE addendum](GIGACHAT_RUNTIME_API_V0.2.md). The implementation now includes persisted streaming, generation inspection, durable Stop, Retry/Regenerate, optional skill selection, configured admission limits and provider error normalization. These additions still require joint compatibility review and deployed browser checks; no API freeze is claimed.


| Method | Path | Input | Output |
|---|---|---|---|
| GET | `/api/v1/me/chat-usage` | session | `200 ChatUsageResponse` |
| GET | `/api/v1/models` | session | `200 { models: ModelMetadata[] }` |
| GET | `/api/v1/conversations?cursor=&limit=20` | query pagination | `200 { items: Conversation[], nextCursor }` |
| POST | `/api/v1/conversations` | `{ title?: string }` | `201 { conversation }` |
| GET | `/api/v1/conversations/:id` | conversation ID | `200 { conversation, messages: Message[] }` |
| PATCH | `/api/v1/conversations/:id` | `{ title: string }` (1–255 trimmed characters) | `200 { conversation }` |
| DELETE | `/api/v1/conversations/:id` | conversation ID | `204` |
| POST | `/api/v1/conversations/:id/messages:stream` | `{ content: string, modelId?: string, reasoningEffort?: 'low' \| 'medium' \| 'high', skillIds?: UUID[] }` | `200 text/event-stream` |
| POST | `/api/v1/conversations/:id/generations:stream` | `{ userMessageId: UUID, action: 'retry' \| 'regenerate', modelId?, reasoningEffort?, skillIds?: UUID[] }` | `200 text/event-stream` |
| GET | `/api/v1/conversations/:id/generations/:generationId` | generation ID | `200 { generation }` |
| GET | `/api/v1/conversations/:id/messages/:userMessageId/generations` | latest user-message ID | `200 { userMessageId, selectedGenerationId, items }` |
| POST | `/api/v1/conversations/:id/generations/:generationId/cancel` | empty body + `Idempotency-Key` | `202 { generation }` when cancellation is accepted; terminal state may return `200` |

Conversation listing uses an opaque keyset `cursor`, a default `limit` of 20 and a maximum
limit of 100. Conversation mutations and message reads require the authenticated owner.
`skillIds` is optional on both streaming admission routes; when supplied it must contain at
most three unique UUIDs. The server resolves them only among the authenticated user's
installed, enabled skills that support Chat. No skill is implicitly selected by the client.
Unknown request fields are rejected.

| Prior behavior | Implemented candidate | Compatibility and review |
|---|---|---|
| Conversation history returned one page | Opaque keyset pagination with `nextCursor` | Additive query/result behavior; frontend and backend review pending |
| Conversations could be created/read/deleted | Owner-scoped `PATCH` rename and cursor pagination | Additive route behavior; rename title is bounded to 255 characters |
| New prompt streaming only | Persisted generation inspection, durable cancellation and streamed Retry/Regenerate | Additive routes/state transitions; see the Runtime API/SSE addendum; joint review pending |
| Chat had no request-selected skills | Optional `skillIds` on prompt and variant admission | Additive request field; absent field preserves existing behavior; review pending |

**Streaming example** (each SSE `data:` is valid JSON):

```text
event: message.started
data: {"messageId":"msg_1","conversationId":"conv_1"}

event: message.delta
data: {"messageId":"msg_1","text":"Hello"}

event: message.completed
data: {"messageId":"msg_1","createdAt":"2026-10-12T00:00:00.000Z"}

```

- Server persists the user message and completed assistant result; decide on partial-response persistence in W2 design. Errors after a stream starts use `event: stream.error` followed by a terminal event/close, not an HTTP status rewrite.
- A single conversation must not initiate overlapping chat generations in v0.1 (`409 CONFLICT`). UI handles retry, abort, empty responses, rate limit and unauthenticated states.
- `modelId` is an allowlisted alias exposed by backend, not arbitrary provider/model parameters. MVP may offer just one model.

### Giga Key usage candidate

`GET /api/v1/me/chat-usage` takes no request fields and returns the session owner's
metadata with `Cache-Control: no-store`. An absent or expired session returns
`401 UNAUTHENTICATED`. The shared response is defined in
[`packages/contracts/chat.d.ts`](../../packages/contracts/chat.d.ts).

```json
{
  "selectedMode": "platform",
  "credentialStatus": "missing",
  "platform": { "availability": "available", "limit": 20, "used": 1, "remaining": 19 },
  "byok": { "used": 0 },
  "demoProviderBudget": {
    "availability": "unavailable",
    "providerCalls": { "limit": 20, "used": null, "remaining": null },
    "outputTokens": { "limit": 20480, "reserved": null, "remaining": null },
    "maxOutputTokensPerAttempt": 1024
  },
  "resetAt": "2026-12-04T00:00:00.000Z"
}
```

- `selectedMode` is `platform` or `byok`. `credentialStatus` describes the saved Gemini key
  and is `disabled`, `missing`, `unverified`, `valid` or `invalid`. The existing
  [credential and preference routes](CHAT_BYOK_API_V0.1.md) manage the key and selection.
- `platform.availability` is `not_configured`, `user_quota_exhausted`,
  `platform_quota_exhausted` or `available`. It reflects configuration and
  durable admission limits. Provider throttling and outages surface on generation.
  `limit`, `used` and `remaining` refer to the caller's platform allotment.
- `byok.used` is the caller's admitted personal-key request count for the same
  day. `resetAt` is the next UTC midnight in ISO 8601. The response omits provider
  identifiers, credential IDs, usage by other accounts, and platform totals.
- `demoProviderBudget` describes the separate, non-resetting platform Gemini
  acceptance budget. Its availability is `available`, `exhausted` or `unavailable`.
  A missing/unreconciled ledger or paused budget returns null counters, never zero.
  `providerCalls.used` includes reconciled prior calls and durable outbound reservations;
  `outputTokens.reserved` includes reconciled output and worst-case reservation for every
  dispatched platform attempt. A pool failover reserves a separate call. Each reservation
  is retained across restart, cancellation, timeout and ambiguous failure. The hard
  per-attempt output maximum is 1,024 tokens. BYOK traffic is outside the platform-owned
  Gemini budget and continues to use its personal key and account quota.

Both streaming POSTs can return the existing error envelope with HTTP `429`
and `Retry-After` before any SSE frame. Use `CHAT_USER_QUOTA_EXHAUSTED` for the
account's daily platform limit, `CHAT_PLATFORM_QUOTA_EXHAUSTED` for the shared
daily limit, `CHAT_CONCURRENCY_LIMIT` for the account's active generation limit,
and the existing `RATE_LIMITED` for process-local request throttling.
A missing database quota policy or a replica configured with different limits returns
`503 SERVICE_UNAVAILABLE` for platform admission and usage reads. BYOK remains explicitly selected.
Same-conversation overlap and idempotency reconciliation retain HTTP `409`.
Existing SSE event names, data shape and terminal order remain in place.
Stream error codes include the existing credential and rate/timeout/unavailable
codes, `DEMO_PROVIDER_BUDGET_EXHAUSTED` when the shared acceptance budget is used,
`DEMO_PROVIDER_BUDGET_UNAVAILABLE` when its ledger is absent/paused/unavailable, and
`PROVIDER_FAILURE` for a rejected or malformed provider response. Budget errors occur
inside the established SSE stream after generation admission, so the daily platform
quota still counts that admitted generation.

The API fixes credential mode at admission and resolves the matching credential
immediately before invoking Gemini. If the user's mode changes before resolution,
the stream fails with `CHAT_CREDENTIAL_UNAVAILABLE`. Replacements in the same mode
use the latest selected key at resolution. Each new prompt, Retry or Regenerate
is one request. Idempotency replays, rejected admissions and pool retries do not
add another generation charge. Admitted cancellation or failure retains the
charge. Provider attempts and observed token usage are recorded internally.

| Prior behavior | Candidate behavior | Compatibility and evidence |
|---|---|---|
| Credential and preference endpoints only | Authenticated self-service usage GET | Additive route; owner/auth/redaction fixtures |
| Process throttle and generic active-account 429 | Distinct quota and concurrency codes in the same 429 envelope | Existing clients can handle 429; Settings should branch on code; PostgreSQL fixture coverage |
| Mode resolved immediately before provider | Mode fixed at admission, credential resolved immediately before provider | Mode-change race fails safely; normal explicit selection, requests and SSE remain compatible |
| Generations record state and completion tokens | Forward-only 020–022 add quota, attempt reservations and a database gate that blocks older API code from starting platform Chat after rollback | Populated 019 upgrade, ACL, concurrent reservations, process restart, fail-closed and transport fixtures; the acceptance row remains unseeded until prior Gemini usage is reconciled |

API v1 remains **DRAFT**, pending joint review and deployed browser checks.

## 5. GigaAgent — Workspace-first Runs and Approvals (DRAFT v0.2)

The [17T-44 implementation candidate](GIGA_AGENT_API_V0.2.md#implementation-candidate--17t-44)
implements only blank Workspace create/list/get, Run create/list/get, and durable event
replay. No runner exists: admitted runs persist `failed` / `RUNTIME_UNAVAILABLE`.
The table below remains the broader proposal; files/messages/cancel/artifacts/approvals
are not implemented by this slice. See [ADR-008](../decisions/ADR-008-agent-control-plane-foundation.md).

> **Design direction changed 2026-10-13.** The GitHub-first repository→diff→PR design was an unfrozen draft, not a required Agent behavior. GigaAgent is now a general-purpose Agentic Workspace, independent from GigaChat. [Agent API v0.2](GIGA_AGENT_API_V0.2.md), [Architecture](../architecture/GIGA_AGENT_ARCHITECTURE_V0.2.md) and proposed [ADR-003](../decisions/ADR-003-agentic-workspace-and-isolated-runtime.md) are the current candidates. Only the 17T-44 subset above has an implementation candidate; nothing is FROZEN.

| Method | Route | Responsibility |
|---|---|---|
| POST | /api/v1/agent/workspaces | Create blank workspace; Git optional |
| GET | /api/v1/agent/workspaces | List authorized workspaces |
| GET | /api/v1/agent/workspaces/:id | Workspace metadata |
| GET | /api/v1/agent/workspaces/:id/files | Saved file tree |
| POST | /api/v1/agent/runs | Create run with workspaceId, task, mode, runtime |
| GET | /api/v1/agent/runs | List run history |
| GET | /api/v1/agent/runs/:id | Current run status and result |
| GET | /api/v1/agent/runs/:id/events | Replayable SSE |
| POST | /api/v1/agent/runs/:id/messages | Follow-up instructions |
| POST | /api/v1/agent/runs/:id/cancel | Safe cancellation |
| GET | /api/v1/agent/runs/:id/artifacts | Durable results and downloads |
| POST | /api/v1/agent/approvals/:id/decision | Decide exact privileged/external effect |

**Request**: { workspaceId, task, mode: 'ask'|'plan'|'execute', runtime:'cloud', modelId? }; no required repository/baseRef. GitHub import and PR publication are optional integrations.

**States**: queued, running, awaiting_approval, applying, completed, failed, cancelled. Within running, use an optional phase planning/executing/observing/verifying. Completed means evidenced task output, **not** PR creation. Applying is for approved external actions; normal sandbox file edits/builds stay running.

**SSE**: Keep proposed run.status, tool.started, tool.completed, run.completed, run.failed, heartbeat; new plan.updated, approval.required, artifact.ready are candidates requiring DTO/replay tests and Thư review. Store event IDs before broadcasting; Last-Event-ID reconnection cannot restart a task.

**Safety**: Hono/API host never executes model-generated shell. A separately isolated sandbox may run bounded code only after security/ADR approval. Ordinary authorized sandbox file writes need no GitHub-style review; privileged/external actions require explicit authenticated effect approval. Existing INV-07 remains controlling.

**Compatibility**: This replaces an unfrozen Agent-only draft. The Auth/Conversation/Chat SSE draft sections are unaffected.

## 6. HTTP status, security & UX acceptance tests

- Every resource is scoped to the authenticated user; another user requesting its ID gets `403` or `404` without information leakage.
- Unknown input fields rejected or stripped consistently; JSON body size/rate limits defined in config.
- Login invalid password returns generic error; logout clears the session; browser refresh preserves authorized state.
- Streaming works from deployed HTTPS web UI, including network abort and upstream error.
- Chat delete denies cross-user data access and does not leave orphaned user-visible records.
- Agent users cannot access another user's workspace/run/artifacts or approve another user's privileged effect; duplicate approval cannot duplicate external actions.
- CORS is origin-allowlisted; no wildcard with credentialed endpoints; CSRF policy tested from an unrelated origin.
- Health checks never expose connection strings or credentials.

## 7. Open questions — resolve at W1/W2 gate

- Auth deployment topology: same-origin reverse proxy or explicit cross-site cookie policy?
- Database schema details, message deletion semantics, TTL for run events?
- LLM provider/model selection, provider failure recovery and configurable user quotas?
- GitHub authentication: fine-grained token for a dedicated demo repository or GitHub App? Document exact permissions.
- Event replay mechanism and persistence strategy during Render service restarts?
- Whether agent proposals need a second confirmation when base branch changes?

## 8. Contract sign-off checklist

- [ ] Trà validates routes, persistence assumptions, run state machine and security.
- [ ] Thư validates full UX states, typed payloads, SSE handling and error/empty cases.
- [ ] Both validate authentication in deployed browser environment and cost limits.
- [ ] Freeze accepted DTOs under `packages/contracts` with mock fixtures and integration tests.

**Tracking:** [17T-8 API contract](https://linear.app/17thedev/issue/17T-8/w1-api-contract-va-database-design-v01).
