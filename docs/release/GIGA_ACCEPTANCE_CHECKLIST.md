# Giga release acceptance checklist

**As of:** 2026-11-30

**Candidate:** `ddc752c95b5d09b67d3131545e3f02fca042f40f`

**Overall:** **NOT READY — BLOCKERS REMAIN**

Status vocabulary: **PASS (local)** means a local check passed and does not imply deployment acceptance. **NOT RUN** means no evidence was collected. **PENDING** means a required human or external gate remains open.

## GigaChat Demo Acceptance

All P0 rows below are required before claiming GigaChat demo acceptance.

| Gate | Priority | Status | Evidence / remaining action |
| --- | --- | --- | --- |
| Account registration/login, protected routes, session cookie and logout | P0 | PASS (local), NOT RUN (public) | Native browser and API tests used disposable local accounts. Verify session invalidation, cookie, CSRF and expiry on approved HTTPS deployment. |
| DigitalOcean budget and external deployment inputs | P0 | BLOCKED | Read-only account check showed $0.00 current usage, no Droplet inventory, and $5.00 Inference Cloud Trial credit only. Droplet budget, domain/DNS, SSH key, Gemini key/spend limit, and reviewed storage decision are missing. |
| Account A/B isolation and secret redaction | P0 | PASS (local test coverage), NOT RUN (public) | Exact-candidate public negative authorization checks and filtered evidence required. |
| New conversation, multi-turn context, incremental stream and persisted history | P0 | PASS (local fixture) | Local PostgreSQL and deterministic provider only; repeat against real deployment and verify restart persistence. |
| Stop, Retry and Regenerate | P0 | PASS (local fixture) | No live-provider behavior or deployed state race evidence. |
| Provider error/quota handling and recovery | P0 | PASS (local fixture) | No real provider quota or billing test; retain bounded test procedure. |
| Model and supported reasoning controls | P0 | PASS (local fixture) | Record actual provider/model settings on deployed candidate. |
| Skills and personalization persistence/use | P0 | PASS (local fixture) | Exact-candidate deployed acceptance remains open. |
| BYOK create, preference, validation, masking and delete | P0 | PASS (local fixture) | Confirm real provider use and no key exposure on exact deployed candidate; no live key was used in this sprint. |
| Safe Markdown and browser/mobile recovery UX | P0 | PASS (local tests) | Local component/browser evidence only; public browser accessibility review remains open. |
| Exact-candidate build, test CI and independent code review | P0 | PENDING | Check the latest published release PR head for CI; independent peer review remains pending. |
| Docker HTTP/HTTPS, migration upgrade and restart persistence | P0 | NOT RUN for this candidate | Docker/Podman unavailable locally. Historical PR #49 CI is on `01c21d2…`, not candidate HEAD. |
| Backup and disposable restore on current candidate | P0 | NOT RUN | Run using exact candidate and a disposable target; preserve production data. |
| Authorized public HTTPS deployment and real-provider streamed response | P0 | NOT RUN | No approved deploy/test environment was used; do not report a URL or live response. |
| Native browser profiles together | P0 | PASS (local) | Both Chat-disabled and deterministic-provider profiles passed together on 2026-11-30 against disposable PostgreSQL. This does not satisfy public HTTPS or real-provider gates. |

**GigaChat decision:** **NOT ACCEPTED.** Local feature and fixture evidence demonstrates meaningful implementation, but P0 public provider, deployment, operational and independent review gates remain open.

## Full Giga v0.2 Demo Acceptance

Full Giga requires every GigaChat gate above plus independently verified real Agent execution. Agent UI fixtures or control-plane code do not satisfy this gate.

| Gate | Status | Evidence / remaining action |
| --- | --- | --- |
| Create a blank workspace without a repository | NOT RUN | Demo UI/fixture behavior does not prove real workspace execution. |
| Execute build/test inside an isolated sandbox | NOT AVAILABLE | Agent cloud execution is disabled. ADR-003 and security/runtime gates remain open. |
| Persist run/event history and recover after reconnect | NOT RUN as a real execution journey | Agent schema/control-plane exists; no runtime execution acceptance. |
| Produce and authorize a real artifact download | NOT RUN | No real sandbox artifact exists. |
| Verify CPU/time/memory/disk/process/network/cost limits and cancellation cleanup | NOT RUN | Must be proven against an approved isolated runtime, not a mock. |
| Verify cross-user/workspace isolation and threat model | NOT RUN as end-to-end runtime evidence | Requires independent security review and sandbox tests. |
| Obtain human go/no-go and independent Full Giga review | PENDING | No approval is claimed. |

**Full Giga decision:** **NOT ACCEPTED.** The Cloud Demo gate is intentionally fail-closed and keeps unfinished Agent routes unavailable.

## External work and operator evidence to add

For each external run, record test ID, scope, priority, environment, full FE/API
SHAs, timestamp with timezone, action, expected and actual result, status,
redacted evidence link, operator, reviewer and blockers. Never include live
credentials or private conversation content.

1. Publish the reviewed issue-based candidate branch/PR and run CI on its exact SHA.
2. Obtain independent peer review; do not treat author checks as peer approval.
3. Run Docker Compose config/build, clean startup and populated upgrade, HTTP and HTTPS browser cases, role checks, restart persistence, backup and disposable restore.
4. Complete the independent D16 startup/restore rehearsal recorded in the PR #49 runbook.
5. Deploy to an authorized, budget-approved test environment; verify public HTTPS auth/CSRF, account A/B, real provider streaming, persistence, errors and bounded usage.
6. Keep the Full Giga decision separate. Enable no real Agent execution until ADR-003, threat model, isolated execution, quota and artifact gates pass.
