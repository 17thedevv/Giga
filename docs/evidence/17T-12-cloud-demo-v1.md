# Giga Cloud Demo v1 — Readiness & Release Evidence (17T-12)

Date: 2026-11-28
Branch: `build/17t-12-cloud-demo-v1` (branched from `origin/main` `7cacaaa` with `origin/build/17t-92-local-iaas-compose` `35321bc` cleanly merged at `e78e05b`)
Tracking: [17T-12](https://linear.app/17thedev/issue/17T-12) · [PR #49](https://github.com/17thedevv/Giga/pull/49) (Draft IaaS Docker baseline) · [PR #53](https://github.com/17thedevv/Giga/pull/53) (Draft backend operations)

---

## 1. Current Release & Deployment Verdict

- **Live Cloud Deployment Status:** **BLOCKED / NOT DEPLOYED LIVE** — no authorized DigitalOcean credentials, active budget/Droplet, public DNS domain, TLS certificate authority access, SSH key, or `GEMINI_API_KEY` existed in this execution environment.
- **Release-Candidate Code & Runbook Readiness:** **READY FOR OPERATOR DEPLOYMENT ONCE PR #49 / D16 GATES & CREDENTIALS ARE SATISFIED.**
- **Existing Render Demo Status (Verified `2026-11-28`):** **UNUSABLE / DOWN**
  - `https://giga-api-demo-17t12.onrender.com/health`: timed out after 65s (`socket hang up`).
  - `https://giga-web-demo-17t12.onrender.com/api/v1/health`: timed out after 60,087ms.
  - `https://giga-web-demo-17t12.onrender.com/login`: returned HTTP `200` static HTML only (from historical commit `f06d4646`); per [historical Render evidence](17T-12-demo-deployment.md), the Free Render PostgreSQL database expired `2026-11-18`.

---

## 2. Repository & Governance State (`2026-11-28`)

| Target | Revision / State | Checks | Reviews / Gate |
| --- | --- | --- | --- |
| `origin/main` | `7cacaaa` (through PR #52) | CI green on merge | Lacks Compose/Nginx/017 stack |
| PR #49 (`build/17t-92-local-iaas-compose` -> `main`) | Draft, `35321bc` (code `01c21d2`), `mergeable: true` | 4/4 PASS (`git-conventions`, `Build, Typecheck and Test Backend`, `compose-smoke`) | `reviews: []`; D16 peer rehearsal `PENDING` |
| PR #53 (`feat/17t-87-backend-operations` -> `build/17t-92-local-iaas-compose`) | Draft, `d3711fb` | 3/3 PASS | `reviews: []`; non-blocking observability enhancements |
| PR #54 (`feat/17t-54-agent-change-review` -> `main`) | Draft, `19962ac` | Open Draft | Out of Cloud Demo v1 scope |

---

## 3. Release Candidate Integration Fixes (`build/17t-12-cloud-demo-v1`)

1. **Gemini Key Pool & Output Budget Pass-Through (`compose.yaml`, `infra/docker/start.mjs`, `.env.example`)**
   - Forwarded `GEMINI_API_KEYS` and `CHAT_MAX_OUTPUT_TOKENS` into the Compose `api` service environment alongside `GEMINI_API_KEY` and `CHAT_MODEL_ID`.
   - Updated `configureEnvironment` in `infra/docker/start.mjs` to delete empty string placeholders for optional Chat settings cleanly before API boot validation runs.
2. **Public Interface Bind Option (`infra/docker/configure.mjs`)**
   - Added explicit `--bind-public` flag setting `GIGA_BIND_IP=0.0.0.0` (permitted only for HTTPS deployments; rejected alongside `--local`; `--from` preserves existing `GIGA_BIND_IP` unless `--bind-public` is explicitly passed).
3. **Frontend & SPA Serving Edge Cases (`apps/api/src/app/web-ui.ts`, `apps/web/src/features/auth/SessionExpiredModal.tsx`)**
   - Added static routes for `/favicon.ico`, `/favicon.svg`, and SPA deep link `/agent/workspaces/:workspaceId` in `createWebUi`.
   - Removed hardcoded demo email `'trangthu@demo.giga.dev'` from `SessionExpiredModal.tsx` in favor of authenticated `user?.email` / editable Email input.
4. **Live HTTPS Acceptance Smoke Runner (`infra/docker/tests/cloud-demo-smoke.mjs`)**
   - Zero-dependency Node 22 live-HTTPS acceptance runner gated on `GIGA_LIVE_CLOUD_SMOKE=1 --origin=https://...` verifying HTTP->HTTPS redirect, untrusted `Host` rejection, `/health`, HSTS/CSP/`no-store` headers, CSRF `403`, dual-account isolation (`404`), logout invalidation (`401`), disabled Agent Cloud (`cloudRuntime.available === false`), and optional `--live-chat` incremental SSE + Stop + Retry + Regenerate + reload persistence.
5. **Cloud Demo v1 Operational Package**
   - [DigitalOcean Droplet Deployment Runbook](../cloud/runbooks/DO_DROPLET_DEPLOY_V1.md) (includes Certbot standalone + `cp -L` dereferencing hooks for UID-101 Nginx bind mounts).
   - [Cloud Demo v1 Architecture](../cloud/GIGA_CLOUD_DEMO_V1_ARCHITECTURE.md)
   - [Cloud Demo v1 Live Demo Script](../cloud/GIGA_CLOUD_DEMO_V1_SCRIPT.md)

---

## 4. Verification Results on Current Branch (Windows Host, No Local Docker/PostgreSQL)

Commands executed on `build/17t-12-cloud-demo-v1` after all code edits:

| Suite / Command | Scope | Result | Notes |
| --- | --- | --- | --- |
| `apps/web`: `npm run typecheck && npm run build && npm run test:production-security && npm test` (standalone) | Full Web TS + Vite bundle + security check + Vitest | **PASS** — `tsc`, Vite (79 modules, 938ms), bundle check (1 JS asset), `23 passed (23)` files, `421 passed (421)` tests | Note: an earlier Vitest run executed concurrently under heavy API CPU load hit one pre-existing timing race in `tests/chat-stream.test.tsx`; standalone clean run passed 421/421 |
| `apps/api`: focused demo-critical suite (`29` test files covering config, server, web-ui, health, not-found, csrf, auth, db-migrations/safety, chat, conversations, credentials, llm/key-pool, agent contract/boundaries/api) | Auth, CSRF, Chat SSE/Stop/Retry/Regenerate, Gemini key-pool, Web UI, migrations | **PASS (with 24 skipped)** — `323` tests, `299 passed`, `0 failed`, `24 skipped` | 24 tests skipped because host lacks real PostgreSQL engine (`pg-mem` cannot run triggers/concurrent transactions) |
| `apps/api`: full `npm run typecheck && npm run build && npm test` | All `apps/api` tests (`pg-mem`) | `typecheck` & `build` **PASS**; `616` tests: `567 passed`, `31 skipped`, `18 failed` | All `18` failures are exclusively in `tests/agent/agent-sandbox-sessions.test.ts` (requires real Postgres PL/pgSQL `settle_agent_sandbox_allocation` / `claim_agent_sandbox_cleanup`) |
| `infra/docker` + git workflow checks | `node --check` on modified `.mjs`, `node --test infra/docker/tests/config.test.mjs`, `node --test .agents/scripts/validate-git-workflow.test.mjs`, `git diff --check` | **PASS** — `9/9` infra unit tests + `6/6` git workflow validator tests + clean syntax & whitespace checks | Real Docker build/compose/Postgres checks rely on Linux CI (`PR #49`) and must be re-run after PR #49 / branch CI runs |

---

## 5. Checks NOT Run Here & Required Human Actions

The following items **could not be executed** in this Windows workspace and MUST NOT be claimed until run by an authorized operator:

1. **Docker Compose Linux runtime checks on `build/17t-12-cloud-demo-v1` updates**: push branch for GitHub Actions `compose-smoke` / Backend real PostgreSQL CI, or run `node infra/docker/tests/smoke.mjs` + `https-smoke.mjs` on an Ubuntu host with Docker.
2. **PR #49 Independent Review & D16 Cross-Training Rehearsal**: obtain human peer review on PR #49 and complete D16 startup + backup/restore rehearsal per [IAAS_LOCAL_DOCKER_V0.1.md](../cloud/runbooks/IAAS_LOCAL_DOCKER_V0.1.md).
3. **DigitalOcean Provisioning, DNS, TLS & Live Gemini Verification**:
   - Provision approved Ubuntu 24.04 Droplet and set DNS `A` record.
   - Follow [DO_DROPLET_DEPLOY_V1.md](../cloud/runbooks/DO_DROPLET_DEPLOY_V1.md) (firewall, Certbot dereferenced TLS, `.env` with `--bind-public` + `CHAT_ENABLED=true` + `GEMINI_API_KEY(S)` + `CHAT_MODEL_ID=gemini-3.1-flash-lite`).
   - Run `GIGA_LIVE_CLOUD_SMOKE=1 node infra/docker/tests/cloud-demo-smoke.mjs --origin=https://<domain> --live-chat --cleanup --output=/tmp/giga-cloud-smoke.json` and store sanitized summary metrics in the final evidence update.
   - Execute `infra/docker/backup.sh` and `infra/docker/restore-disposable.sh` on the live VM and record pass evidence.
