# GigaChat Memory REST API and DTO Proposal v0.1

> **STATUS: DRAFT / SETTINGS AND ITEM CRUD IMPLEMENTATION CANDIDATE; NOT FROZEN.** This is a **candidate extension** to the canonical [API Contract v0.1](API_CONTRACT_V0.1.md). Requires Trà backend and Thư frontend review, contract fixtures and browser auth/CSRF testing under [ADR-001](../decisions/ADR-001-api-compatibility.md). Product choice: Hybrid Memory. Tracking [17T-22](https://linear.app/17thedev/issue/17T-22).

## 1. Global protocol invariants

- Prefix: /api/v1; JSON fields: camelCase; IDs: UUID strings; timestamps: UTC ISO 8601.
- Auth: existing server-managed session cookie; user ID **only from authenticated session**. Never accept an arbitrary userId as ownership authority.
- POST/PATCH/DELETE use reviewed CSRF/origin protections, including the 17T-23 security fix; no permissive cross-origin credentials policy.
- Collection result: { items: [...], nextCursor: string | null }. Single resource: named object.
- Error result: { error: { code, message, details?, requestId? } } with status semantics as in the canonical draft. Never expose secrets, sensitive content or attacker-controlled headers in errors.
- GET/HEAD read-only. Body size/rate limits, content length limits, reliable pagination and anti-enumeration must be validated server-side.
- Do not return raw embeddings, internal prompts, HMAC suppressions, complete background job payloads or hidden content sources.

## 2. Proposed routes

| Method | Route | Request | Response | Authorization / behavior |
|---|---|---|---|---|
| GET | /api/v1/memory/settings | none | 200 { settings } | Session required; defaults returned when row absent |
| PATCH | /api/v1/memory/settings | partial settings + expectedRevision | 200 { settings } | CSRF; atomically increment policy revision; invalidate stale jobs |
| GET | /api/v1/memories?cursor=&limit=20 | optional category/status filters | 200 { items, nextCursor } | Own memory items only; active by default |
| POST | /api/v1/memories | content, category, optional scope=global; `Idempotency-Key` header | 201 { memory }; same-key replay 200 | Session owner; Memory must be enabled; sources deferred |
| GET | /api/v1/memories/:id | none | 200 { memory } | 404 for wrong owner or missing |
| PATCH | /api/v1/memories/:id | content/category + expectedRevision | 200 { memory } | CSRF; 409 on stale revision; re-index |
| DELETE | /api/v1/memories/:id | none | 204 | CSRF; purge vectors, invalidate jobs, suppression policy |
| GET | /api/v1/memory/suggestions?cursor=&limit=20 | pending by default | 200 { items, nextCursor } | Own suggestions only |
| POST | /api/v1/memory/suggestions/:id/decision | decision=accept/reject, idempotencyKey header candidate | 200 { suggestion, memory? } | CSRF; expiry and policy revision checked |

A separate **batch forget / clear suppression-history endpoint is an open design question**, not an agreed v0.1 API. Avoid adding a raw vector search endpoint for public browsers.

## 3. Settings DTO

The settings candidate uses UTC account creation time for the initial read-only
defaults. An authenticated PATCH must supply at least one setting and
the current revision. A successful PATCH increments the consent revision.
First opt-in and selection of automatic capture are separate settings changes.
Disabling resets automatic mode to suggest, which requires a new explicit
automatic selection after re-enabling. Session ownership and the existing
trusted Origin/Referer CSRF policy apply. Settings responses are private and
are not cached. Item CRUD, retrieval, indexing and workers remain proposed.

~~~ts
type MemoryCaptureMode = 'off' | 'suggest' | 'auto';

interface MemorySettings {
  enabled: boolean;           // default false, gates both read and capture
  captureMode: MemoryCaptureMode; // default suggest for future opt-in
  useInChat: boolean;         // default true; effective only if enabled
  revision: number;           // monotonically increases on settings change
  updatedAt: string;          // ISO UTC
}
~~~

GET example (not consented yet):

~~~json
{
  "settings": {
    "enabled": false,
    "captureMode": "suggest",
    "useInChat": true,
    "revision": 0,
    "updatedAt": "2026-10-13T00:00:00.000Z"
  }
}
~~~

PATCH example:

~~~json
{
  "enabled": true,
  "captureMode": "suggest",
  "expectedRevision": 0
}
~~~

Rules: enabling requires a deliberate UI action. Switching to auto requires a separately explicit action; no implicit escalation. Disabling increments revision/policy_epoch, blocks retrieval immediately, invalidates queued extraction/indexing effects but **does not erase** already stored memory. captureMode=off disallows automatic/suggested extraction; authorized manual saves remain possible while enabled=true. useInChat=false suppresses retrieval without deleting items.

## 4. Memory resource DTO

~~~ts
type MemoryCategory = 'preference' | 'fact' | 'project_decision' | 'goal';
type MemoryOrigin = 'manual' | 'suggested' | 'automatic';
type MemoryIndexStatus = 'pending' | 'ready' | 'failed';

interface MemoryItem {
  id: string;
  content: string;
  category: MemoryCategory;
  origin: MemoryOrigin;
  scope: 'global';  // v0.1; project scope is deferred
  revision: number;
  indexStatus: MemoryIndexStatus;
  createdAt: string;
  updatedAt: string;
  sources?: Array<{
    conversationId: string;
    messageId: string;
    createdAt: string;
  }>; // only currently authorized surviving source links
}
~~~

POST /api/v1/memories (manual save; current implementation candidate):

~~~json
{
  "content": "The Giga project uses PostgreSQL.",
  "category": "project_decision",
  "scope": "global"
}
~~~

201 response:

~~~json
{
  "memory": {
    "id": "f9749c40-ef4f-4717-a3ef-c6edbddc8b10",
    "content": "The Giga project uses PostgreSQL.",
    "category": "project_decision",
    "origin": "manual",
    "scope": "global",
    "revision": 1,
    "indexStatus": "pending",
    "createdAt": "2026-10-13T08:00:00.000Z",
    "updatedAt": "2026-10-13T08:00:00.000Z"
  }
}
~~~

No client-controlled origin field; server decides origin. Item creation requires `enabled=true`; `captureMode=off` still allows this explicit manual save. This implementation does not accept source references; source messages are deferred until owner mapping, retention and removal behavior are jointly reviewed. Recognized credential patterns are redacted before persistence and the safe content is returned; redaction is pattern-based and cannot detect every secret. Request bodies are not logged. Every item reports `indexStatus: pending`; no embedding call or worker is wired. A manual chat command is not implemented.

PATCH body: { content, category?, expectedRevision } (at least one mutable change). The current candidate increments the item revision and updates its keyed content fingerprint; it does not queue indexing. Return 409 CONFLICT for stale expectedRevision; validate lengths and categories. DELETE returns 204 on successful removal and 404 for missing, wrong-owner or repeated deletion. Delete content and insert a per-owner keyed suppression fingerprint in the same transaction; never persist deleted plaintext or return the fingerprint. The runtime role cannot alter item ownership/origin or update/delete suppression records.

Create requires an `Idempotency-Key` header (1–128 ASCII letters, digits, `.`, `_`, `:`, or `-`). Repeating the same key and persisted request returns the same item with 200. Reusing the key for different content returns 409. A retained content-free tombstone causes a retry after deletion to return 409 rather than recreating the item. Key and request digests are HMAC-SHA-256 values; the raw header and request content are not stored in the idempotency table.

Item create/edit/delete require backend-only `MEMORY_SUPPRESSION_HMAC_KEY`, canonical base64 for 32 random bytes. With no valid key, those writes fail closed with 503; GETs and consent settings remain available. Fingerprints use a versioned purpose string. Key rotation is not implemented: before production use, a reviewed rotation/key-retention plan must preserve old suppression matches. Suppression records currently have no public clear endpoint or retention policy. The batch forget/clear-suppression route remains an open API design question and is not implemented.

List pagination: limit default 20, maximum reviewed (candidate 100); opaque stable cursor sorted by updatedAt DESC and id DESC; server derives owner. Only active memory items appear unless an explicit safe status filter is documented.

## 5. Suggestions DTO and decisions

~~~ts
type SuggestionStatus = 'pending' | 'accepted' | 'rejected' | 'expired';

interface MemorySuggestion {
  id: string;
  proposedContent: string;
  category: MemoryCategory;
  status: SuggestionStatus;
  createdAt: string;
  expiresAt: string;
  source?: { conversationId: string; messageId: string };
}
~~~

GET /api/v1/memory/suggestions returns pending items. Accepted/rejected suggestions may be retrieved as history only if explicitly reviewed.

POST /api/v1/memory/suggestions/:id/decision:

~~~json
{ "decision": "accept" }
~~~

200 response (accept):

~~~json
{
  "suggestion": {
    "id": "9d1a2278-8490-48cd-8b7c-8904139e52fe",
    "status": "accepted"
  },
  "memory": {
    "id": "f9749c40-ef4f-4717-a3ef-c6edbddc8b10",
    "indexStatus": "pending"
  }
}
~~~

Accept and memory creation must occur in **one transaction**, with a durable unique acceptance effect. Duplicate retries must not duplicate memories. Reject creates no long-term memory. Stale/expired suggestion is rejected consistently (proposed 409); wrong owner is 404. Policy turned off before decision -> cannot unexpectedly create a memory. Pending suggestions are NEVER sent to Chat Retriever.

Review whether Idempotency-Key is required for POST create and decision; document retry/error behavior for Frontend before freezing this interface.

## 6. Internal chat integration (not an extra public route)

The existing DRAFT POST /api/v1/conversations/:id/messages:stream remains the only chat streaming entrypoint. On eligible requests, the backend may retrieve personal memory internally, then build a bounded prompt. It must not add or modify existing SSE event names/order without contract review.

Possible future transparency API (not in MVP): GET /api/v1/conversations/:id/messages/:messageId/context returning safe memory IDs/categories used, no embeddings, secret prompts or deleted sources. Do not introduce it silently in implementation.

## 7. Error and UI states

| Situation | Proposed status / error | UI |
|---|---|---|
| No session | 401 UNAUTHENTICATED | Sign in |
| Cross-owner memory ID | 404 NOT_FOUND | Generic missing state |
| Invalid content, category, query | 400 VALIDATION_ERROR | Inline field feedback |
| Unsafe/missing CSRF Origin | 403 FORBIDDEN | Safe retry/config explanation |
| Stale optimistic revision | 409 CONFLICT | Refresh before saving |
| Expired or already finalized suggestion | 409 CONFLICT or idempotent previous result | Refresh proposal |
| Limits exceeded | 429 RATE_LIMITED | Retry guidance |
| Embedding unavailable | Memory indexStatus=failed/pending; Chat still available | Explicit indexing state |
| No memories | 200 { items: [], nextCursor: null } | Empty state |
| Memory disabled | 200 settings with enabled=false; retrieval disabled; manual item create is 403 | Settings explanation |
| Memory suppression key unavailable | 503 for item create/edit/delete | Keep item writes disabled until configured |
| Item stale revision or idempotency conflict | 409 CONFLICT | Refresh item or use a new idempotency key |

API handlers never return another user's content in either successful payloads or validation diagnostics. Build shared typed DTOs in packages/contracts only **after** review; frontend must not import backend implementation.

## 8. Compatibility review checklist

- [ ] Frontend: consent dialog, auto opt-in, memory list/edit/delete, suggestion accept/reject, empty/loading/conflict states.
- [ ] Backend: auth owner scoping, CSRF, exact DTO/error semantics and rate/body limits.
- [ ] Both: source visibility, suppressions, deletion and old-chat retention disclosure.
- [ ] Both: choose whether edits use expectedRevision body or HTTP If-Match (do not implement both without a documented policy).
- [ ] Both: determine POST idempotency header policy and exact duplicate-delete semantics.
- [ ] Both: test cookie/browser CSRF topology after 17T-23 and cloud integration.
- [ ] Both: preserve existing API draft conversation/auth routes and SSE event framing.

**Status remains DRAFT. Settings and item routes are implementation candidates only; this document does not freeze their DTOs, persistence policy or production activation. Suggestions, source metadata, embeddings, workers, suppression clearing and browser acceptance remain open.**
