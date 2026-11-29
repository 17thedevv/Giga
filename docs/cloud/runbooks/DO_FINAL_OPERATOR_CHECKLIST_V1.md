# DigitalOcean Final Operator Checklist — Academic Demo

| Field | Value |
| --- | --- |
| Status | Preflight only. No resources are authorized by this checklist. |
| Canonical procedure | [Droplet deployment runbook](DO_DROPLET_DEPLOY_V1.md) |
| Storage decision | [Proposed ADR-009](../../decisions/ADR-009-academic-demo-storage-boundary.md) |
| Release issue | [17T-12](https://linear.app/17thedev/issue/17T-12/demo-deployment-and-end-to-end-verification-gigachat-full-giga-v02) |

Complete and record each approval before taking the corresponding action. Keep credentials out of chat, Git, tickets, shell history, screenshots, and logs. Billing alerts are notifications; they are not hard spending caps.

## 1. Candidate and repository gates

- [x] PR #55 source checkpoint <code>275894658225bc01a31454bc8a783d3307a00a34</code> was verified open, Draft, mergeable, and with all four required GitHub Actions workflows successful.
- [ ] Confirm required workflows on the exact final reviewed candidate after this approval-package documentation is committed.
- [ ] Independent human review of PR #49, including closure of its technical comments.
- [ ] D16 startup, restart-persistence, backup and disposable-restore rehearsal performed and signed by two humans; see the [D16 record](../../evidence/17T-92-d16-rehearsal.md).
- [ ] Independent human review of PR #55 and the deployment package.
- [ ] Review the #53 dependency boundary: #53 remains a separate Draft and its latest head is not an ancestor of #55. The #55 candidate carries the post-start ACL regression: revoking each CRUD grant on public.sessions and database CONNECT makes readiness return 503 while liveness stays 200; restoring grants recovers readiness without restarting API. Broader 17T-87 audit and live Agent cost-reconciliation scope remains open.
- [ ] Confirm the exact reviewed Git SHA is the one copied to the Droplet. Do not deploy a local uncommitted tree.

## 2. Owner decisions and cost envelope

| Decision | Proposed value | Owner approval / evidence |
| --- | --- | --- |
| Droplet | Ubuntu 24.04 LTS, Basic, 2 vCPU, 4 GiB RAM, 80 GiB SSD, Singapore (SGP1) | Pending |
| Droplet monthly price | $24/month, $0.03571/hour listed; 4,000 GiB transfer included | Re-check at order time; pending |
| Off-host backup destination | A named, private storage destination; DigitalOcean Spaces is currently listed at $5/month for its base subscription | Destination and recurring-cost approval pending |
| Proposed base subtotal | $29/month before taxes, domain, Gemini, and any other charges | Owner must set an inclusive ceiling; pending |
| Total authorized monthly maximum | Must include tax, domain if applicable, backup storage, model usage, transfer overages, and every recurring item | Pending |
| Demo time window and teardown plan | Start/end dates, data retention, and person authorized to stop or delete resources | Pending |

Cloud Firewalls and DigitalOcean Monitoring are currently listed as free. Droplet backups and snapshots are paid add-ons and are not included. Do not create a managed database, Volume, snapshot, automated Droplet backup, or additional service unless the owner separately approves its exact cost and purpose. Confirm plan, image, region, transfer, taxes and current billing terms in the account UI before purchase. Avoid relying on introductory trial credit.

## 3. Storage and data policy

- [ ] Project owner and independent reviewer approve ADR-009, or reject it and select a separately authorized managed-storage plan.
- [ ] Record demo window, data deletion date, backup schedule, RPO and RTO.
- [ ] Confirm only synthetic accounts and demonstration content will be used.
- [ ] Name the off-host destination, estimated recurring/usage cost, encryption method, key custodian, recovery procedure, access policy and retention.
- [ ] Confirm one successful encrypted off-host copy and disposable restore before public demonstration.
- [ ] Keep PostgreSQL private to the Compose network; never expose port 5432.

The self-managed PostgreSQL named volume is not managed durable storage. A backup does not change that classification or authorize production use.

## 4. Account, SSH, DNS and TLS

- [ ] Account owner confirms the target DigitalOcean project and that the approved spend limit is active. The last read-only dashboard check showed no resource rows in the default project; this is not a full-account inventory.
- [ ] Operator creates and retains their own SSH private key locally; share only its public key with the account. Never send the private key or DigitalOcean token in chat.
- [ ] Record operator name, SSH source IP range, access recovery path, and approved maintainers.
- [ ] Domain owner approves the exact hostname and points its A record directly to the Droplet IPv4. Avoid a proxy that buffers SSE.
- [ ] Provide a certificate renewal contact address and verify automated TLS renewal plus Nginx certificate reload using the canonical runbook.
- [ ] Confirm the hostname remains under owner control through the demo and cleanup window.

## 5. Gemini limits and test authorization

- [ ] Provider owner creates or selects a server-only Gemini credential and configures it privately on the host.
- [ ] Confirm model <code>gemini-3.1-flash-lite</code>, account access, provider quota, spending controls, and a hard provider-side budget/limit where available.
- [ ] Record the approved live-test call count and total output-token ceiling. Current application request limits and <code>CHAT_MAX_OUTPUT_TOKENS</code> bound individual requests; they are not a hard billing cap.
- [ ] Confirm who may run the public live-chat smoke, the approved test window, and the synthetic prompts/accounts.
- [ ] Keep Agent execution disabled and confirm no sandbox provider key, token, allocation or paid Agent runtime is configured.

## 6. Network, monitoring and backup operation

- [ ] Attach a Cloud Firewall before public service use: SSH 22 only from the approved operator IP range; HTTP 80 and HTTPS 443 from the intended public audience. Keep PostgreSQL, API, operations and debug ports closed.
- [ ] Configure UFW to match the Cloud Firewall and verify the public port surface externally.
- [ ] Enable the free host metrics agent and configure CPU, memory, disk and bandwidth alerts to the approved owner contact. Alerts do not cap spend.
- [ ] Configure the repository operations collector using the canonical observability runbook; retain bounded, sanitized output.
- [ ] Record the off-host encrypted backup command/tool, schedule, retention, destination health check and restore procedure. Do not use unencrypted copies, Droplet snapshots or paid backups without approval.
- [ ] Ensure database dump, sidecar, encryption metadata and test restore are handled according to the selected retention policy.

## 7. Deployment and acceptance

After all gates above are approved, follow the canonical runbook in order:

- [ ] Record approved SHA, Droplet plan/region, hostname, operator and start time.
- [ ] Install Docker Engine / Compose and required host utilities from approved vendor repositories.
- [ ] Configure host firewall, Cloud Firewall, DNS, TLS certificate and renewal hooks.
- [ ] Create the private environment file and server-only secrets. Confirm migrations complete before API startup and all containers are healthy.
- [ ] Verify public HTTPS, HTTP redirect, security headers, health, protected auth, CSRF, session logout invalidation, account isolation and incremental SSE on the public hostname.
- [ ] Run only the owner-approved number of real Gemini calls; record provider, configured cap, request count, token bounds and actual billable usage.
- [ ] Confirm the Agent UI/API reports cloud execution unavailable.
- [ ] Restart the stack and verify the synthetic conversation remains.
- [ ] Create an encrypted off-host backup, restore it to a disposable database, verify fixture rows and role grants, and record elapsed time and result.
- [ ] Capture sanitized public-browser and resource evidence; redact IPs where needed, account identifiers, domain registrant details, secrets, cookies, prompts and conversation content.
- [ ] Record actual resource usage, line items, credits, and monitoring observations. Do not claim a billing ceiling from an alert.

## 8. Stop / rollback

Stop the release if the SHA differs, a gate is unsigned, the approved cost envelope is exceeded, TLS/firewall checks fail, secrets appear in output, Gemini limits are missing, Agent execution becomes available, or backup/restore fails. Preserve the database volume and the latest verified backup. Never run <code>docker compose down -v</code> against the live project. Record any recovery or teardown action and obtain the authorization required by the owner-approved plan.
