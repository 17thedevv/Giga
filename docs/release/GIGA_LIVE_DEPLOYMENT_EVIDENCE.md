# Giga live deployment evidence

## Current verified deployment — 2026-12-07

**DEPLOYED, limited public academic demo.** Public opened2026-12-07T05:00:04Z at https://gigachat.44b7bb0c.sslip.io/ . Source `da900072fa84ecf977ecbaa6acaa9fe805551203` (squash PR#80), image `sha256:064e9e32d18af037ba4eb22d8a67266f64cd48dfab7e9e759329cc414da830d6`, matching OCI revision. Existing Droplet624799043, sgp1; API/Nginx/PostgreSQL healthy, migrations001–024. No025+, no new resources or live Agent execution. Self-managed storage is authorized only for synthetic-data academic use through2026-12-14T05:00Z.

Exact final-main CI: Backend47750808135 **715/715**, zero skips/failures; Frontend47750807974 **526/526 across38files**; Compose47750807972 PASS; final PR Git47750275820/47750534175 PASS. API/web npm installs reported0 known vulnerabilities. Actual public-origin auth/cookie/CSRF/account-isolation/logout, persistence through API restart, Settings/Skills/Personalization and Agent capability gates verified.11 actual desktop/mobile screenshots are linked in the [single rollout/approval receipt](../evidence/GIGA_V1_DIGITALOCEAN_ROLLOUT.md). True browser zoom remains unverified.

Pre-cutover encrypted off-host backup/disposable restore19 and target-restricted retained-copy old-image API rehearsal PASS. Post-deploy encrypted archive/restore24 PASS. Original database retained; no destructive DB restore or trigger bypass. The packet corrects an ineffective DB_NAME-only rollback instruction and records the tested compatibility-bootstrap hash.

Platform budget is **uninitialized**, provider-attempt rows0. Actual negative request produces SSE `DEMO_PROVIDER_BUDGET_UNAVAILABLE` and no model deltas/completion. Safe BYOK configuration retained; live platform/BYOK calls were not performed. This is not full GigaChat/live-AI or Full-Agent acceptance. Release review used the explicit owner-authorized emergency exception, not independent human approval. Host service cutoff and verified-retirement tasks use the approved expiry; keep encrypted archives through2027-01-31T16:59Z.

## Historical preflight record — 2026-11-30

The following original preflight describes its own earlier checkpoint, not the current deployed state.

**As of:** 2026-11-30 (Asia/Bangkok)
**Classification:** **NOT READY — BLOCKERS REMAIN**
**Branch:** `build/17t-12-release-closure`
**CI-tested release revision:** `275894658225bc01a31454bc8a783d3307a00a34`
**Runtime source tested:** `ddc752c95b5d09b67d3131545e3f02fca042f40f`
**PR checkpoint:** #55 open, Draft at previously verified documentation checkpoint `663ebccd070586da803ca78bdfc0709512c74fbe`; code checkpoint `275894658225bc01a31454bc8a783d3307a00a34`. Verify the exact current head and its checks before deployment.

This record distinguishes local tests and account preflight from a public
deployment. No Droplet was provisioned and no production or paid cloud writes
were made.

## DigitalOcean account preflight

Read-only review of the signed-in account dashboard and billing pages on
2026-11-30 found:

| Check | Observed result |
| --- | --- |
| November estimated balance | $0.00 |
| November total usage | $0.00 |
| Credits applied / prepayments | $0.00 / $0.00 |
| Available promotional credit | $5.00, labeled **Inference Cloud Trial**, expires 2027-01-31 |
| Inference & Agents prepaid wallet | $0.00 available; auto reload not enabled |
| Droplets / firewall inventory | Read-only `doctl` query: 0 Droplets and 0 existing Cloud Firewalls |
| Default project | `first-project` (`5025dffa-f2c4-4a7a-af87-5a99607f378c`), no Droplet resources |
| SSH key | Owner-authorized public key `giga-academic-demo-2026` registered; private key remains local |
| Public app / domain / firewall access | No public app or domain; owner approved direct-IP HTTPS. The SSH `/32` firewall rule is not yet applied. |

The trial credit is not treated as hosting budget. The billing estimate is not
a future spend cap. Account billing details and payment identifiers are
intentionally omitted. The CLI showed an active account, one default project,
no Droplets, no existing SSH keys, and no Cloud Firewalls before the authorized
public-key registration. This is not a complete inventory of every product.

## Public pricing reference

On 2026-11-30, DigitalOcean's public pricing page showed a Basic 2 vCPU / 4 GiB
Droplet at $24/month ($0.03571/hour), 80 GiB SSD and 4,000 GiB outbound
transfer. Singapore (SGP1) was listed as available. Weekly backups were listed
at 20% of Droplet price, daily backups at 30%, and snapshots at $0.06/GB-month.
The read-only CLI recheck found the requested `s-2vcpu-4gb` plan at $24/month or $0.03571/hour (2 vCPU, 4 GiB RAM, 80 GiB SSD), with `sgp1` available. The owner initially conditionally approved USD 40, then superseded it with a USD 20 inclusive maximum for seven days on 2026-11-30. The listed rate makes the Droplet about $6 for 168 hours; Gemini is capped by owner decision at USD 5, leaving the rest for taxes and any other applicable charges. No domain, Spaces, managed database, snapshots, Droplet backup service, or other paid DigitalOcean add-on is approved. Cloud Firewalls and Monitoring are listed at no additional charge. Check the order page before provisioning; this is not an account quote or provider-enforced spending cap.

## Owner approval status

On 2026-11-30 (Asia/Bangkok), the project owner approved a USD 20 inclusive maximum, the 2026-11-30 00:00 UTC–2026-12-07 00:00 UTC window, backup retention through 2026-12-14 00:00 UTC, and Droplet/database deletion at demo end only after verified encrypted backup and restore. The owner also approved the self-managed academic-only database boundary, synthetic data, Agent disabled, RPO 24 hours, RTO 60 minutes, daily and pre-demo backup, operator 17thedev, SSH restricted to the detected operator /32, trusted Let’s Encrypt IP TLS with renewal, Gemini USD 5/20-call/token ceilings, and encrypted SSH/SCP backup to the owner’s Windows workstation at `%USERPROFILE%\GigaBackups`. The initial USD 40 ceiling is superseded. The dedicated public SSH key is registered. Independent ADR/PR review, D16, Gemini project/credential/quota controls, encryption-key recovery setup, current /32 firewall rule, TLS and backup/restore verification remain pending. No Droplet or paid service was created.

Sources: [Droplet pricing](https://www.digitalocean.com/pricing/droplets), [regional availability](https://docs.digitalocean.com/platform/regional-availability/), [Spaces pricing](https://docs.digitalocean.com/products/spaces/details/pricing/), [backup pricing](https://docs.digitalocean.com/products/backups/details/pricing/), [snapshot pricing](https://docs.digitalocean.com/products/snapshots/details/), [Cloud Firewall details](https://docs.digitalocean.com/products/networking/firewalls/details/), and [Insights pricing](https://docs.digitalocean.com/products/insights/details/pricing/).

## Local verification on the runtime source

| Check | Result |
| --- | --- |
| Native browser profiles together | **PASS** on 2026-11-30: Chat-disabled and deterministic-provider profiles completed in one invocation with `--cloud-demo`; command exited 0 |
| Disposable database | Fresh PostgreSQL 18 cluster in a newly created workspace temp directory; migrations 001–019 applied; server stopped and temp directory removed |
| Chat provider | Deterministic local fixture only; no Gemini request or provider spend |
| Browser | Local Chrome, loopback HTTP; no public deployment or HTTPS endpoint |
| Docker / Podman / WSL availability on this workstation | Docker and Podman are absent; WSL is not installed. Local D16 has not run. |
| Exact-head GitHub Actions | **PASS** on code checkpoint `2758946` and documentation checkpoint `663ebcc`; all four required workflows succeeded on both |
| Docker Compose config/build/start, migration upgrade, container roles/restart, HTTPS proxy, backup/restore | **PASS** in isolated GitHub Actions Docker run #27; see details below |
| PR #55 | Open, Draft; independent review requested from `Edtc235200732-create`; formal review remains pending |
| PR #49 / D16 independent gates | **PENDING** |
| PR #53 operations changes | Separate, diverged Draft stacked on PR #49; its latest commit is not an ancestor of #55, while #55 contains newer operations/readiness code and smoke coverage. Broader 17T-87 acceptance remains open. |
| PR #54 | Agent-only Draft, outside GigaChat release scope |

The paired browser invocation was:

```powershell
$env:GIGA_NATIVE_BROWSER_SMOKE = '1'
$env:TEST_DATABASE_URL = '<loopback URL for a disposable test database>'
$env:CHROME_BIN = '<installed Chrome executable>'
node infra/docker/tests/native-browser.mjs --cloud-demo
```

The executable test harness runs both profiles unless `--fixture-only` is
provided. The passing profile summaries included signup/login, protected deep
links, HttpOnly session handling, multi-turn fixture SSE and persistence,
controls, history, Skills, personalization, BYOK fixture behavior, session
recovery, responsive navigation, and the Cloud Demo Agent/mock gate. This is
local fixture evidence, not live-provider or deployed browser acceptance.

## Exact-head GitHub Actions evidence

The release branch was published and PR #55 was open as Draft at code
checkpoint `275894658225bc01a31454bc8a783d3307a00a34`. That checkpoint passed
the four runs below. The subsequent documentation checkpoint
`663ebccd070586da803ca78bdfc0709512c74fbe` also passed all four exact-head
workflows. Later documentation changes must be checked on their resulting PR SHA.

- [Backend CI run #121](https://github.com/17thedevv/Giga/actions/runs/46302485767) — success.
- [Frontend CI run #95](https://github.com/17thedevv/Giga/actions/runs/46302485845) — success.
- [Git workflow validation #285](https://github.com/17thedevv/Giga/actions/runs/46302485843) — success.
- [Docker Compose smoke #27](https://github.com/17thedevv/Giga/actions/runs/46302485842) — success; redacted artifact `docker-smoke-275894658225bc01a31454bc8a783d3307a00a34` (artifact ID `15326741040`, expires 2026-12-13).

Current-head runs: [Backend #122](https://github.com/17thedevv/Giga/actions/runs/46307106025), [Frontend #96](https://github.com/17thedevv/Giga/actions/runs/46307106114), [Git Workflow #287](https://github.com/17thedevv/Giga/actions/runs/46307106047), and [Docker Compose smoke #28](https://github.com/17thedevv/Giga/actions/runs/46307106031) — all success.

The Docker workflow passed 19 infrastructure configuration tests; clean
multi-stage build and startup; fresh and migration-016 upgrade paths; role and
privilege checks; persistence across restart; backup and restore into a
disposable database; real browser login and deterministic Chat/SSE fixtures;
operations readiness/outage checks, including post-start ACL revocation/restoration; and the HTTPS redirect, TLS health,
security headers, secure-cookie, CSRF and logout checks. The stale test
expectation that startup stopped at migration 017 was corrected; production
startup applies through migration 019. The fixture used no real model-provider
calls. This is CI evidence from an isolated runner, not a live DigitalOcean
deployment or independent D16 review.

## Live deployment status

| Requirement | Status / evidence needed |
| --- | --- |
| Droplet and Ubuntu 24.04 configuration | NOT PROVISIONED; owner-approved conditional budget exists, but operator gates remain |
| Cloud Firewall and reachable ports | NOT CONFIGURED / NOT VERIFIED |
| DNS and trusted TLS | NOT PROVIDED / NOT VERIFIED |
| Running containers and database migration | NOT RUN |
| Public registration, login, session restoration and logout | NOT RUN |
| Real Gemini streamed turn, cost/quota and error behavior | NOT RUN; approved credential and spend cap required |
| Public persistence/restart and cross-user isolation | NOT RUN |
| Backup and disposable restore | NOT RUN |
| Monitoring and actual hosting cost | NOT RUN; no cloud usage incurred |
| Agent execution | Disabled; no isolated Agent runtime is deployed |

## Evidence screenshots to capture after an approved deployment

Capture only after human approval and redact personal data, credentials,
private keys, account numbers, and user conversation content:

1. DigitalOcean Droplet overview showing plan, region, OS, and public IP
   partially masked in any report copy.
2. Billing page showing actual hosting line items and credits, with payment
   details redacted.
3. Cloud Firewall inbound rules and a separate external port scan result.
4. SSH session with hostname and key path redacted; show Docker/Compose versions.
5. `docker compose ps -a` and health checks without environment values.
6. DNS resolution and browser HTTPS certificate/lock state for the approved
   hostname.
7. Giga registration/login, bounded real Gemini streamed response, history
   after restart, Skills and personalization, with all account and prompt data
   synthetic.
8. DigitalOcean monitoring graphs and the backup plus disposable restore
   summary; do not include dump contents or credentials.

No dashboard or live application screenshot is attached to this file. The
authenticated account review above is recorded as textual evidence only.
