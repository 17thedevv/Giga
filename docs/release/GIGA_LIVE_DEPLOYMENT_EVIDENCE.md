# Giga live deployment evidence

**As of:** 2026-11-30 (Asia/Bangkok)
**Classification:** **NOT READY — BLOCKERS REMAIN**
**Branch:** `build/17t-12-release-closure`
**CI-tested release revision:** `275894658225bc01a31454bc8a783d3307a00a34`
**Runtime source tested:** `ddc752c95b5d09b67d3131545e3f02fca042f40f`
**PR checkpoint:** #55 open, Draft, head `275894658225bc01a31454bc8a783d3307a00a34`; the next reviewed deployment candidate must be rechecked after approval-package documentation changes.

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
| Droplets page | Introductory “Droplets in minutes” page; no existing Droplet list was shown |
| Default project | “first-project” welcome state; no attached resource rows were shown |
| Public app / domain / SSH access | Not provided or verified |

The trial credit is not treated as hosting budget. The billing estimate is not
a future spend cap. Account billing details and payment identifiers are
intentionally omitted. The project check covered the default project's
resource page; it does not assert every resource category in the account is
empty.

## Public pricing reference

On 2026-11-30, DigitalOcean's public pricing page showed a Basic 2 vCPU / 4 GiB
Droplet at $24/month ($0.03571/hour), 80 GiB SSD and 4,000 GiB outbound
transfer. Singapore (SGP1) was listed as available. Weekly backups were listed
at 20% of Droplet price, daily backups at 30%, and snapshots at $0.06/GB-month.
The base Spaces subscription is listed at $5/month, making the proposed Droplet-plus-backup-storage subtotal $29/month before taxes, domain or Gemini. Cloud Firewalls and Monitoring are listed at no additional charge. The pricing page and account selector must be checked again before deployment; there is no account quote or approved budget in this evidence.

Sources: [Droplet pricing](https://www.digitalocean.com/pricing/droplets), [regional availability](https://docs.digitalocean.com/platform/regional-availability/), [Spaces pricing](https://docs.digitalocean.com/products/spaces/details/pricing/), [backup pricing](https://docs.digitalocean.com/products/backups/details/pricing/), [snapshot pricing](https://docs.digitalocean.com/products/snapshots/details/), [Cloud Firewall details](https://docs.digitalocean.com/products/networking/firewalls/details/), and [Insights pricing](https://docs.digitalocean.com/products/insights/details/pricing/).

## Local verification on the runtime source

| Check | Result |
| --- | --- |
| Native browser profiles together | **PASS** on 2026-11-30: Chat-disabled and deterministic-provider profiles completed in one invocation with `--cloud-demo`; command exited 0 |
| Disposable database | Fresh PostgreSQL 18 cluster in a newly created workspace temp directory; migrations 001–019 applied; server stopped and temp directory removed |
| Chat provider | Deterministic local fixture only; no Gemini request or provider spend |
| Browser | Local Chrome, loopback HTTP; no public deployment or HTTPS endpoint |
| Docker / Podman availability on this workstation | Neither executable was present on PATH |
| Exact-head GitHub Actions | **PASS** on `2758946`; backend, frontend, Git workflow and Docker Compose workflows all completed successfully |
| Docker Compose config/build/start, migration upgrade, container roles/restart, HTTPS proxy, backup/restore | **PASS** in isolated GitHub Actions Docker run #27; see details below |
| PR #55 | Open, Draft; no review requested or claimed; independent approval remains pending |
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

The release branch was published and PR #55 was open as Draft at the tested
head `275894658225bc01a31454bc8a783d3307a00a34`. The migration smoke fix was
introduced in commit `5d3b4f0`; the later documentation-only head also passed
all four pull-request workflows:

- [Backend CI run #121](https://github.com/17thedevv/Giga/actions/runs/46302485767) — success.
- [Frontend CI run #95](https://github.com/17thedevv/Giga/actions/runs/46302485845) — success.
- [Git workflow validation #285](https://github.com/17thedevv/Giga/actions/runs/46302485843) — success.
- [Docker Compose smoke #27](https://github.com/17thedevv/Giga/actions/runs/46302485842) — success; redacted artifact `docker-smoke-275894658225bc01a31454bc8a783d3307a00a34` (artifact ID `15326741040`, expires 2026-12-13).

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
| Droplet and Ubuntu 24.04 configuration | NOT PROVISIONED; approved budget required |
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
