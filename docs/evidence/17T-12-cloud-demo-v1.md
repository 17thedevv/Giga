# Giga Cloud Demo v1 — Readiness & Release Evidence (17T-12)

## Current closure checkpoint — 2026-11-30

This current checkpoint supersedes older readiness and repository-state statements in the historical snapshot below. It records the owner’s conditional budget/storage decision and CI only; no live DigitalOcean deployment or acceptance is claimed.

- PR #55 code checkpoint: <code>275894658225bc01a31454bc8a783d3307a00a34</code>; previous documentation checkpoint: <code>663ebccd070586da803ca78bdfc0709512c74fbe</code> on <code>build/17t-12-release-closure</code>. PR #55 was open and Draft at that checkpoint; verify the current PR SHA before deployment.
- The code checkpoint passed [Backend #121](https://github.com/17thedevv/Giga/actions/runs/46302485767), [Frontend #95](https://github.com/17thedevv/Giga/actions/runs/46302485845), [Git Workflow #285](https://github.com/17thedevv/Giga/actions/runs/46302485843), and [Docker smoke #27](https://github.com/17thedevv/Giga/actions/runs/46302485842). Current docs-only PR #55 head <code>663ebccd070586da803ca78bdfc0709512c74fbe</code> also passed [Backend #122](https://github.com/17thedevv/Giga/actions/runs/46307106025), [Frontend #96](https://github.com/17thedevv/Giga/actions/runs/46307106114), [Git Workflow #287](https://github.com/17thedevv/Giga/actions/runs/46307106047), and [Docker smoke #28](https://github.com/17thedevv/Giga/actions/runs/46307106031). The earlier Docker artifact is #15326741040, expiring 2026-12-13.
- Docker smoke covered 19 configuration checks, clean build/start, fresh and migration-016 upgrade through 019, DB-role boundaries, restart persistence, disposable restore, deterministic browser/SSE, operations readiness/outage checks, including post-start ACL revocation/restoration, and HTTPS/TLS, CSRF, secure-cookie and logout behavior. CI made no real Gemini call.
- PR #49 remains open and Draft at <code>35321bcd8291b7d234e7a406add7d6fe08135de2</code>; it is an ancestor of #55. Exact-head Backend #114, Docker #20, and Git Workflow #265 passed. Independent formal review is requested from <code>17thedevv</code>; no review is submitted. PR #55 review is requested from <code>Edtc235200732-create</code>; no review is submitted. Earlier technical findings were reported resolved in comments from the PR-author connection, not as independent approval. Human D16 remains pending.
- PR #53 remains a separate Draft at <code>d3711fb58775bd726650907c0573e69be465b111</code>, stacked on #49 and diverged from #55. The #55 candidate contains operations/readiness code and smoke coverage in its own history; #53's broader durable audit, operator action and live Agent cost-reconciliation scope remains open. Agent execution remains disabled.
- DigitalOcean read-only preflight showed $0.00 November usage/estimated balance, $5.00 Inference Cloud Trial credit expiring 2027-01-31 (not hosting credit), and no attached resource rows in the default project. This is not a full-account inventory. No paid resource was created.
- The listed Droplet price is $0.03571/hour (about $6 for 168 hours); Cloud Firewalls and Monitoring are listed free. The owner superseded the earlier USD 40 proposal with a USD 20 inclusive seven-day maximum, no domain purchase, up to USD 5 Gemini, and a Windows encrypted-backup destination. Dates, deletion-after-verified-restore, SSH /32, IP TLS, and Gemini request/token limits are owner-approved; independent review, D16, Gemini provider controls, key recovery, and live checks remain pending. No Spaces or paid DigitalOcean backup was approved.
- The owner’s conditional self-managed-storage decision and its limits are recorded in [ADR-009](../decisions/ADR-009-academic-demo-storage-boundary.md). Independent-reviewer approval is pending. The self-managed <code>pgdata</code> volume does not satisfy INV-05 for production. D16 evidence template: [17T-92 D16 rehearsal](17T-92-d16-rehearsal.md).
- Public Droplet, DNS, TLS, real Gemini acceptance, public browser tests, host resource usage, restart acceptance, encrypted off-host backup and restore are all **NOT RUN**. Final operator approvals are consolidated in [the checklist](../cloud/runbooks/DO_FINAL_OPERATOR_CHECKLIST_V1.md).

**Current release classification: NOT READY — independent review, operator inputs, D16, and live-cloud gates remain.**

## Historical readiness snapshot — 2026-11-28

Date: 2026-11-28
Branch: `build/17t-12-cloud-demo-v1` (branched from `origin/main` `7cacaaa` with `origin/build/17t-92-local-iaas-compose` `35321bc` cleanly merged at `e78e05b`)
Verified Code & Runbook SHA: `bf24770b32929c31aeb94ac7fdbb015e8d0f7a36` (this document adds the closing readiness commit immediately following `bf24770`)
Tracking: [17T-12](https://linear.app/17thedev/issue/17T-12) · [PR #49](https://github.com/17thedevv/Giga/pull/49) (Draft IaaS Docker baseline) · [PR #53](https://github.com/17thedevv/Giga/pull/53) (Draft backend operations)

---

## 1. Current Release & Deployment Verdict

- **Release Verdict:** **READY FOR OPERATOR DEPLOYMENT** (code, runbooks, and release-candidate configuration are complete locally and verified on Windows/`pg-mem` and PR #49 CI; live deployment itself remains **BLOCKED** pending human approvals and cloud credentials below).
- **Live Cloud Deployment Status:** **NOT DEPLOYED / BLOCKED** — zero live DigitalOcean provisioning, DNS setup, TLS issuance, or live Gemini API verification could be performed in this session because no DigitalOcean credentials, authorized budget/Droplet, domain, TLS certificates, SSH key, or `GEMINI_API_KEY` were provided.
- **Existing Render Demo Status (Verified `2026-11-28`):** **UNUSABLE / DOWN**
  - `https://giga-api-demo-17t12.onrender.com/health`: timed out after 65s (`socket hang up`).
  - `https://giga-web-demo-17t12.onrender.com/api/v1/health`: timed out after 60,087ms.
  - `https://giga-web-demo-17t12.onrender.com/login`: returned HTTP `200` static HTML only (historical commit `f06d4646`); per [historical Render evidence](17T-12-demo-deployment.md), the Free Render PostgreSQL database expired `2026-11-18`.

---

## 2. Repository & Governance State (`2026-11-28`)

| Target | Revision / State | Checks | Reviews / Gate |
| --- | --- | --- | --- |
| `origin/main` | `7cacaaa` (through PR #52) | Green on merge | Lacks Compose, Nginx TLS edge, and migration `017` |
| PR #49 (`build/17t-92-local-iaas-compose` -> `main`) | Draft, `35321bc` (code `01c21d2`), `mergeable: true` | 4/4 PASS (`git-conventions`, `Build, Typecheck and Test Backend`, `compose-smoke`) | `reviews: 0` (comments only from PR author `Edtc235200732-create`); human peer review & D16 rehearsal `PENDING` |
| PR #53 (`feat/17t-87-backend-operations` -> `build/17t-92-local-iaas-compose`) | Draft, `d3711fb` | 3/3 PASS | `reviews: 0`; non-blocking observability enhancements |
| PR #54 (`feat/17t-54-agent-change-review` -> `main`) | Draft, `19962ac` | Open Draft | Out of Cloud Demo v1 scope |

---

## 3. Release Candidate Integration & Closure Fixes (`5ac6eba`, `661a737`, `bf24770`)

1. **Gemini Key Pool & Output Budget Pass-Through (`compose.yaml`, `infra/docker/start.mjs`, `.env.example`)**
   - Forwarded `GEMINI_API_KEYS` and `CHAT_MAX_OUTPUT_TOKENS` into the Compose `api` service environment alongside `GEMINI_API_KEY` and `CHAT_MODEL_ID`.
   - Updated `configureEnvironment` in `infra/docker/start.mjs` to strip empty string placeholders for optional Chat settings before API startup validation.
2. **Public Interface Bind Option (`infra/docker/configure.mjs`)**
   - Added `--bind-public` setting `GIGA_BIND_IP=0.0.0.0` (permitted only for HTTPS deployments; rejected alongside `--local`; `--from` preserves existing `GIGA_BIND_IP` unless `--bind-public` is explicitly passed).
3. **Frontend & SPA Serving Fixes (`apps/api/src/app/web-ui.ts`, `apps/web/src/features/auth/SessionExpiredModal.tsx`)**
   - Added `/favicon.ico`, `/favicon.svg`, and `/agent/workspaces/:workspaceId` serving in `createWebUi`.
   - Replaced hardcoded demo email `'trangthu@demo.giga.dev'` in `SessionExpiredModal.tsx` with authenticated `user?.email` / Email input.
4. **Live HTTPS Acceptance Smoke Runner (`infra/docker/tests/cloud-demo-smoke.mjs`)**
   - Added zero-dependency Node 22 live-HTTPS acceptance runner gated on `GIGA_LIVE_CLOUD_SMOKE=1 --origin=https://...` verifying HTTP->HTTPS redirect, untrusted `Host` rejection, `/health`, HSTS/CSP/`no-store` headers, CSRF `403`, dual-account isolation (`404`), logout invalidation (`401`), disabled Agent Cloud (`cloudRuntime.available === false`), and optional `--live-chat` incremental SSE + Stop (with bounded status polling before Retry) + Retry + Regenerate + reload persistence.
5. **Cloud Demo v1 Operational Documentation & Closure Fixes**
   - [DigitalOcean Droplet Deployment Runbook](../cloud/runbooks/DO_DROPLET_DEPLOY_V1.md) — Pre-Deploy Approval Checklist, UFW firewall, Certbot standalone + UID-101 `cp -L` dereferencing and renewal hooks, `.env` with `--bind-public`, `pgdata` volume reference, and corrected `backup.sh` / `restore-disposable.sh` `--env-file .env` invocations + `roles-check.sql` verification.
   - [Cloud Demo v1 Architecture](../cloud/GIGA_CLOUD_DEMO_V1_ARCHITECTURE.md)
   - [Cloud Demo v1 Live Demo Script](../cloud/GIGA_CLOUD_DEMO_V1_SCRIPT.md)

---

## 4. Local vs CI vs Live-Cloud Evidence (Strictly Separated)

### A. Local Windows Verification on `bf24770b32929c31aeb94ac7fdbb015e8d0f7a36` (No Docker / No Real PostgreSQL)

| Suite / Command | Result | Scope & Notes |
| --- | --- | --- |
| Infrastructure & Git checks (`node --check` on `start.mjs`, `migrate.mjs`, `configure.mjs`, `config.test.mjs`, `cloud-demo-smoke.mjs`; `node --test infra/docker/tests/config.test.mjs`; `validate-git-workflow.test.mjs`; `validate-skills.mjs`; `git diff --check`) | **PASS** — `9/9` infra unit tests + `6/6` workflow tests + `PASSED` skills + clean diff & syntax | Re-run sequentially on `bf24770` baseline edits |
| Frontend (`apps/web`: `npm run typecheck && npm run build && npm run test:production-security && npm test`) | **PASS** — `tsc --noEmit`, Vite `79` modules (`949ms`), bundle check (`1` JS asset), Vitest `23 passed (23)` files / `421 passed (421)` tests | Zero failures |
| Backend Demo-Critical & Security Suite (`apps/api`: `npm run typecheck && npm run build` + `29` test files via `tsx --test`) | **PASS (with `24` skipped)** — `323` tests, `299 passed`, `0 failed`, `24 skipped` | Covers config, server, web-ui, health, not-found, CSRF, auth lifecycle/negative, db migrations/safety, chat, conversations, credentials, LLM/key-pool, agent contract/boundaries/api. Skipped tests require live PostgreSQL triggers/constraints/unique indexes |
| Backend Full Suite Investigation (`apps/api`: `npm test` executed on `5ac6eba`; `apps/api/src` unchanged in `bf24770`) | `typecheck` & `build` **PASS**; `616` tests: `567 passed`, `31 skipped`, `18 failed` | Verified in `tests/test-db-helper.ts` + `016_agent_attempt_lifecycle_fence.sql`: all `18` failures are exclusively in `tests/agent/agent-sandbox-sessions.test.ts` calling PostgreSQL PL/pgSQL `SECURITY DEFINER` functions (`settle_agent_sandbox_allocation` / `claim_agent_sandbox_cleanup`) whose `DO $lifecycle_functions$` blocks are stripped under `pg-mem` |

### B. GitHub Actions CI Status

- **PR #49 Baseline (`35321bc` / code `01c21d2`):** `4/4` PASS (`git-conventions`, `Build, Typecheck and Test Backend` with real PostgreSQL 16, `compose-smoke` with clean Docker build, HTTP/HTTPS nginx smoke, role separation, Chrome browser smoke, backup/restore).
- **Workflow Trigger Reality on `build/17t-12-cloud-demo-v1`:** `.github/workflows/` (`docker-smoke.yml`, `api-ci.yml`, `web-ci.yml`, `validate-git-workflow.yml`, `validate-agent-skills.yml`) trigger on `pull_request` and `push` to `main` (plus `workflow_dispatch` on `docker-smoke.yml`), not automatically on pushing a `build/*` branch without a PR. Therefore, remote real-PostgreSQL and Linux Docker CI for the release-candidate delta (`5ac6eba..HEAD`) awaits opening a Draft PR (`build/17t-12-cloud-demo-v1` -> `main`) or manual workflow dispatch after PR #49 review/merge.

### C. Live Cloud Evidence (DigitalOcean)

- **NONE / NOT RUN** — no live URL, HTTPS certificate, real Gemini streaming latency, or remote backup/restore output exists yet.

---

## 5. Remaining Review Gates, Blockers & Required Human Approvals

1. **Human Peer Review & D16 Gate on PR #49:** Obtain independent human peer approval on [PR #49](https://github.com/17thedevv/Giga/pull/49) and complete [D16 rehearsal](../cloud/runbooks/IAAS_LOCAL_DOCKER_V0.1.md#d16-independent-startup-and-restore) (startup + disposable backup/restore) before merging PR #49.
2. **Remote CI Verification on Release Candidate:** Open Draft PR (or re-target after PR #49 merges) from `build/17t-12-cloud-demo-v1` to `main` so GitHub Actions executes `Build, Typecheck and Test Backend`, `Frontend CI`, `compose-smoke`, and `Validate Git Workflow` against the final commits without merging until approved.
3. **Human Cloud Account, Budget & Credential Approvals:**
   - Account owner authorizes DigitalOcean Droplet budget/creation (Ubuntu 24.04, 2 vCPU / 4 GiB RAM recommended), operator SSH keys, and off-host `.dump` backup storage.
   - Domain owner sets direct DNS `A` record pointing `<domain>` to Droplet IPv4.
   - Provider owner supplies server-only `GEMINI_API_KEY` (or `GEMINI_API_KEYS` pool) and `CHAT_MODEL_ID=gemini-3.1-flash-lite` with spend cap.
4. **Execute Live Deployment & Capture Evidence:** Follow [DO_DROPLET_DEPLOY_V1.md](../cloud/runbooks/DO_DROPLET_DEPLOY_V1.md), run `cloud-demo-smoke.mjs --live-chat` + `backup.sh` + `restore-disposable.sh`, and record sanitized live output before declaring Demo v1 live.
