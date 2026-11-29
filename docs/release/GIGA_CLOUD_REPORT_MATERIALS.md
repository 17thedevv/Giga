# Giga cloud computing report materials

**Prepared:** 2026-11-30
**Report target:** approximately 20 A4 pages, seven required sections
**Evidence status:** account preflight and local browser evidence exist; public
deployment evidence does not.

The owner superseded the earlier conditional USD 40 figure with a USD 20 inclusive maximum for the seven-day demo. The listed Basic Droplet price is $0.03571/hour (about $6 for 168 hours); Gemini is limited to USD 5, and no domain, Spaces, managed database, snapshot, or paid backup service is approved. Taxes and other applicable costs must remain within the total. Firewalls and platform monitoring are listed as free; alerts are notifications, not spending caps. Independent reviews, D16, Gemini provider controls and encrypted backup/restore verification remain pending. See the deployment guide for current official pricing sources.

Use this as the evidence-backed outline for the academic report. The final
report must retain the distinction between planned architecture, local test
results, account dashboard facts, and actual deployed results. See the
[deployment guide](GIGA_DIGITALOCEAN_DEPLOYMENT_GUIDE.md) and
[deployment evidence](GIGA_LIVE_DEPLOYMENT_EVIDENCE.md).

## Suggested 20-page structure

| Report section | Suggested pages | Prepared material and evidence |
| --- | ---: | --- |
| 1. Problem description | 2 | Input, output, scope, solution, constraints and target users |
| 2. Selected cloud service | 3 | DigitalOcean service overview, account preflight, features, fit and cost estimate |
| 3. Team responsibilities | 2 | Fill from actual Linear ownership and Git history; do not infer or rewrite historical contributions |
| 4. Implementation plan | 2 | Milestones, dependencies, release gates and test plan |
| 5. Cloud deployment procedure | 5 | Architecture, firewall, TLS, Compose, environment, health checks, recovery, screenshots |
| 6. Product result and usage | 4 | GigaChat walkthrough and acceptance evidence; currently local fixture only |
| 7. Conclusion and future work | 2 | Results, limitations, managed storage, monitoring, real provider and Agent gates |

The lecturer's actual page-count/format rules should be confirmed separately.
Do not pad the report by presenting plans as completed work.

## 1. Problem description

**Problem:** Users need a web interface for authenticated, persistent,
multi-turn AI conversations that can stream responses and retain conversation
history. A separate GigaAgent concept targets workspace tasks, but real
untrusted-code execution is not part of the current Cloud Demo release.

**Input:** Account credentials, conversation prompts, selected model/reasoning
controls, optional user-managed provider credentials, Skills and personalization.

**Output:** Authenticated conversation history and streamed assistant responses
over SSE, with controls to stop, retry, regenerate, and manage conversations.

**Scope:** The local release candidate implements GigaChat and a fail-closed
Cloud Demo UI. It uses React/Vite, a Node.js TypeScript/Hono API, PostgreSQL,
Nginx, Docker Compose, forward migrations, separate DB roles, and backup and
disposable-restore scripts. No public deployment or live Gemini response has
been verified.

**Diagram to include:** Browser → HTTPS/Nginx → Hono API → PostgreSQL and
server-side provider; separate migration service; operator backup/restore.
Show Agent execution as unavailable/disabled, not as a deployed component.

## 2. Selected cloud service

DigitalOcean is the selected IaaS target for a single Ubuntu 24.04 Droplet,
initially sized at 2 vCPU / 4 GiB in Singapore, with Cloud Firewall and public
HTTPS through Nginx. This is a proposed demonstration configuration, not a
provisioned instance or benchmark result.

During read-only account inspection on 2026-11-30, the billing overview showed
$0.00 November usage and a $0.00 estimated balance. The account listed $5.00 in
Inference Cloud Trial credit expiring 2027-01-31; the Inference & Agents wallet
showed $0.00 available. The default project was empty, and the Droplets page
showed no Droplet inventory. Do not present the inference credit as a hosting
credit. No resource was created.

Public pricing on the same date listed Basic 2 vCPU / 4 GiB at $24/month
($0.03571/hour), 80 GiB SSD, and 4,000 GiB outbound transfer. Backups,
snapshots, extra storage/traffic, domain, and provider inference remain
separate estimates. Cite the [DigitalOcean Droplet pricing page](https://www.digitalocean.com/pricing/droplets)
and [region availability](https://docs.digitalocean.com/products/droplets/details/availability/).

**Suitability discussion:** DigitalOcean provides general-purpose Linux VMs,
network firewalling and account-level resource monitoring suitable for a
small demonstration. The owner approved the bounded storage policy and budget
conditionally; independent storage review, exact operator inputs, and live
acceptance remain necessary before claiming operational suitability.

## 3. Team responsibilities

Use the actual issue owners, reviewers, PR authors, and merged history from
Linear and GitHub. The available release evidence does not establish a complete
human contribution matrix for the final report. Fill these columns from those
records and preserve the existing historical attribution:

| Person / team member | Verified responsibility | Source to cite | Report status |
| --- | --- | --- | --- |
| Team member 1 | To be reconciled | Linear issue assignment + reviewed PR history | Pending |
| Team member 2 | To be reconciled | Linear issue assignment + reviewed PR history | Pending |

Do not attribute automated work to a person or claim reviewer approval without
the corresponding record.

## 4. Project implementation plan

Describe the sequence as actual milestones and open gates: requirements and
contracts; Chat API and database; React client; local PostgreSQL/browser checks;
Compose/Nginx packaging; peer review and exact-head CI; approved cloud setup;
public HTTPS and real-provider acceptance; restore and cost review. The API
contract remains DRAFT, PR #49 review and D16 remain pending, PR #53 operations
changes remain separate, and PR #54 is Agent-only and outside this Chat release.

The paired Chat-disabled and deterministic-provider browser profiles passed
locally on 2026-11-30. Docker, public deployment, real Gemini, public HTTPS,
cloud persistence and live recovery have not been verified.

## 5. Detailed cloud deployment procedure

Use the [DigitalOcean guide](GIGA_DIGITALOCEAN_DEPLOYMENT_GUIDE.md) and its
[canonical runbook](../cloud/runbooks/DO_DROPLET_DEPLOY_V1.md). Capture actual
host/region selection; Cloud Firewall rules; SSH setup; Docker installation;
TLS issuance; protected environment configuration; Compose validation and
build; migration exit status; container health; public HTTPS smoke; monitoring;
backup; and restore into a disposable database. Include command output only
after it has been redacted. No screenshots of these steps exist yet.

Discuss INV-05: the current Compose design persists PostgreSQL in a
self-managed volume, while the repository architecture invariant requires
managed durable production storage. A reviewed decision is a prerequisite to
claiming production storage acceptance.

## 6. Deployed product results and usage

No deployed product URL exists in this evidence set. Once provisioned and
accepted, demonstrate synthetic-account registration, login/logout, session
restoration, creating a conversation, a bounded real Gemini stream, a second
turn, Stop/Retry/Regenerate, model/reasoning controls, history, Skills,
personalization, and responsive navigation. Capture provider usage and actual
billing separately from fixture tests. Keep user prompts, keys and personal
account data out of screenshots.

Current local evidence is a deterministic fixture provider and disposable
PostgreSQL database. It does not prove real provider behavior, cloud persistence,
secure public cookies, or hosting cost.

## 7. Conclusion and future development

The code candidate has meaningful local GigaChat behavior and the paired
browser profiles pass. The cloud release remains **NOT READY — BLOCKERS REMAIN**
because domain, SSH source/key, Gemini quota/spend cap, off-host backup
destination, independent review, D16, public HTTPS, real Gemini acceptance,
and cloud restore evidence are outstanding. The owner-approved budget and
storage exception remain conditional on the independent gates.

Future work, after separate review, includes managed durable storage, stronger
deployment monitoring and cost controls, provider quotas, and a separately
approved isolated Agent runtime. Do not enable Agent execution for this demo.
