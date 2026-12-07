# Giga final release report

## Current result — 2026-12-07

**DEPLOYED — limited public academic demo**, source `da900072fa84ecf977ecbaa6acaa9fe805551203`, public opened05:00:04UTC/12:00:04ICT at https://gigachat.44b7bb0c.sslip.io/ . See [actual deployment evidence](GIGA_LIVE_DEPLOYMENT_EVIDENCE.md) and the [single approved rollout receipt](../evidence/GIGA_V1_DIGITALOCEAN_ROLLOUT.md) for exact image, migration020–024, backup/restore, rollback rehearsal, final CI and deployed browser checks. PR#80 P1 first-send route-remount fix is included, with full-App and real Compose browser regression. No constituent/deferred-feature merge.

Platform-funded Gemini remains unavailable without historical billing reconciliation or a seeded budget. No live platform/BYOK provider call, full GigaChat/live-AI acceptance, or isolated Agent execution is claimed. BYOK configuration remains available independently. Production Demo fixtures, Memory and Plugins are excluded. API contract remains DRAFT. The owner explicitly accepted AI-assisted review/automation/owner acceptance under the recorded emergency exception; no independent human approval is claimed.

This deployment is synthetic-only and bounded by ADR-011's2026-12-07T05:00Z–2026-12-14T05:00Z window, sameUSD20 inclusive total without resetting prior spending. It does not satisfy INV-05 customer-production storage requirements. Academic Word/PDF/PowerPoint/guide/demo/Q&A preparation uses this actual deployed revision and its disclosed limitations; student identity details are kept out of public source.

## Historical release-candidate report — 2026-11-30

The original report below remains historical evidence of its own unshipped candidate.

**Report date:** 2026-11-30

**Release branch:** `build/17t-12-release-closure`

**CI-tested release revision:** `275894658225bc01a31454bc8a783d3307a00a34` (PR #55, open Draft)

**Runtime source tested locally:** `ddc752c95b5d09b67d3131545e3f02fca042f40f`

**Release classification:** **NOT READY — BLOCKERS REMAIN**

The account and paired-browser preflight used the runtime source above. PR #55
publishes the release candidate as a Draft. Backend, frontend, Git workflow and
Docker Compose Actions passed on the CI-tested release revision. The Docker
smoke covered migration upgrade through 019, roles, restart persistence,
disposable backup/restore, browser fixtures, operations checks and HTTPS. See
the [exact-head CI evidence](GIGA_TEST_EVIDENCE.md) and [deployment evidence](GIGA_LIVE_DEPLOYMENT_EVIDENCE.md).

## 1. Project overview

Giga is a web application with two distinct experiences. GigaChat provides authenticated, persistent, multi-turn conversations with streamed model responses. GigaAgent is intended to provide workspace-first tool execution, but its isolated execution runtime is not available in this candidate and remains gated. The application uses React/Vite, Node.js with TypeScript and Hono, PostgreSQL, and Server-Sent Events (SSE).

The sprint started from `590611b28ec055e0162caf87c479b6b41c1cc960`. At initial report preparation, GitHub `main` was `7cacaaaa61cb7ee2542ad2d12b6a275a0f8d811c`; the candidate contains that history and the PR #49 infrastructure source. The branch was local at that initial checkpoint. Read the associated Draft release PR for current publication and CI status. No cloud deployment was made. See the [completion plan](GIGA_FINAL_COMPLETION_PLAN.md) and [test evidence](GIGA_TEST_EVIDENCE.md).

## 2. Requirements and implementation status

| Requirement | Candidate state |
| --- | --- |
| Account registration, login, session restoration and logout | Implemented and locally exercised; public HTTPS and session invalidation acceptance remains open |
| Persistent conversations and multi-turn streaming | Implemented and exercised with local PostgreSQL and a deterministic fixture provider |
| Stop, Retry, Regenerate, model and supported reasoning controls | Implemented and locally exercised |
| Search, rename and delete conversations | Implemented and locally exercised |
| Safe Markdown, Skills and personalization | Implemented and locally exercised |
| BYOK credential management | Implemented with encrypted server-side storage; exact-candidate live provider acceptance remains open |
| Docker deployment configuration, upgrade, persistence and recovery | Exact-revision GitHub Actions passed isolated Compose, fresh/016-upgrade migrations, role checks, restart persistence, backup/restore and HTTPS; no public deployment was made |
| Real Agent execution in an isolated runtime | Not available; feature remains disabled/gated |
| Public cloud deployment and real-provider browser acceptance | Not run |

## 3. System architecture

The production-shaped repository design is same-origin: a browser talks to Nginx, Nginx forwards requests to the Hono API, and the API uses PostgreSQL for durable state and a server-side provider adapter for model calls. The API emits SSE for streamed output. The Docker Compose topology also defines a one-shot migration service and private database network. This is an architecture description; it does not assert that the current candidate is deployed.

```mermaid
flowchart LR
  B[Browser: React and Vite] -->|HTTPS, same origin, JSON and SSE| N[Nginx ingress]
  N -->|HTTP on private app network| A[Hono API]
  A -->|authenticated queries and migrations| D[(PostgreSQL)]
  A -->|server-side HTTPS provider request| L[LLM provider]
  M[One-shot migration service] -->|migration role| D
  O[Operator backup and restore scripts] -->|authorized backup or disposable restore| D
  A -. "real sandbox absent; execution disabled" .-> X[Agent runtime unavailable]
```

The deployed-cloud evidence set is empty for this candidate. See the [cloud runbooks](../cloud/runbooks/README.md) for prepared procedures.

## 4. Logical database model

The database evolves through forward migrations `001`–`019`. The diagram below shows the principal Chat relationships; it intentionally omits operational indexes, constraints and migration metadata. PostgreSQL ownership constraints and API authorization jointly restrict user data access.

```mermaid
erDiagram
  USERS ||--o{ SESSIONS : owns
  USERS ||--o{ CONVERSATIONS : owns
  CONVERSATIONS ||--o{ MESSAGES : contains
  USERS ||--o{ CHAT_GENERATIONS : owns
  CONVERSATIONS ||--o{ CHAT_GENERATIONS : records
  USERS ||--|| USER_PREFERENCES : configures
  USERS ||--o{ SKILL_INSTALLATIONS : installs
  SKILL_DEFINITIONS ||--o{ SKILL_INSTALLATIONS : available_as
  SKILL_DEFINITIONS ||--o{ SKILL_VERSIONS : versions
  USERS ||--o{ USER_PROVIDER_CREDENTIALS : stores_encrypted
  USERS ||--|| CHAT_CREDENTIAL_PREFERENCES : selects
  USERS ||--o{ AGENT_WORKSPACES : owns
  AGENT_WORKSPACES ||--o{ AGENT_RUNS : contains
  AGENT_RUNS ||--o{ AGENT_RUN_EVENTS : records
  AGENT_RUNS ||--o{ AGENT_MESSAGES : records
  AGENT_RUNS ||--o{ AGENT_RUN_STEPS : tracks
  AGENT_RUNS ||--o{ AGENT_SANDBOX_SESSIONS : reserves
```

Core Chat tables include `users`, `sessions`, `conversations`, `messages`, `chat_generations`, `chat_operation_keys`, `chat_turn_selections`, `user_preferences`, `skill_definitions`, `skill_versions`, `skill_installations`, `user_provider_credentials`, and `chat_credential_preferences`. Agent tables for workspaces, runs, events, messages, steps, sandbox-session lifecycle, execution reservations and usage events are present in the schema. Their presence does not mean Agent execution is available.

Migration 019 conditionally adds non-negative input/output usage counter columns to `chat_generations` when they are absent, supporting upgrades from databases where migration 018's columns already exist. It does not modify the historical 018 migration.

## 5. Chat request sequence

```mermaid
sequenceDiagram
  actor U as User
  participant W as Web client
  participant A as Hono API
  participant D as PostgreSQL
  participant P as Provider adapter
  U->>W: Submit prompt and selected options
  W->>A: Authenticated request with session cookie and CSRF context
  A->>A: Validate session, origin, input, limits and ownership
  A->>D: Persist user turn and generation state
  A->>P: Send bounded request with server-selected credential
  P-->>A: Provider deltas and terminal result
  A-->>W: Ordered SSE deltas and terminal event
  A->>D: Persist assistant result and available usage metadata
  W-->>U: Render streamed response and recovery controls
```

Local browser acceptance used a deterministic fixture provider, not Gemini. The sequence describes the intended request path and locally verified behavior; it is not live provider evidence.

## 6. Authentication sequence

```mermaid
sequenceDiagram
  actor U as User
  participant W as Web client
  participant A as Hono API
  participant D as PostgreSQL
  U->>W: Submit registration or login form
  W->>A: Credentials over same-origin request with Origin/CSRF context
  A->>A: Validate fields and verify password hash
  A->>D: Store session token hash and expiry
  A-->>W: Set HttpOnly session cookie and return account metadata
  W->>A: Protected request with cookie
  A->>D: Look up token hash, expiry and owning user
  A-->>W: Authorized response or session-expired error
  U->>W: Logout
  W->>A: Authenticated logout request
  A->>D: Revoke session
  A-->>W: Clear cookie
```

The sequence is supported by local application tests. Cookie, CSRF and expiry behavior still require verification on the public HTTPS topology before GigaChat demo acceptance.

## 7. Cloud service responsibilities

| Component | Responsibility | Candidate evidence |
| --- | --- | --- |
| Browser | Account and Chat interface, SSE rendering, user-selected controls | Local component and native browser fixture tests |
| Nginx | Ingress, TLS profile, routing and static UI delivery | Compose configuration; historical PR #49 HTTP/HTTPS CI on prior source SHA |
| Hono API | Authentication, authorization, validation, Chat lifecycle, provider adapter, SSE | Typecheck/build and PostgreSQL test suite pass locally |
| PostgreSQL | Durable accounts, sessions, conversations, messages, preferences, credentials and generation state | Disposable PostgreSQL 18.4 test database locally; no current cloud DB |
| Migration service | Applies forward schema migrations with a separate database role | Code/configuration present; exact-candidate container upgrade not run |
| Model provider | External inference service called only by backend | No real provider call during this sprint |
| Backup/restore operator | Creates protected backup and validates restore in a disposable target | Scripts and runbook exist; current candidate drill not run |
| Agent sandbox | Would isolate untrusted code execution | Not provisioned or enabled; no real execution path is claimed |

## 8. Security measures and release boundaries

Implemented controls include server-side authentication and ownership checks, hashed session tokens, HttpOnly cookie handling, origin/CSRF validation, encrypted BYOK storage, metadata-only credential responses, safe text-based Markdown rendering, input validation, bounded chat request settings, provider timeouts, and isolated database roles in the Compose design. The Cloud Demo build hides unfinished Agent navigation and fail-closes real execution.

Local tests cover security-sensitive behavior, but no security review or independent reviewer has approved this release candidate. Public cookie/CORS/CSRF behavior, account A/B checks on deployment, operational secrets, Docker role grants, and recovery need exact-candidate evidence. Application-level request and token limits do not create a hard external billing ceiling; provider pricing and quota enforcement remain outside the application's control.

The API contract remains DRAFT. Existing API v0.1 and Agent v0.2 documents are not treated as frozen contracts. ADR-003 remains proposed; untrusted model commands must not run on the API host.

## 9. Test results and deployment evidence

The local API, web, infrastructure-unit and native browser evidence is itemized in [GIGA_TEST_EVIDENCE.md](GIGA_TEST_EVIDENCE.md). Summary: API **668/668** tests passed on disposable PostgreSQL; web **424/424** tests passed; typechecks, builds, bundle scan and local infrastructure unit tests passed. On 2026-11-30, both native browser profiles passed together on the runtime source against a fresh disposable PostgreSQL 18 database. The browser used local HTTP and a deterministic fixture provider; no Gemini request was made.

There is **no public deployment evidence** for this candidate: no deployment URL, live provider response, cloud persistence/restart, public browser session, or live backup/restore. PR #55 source checkpoint `275894658225bc01a31454bc8a783d3307a00a34` passed exact-head Backend, Frontend, Git Workflow and Docker Compose workflows; the run links and scope are in [test evidence](GIGA_TEST_EVIDENCE.md). This remains CI evidence, not live-cloud acceptance.

## 10. Cost assumptions, limitations and future work

No cloud resource was provisioned and no real model provider was contacted for these checks, so this sprint has no measured public-cloud or model cost. Compose resource caps and configurable Chat limits are sizing and application controls, not a measured VM recommendation or guaranteed provider billing cap. Actual deployment cost depends on provider, region, instance size, storage, bandwidth, model, traffic and retention.

Read-only DigitalOcean billing on 2026-11-30 showed $0.00 November usage and a $0.00 estimated balance. The listed $5.00 Inference Cloud Trial credit expires 2027-01-31 and is not counted as Droplet budget. The default project showed no resources and the Droplets page showed no existing Droplet inventory. Public pricing listed the Basic 2 vCPU / 4 GiB Droplet at $24/month ($0.03571/hour), with 80 GiB SSD and 4,000 GiB transfer; this is a public estimate, not an account quote. The owner initially conditionally approved USD 40, then superseded it with a USD 20 inclusive maximum for the seven-day academic demo. See [deployment evidence](GIGA_LIVE_DEPLOYMENT_EVIDENCE.md) and the [DigitalOcean pricing page](https://www.digitalocean.com/pricing/droplets). No Droplet or paid service was created, so actual hosting cost remains $0 for this sprint; one non-billable public SSH key was registered.

Before release, recheck CI on the exact reviewed candidate, complete the independent D16 drill and peer review, obtain independent approval of the academic-demo storage decision, and verify Gemini and backup controls. Then deploy only within the owner-approved USD 20 inclusive window and perform bounded real-provider GigaChat acceptance. Longer term work includes reviewed/frozen API contracts, stronger usage visibility, production monitoring, and a separately approved isolated Agent runtime with resource/cost enforcement and artifact authorization.

Full blockers are kept in [GIGA_KNOWN_LIMITATIONS.md](GIGA_KNOWN_LIMITATIONS.md); the separate Chat and Full Giga gates are in [GIGA_ACCEPTANCE_CHECKLIST.md](GIGA_ACCEPTANCE_CHECKLIST.md).
