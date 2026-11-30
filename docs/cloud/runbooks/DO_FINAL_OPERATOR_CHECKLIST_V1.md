# DigitalOcean Final Operator Checklist — Academic Demo

| Field | Value |
| --- | --- |
| Status | Owner approved a USD 20 inclusive maximum for the seven-day demo, superseding the earlier USD 40 figure. Independent review, D16, provider controls and operational verification remain mandatory before provisioning. |
| Canonical procedure | [Droplet deployment runbook](DO_DROPLET_DEPLOY_V1.md) |
| Storage decision | [Proposed ADR-009](../../decisions/ADR-009-academic-demo-storage-boundary.md) |
| Release issue | [17T-12](https://linear.app/17thedev/issue/17T-12/demo-deployment-and-end-to-end-verification-gigachat-full-giga-v02) |

Complete and record each approval before taking the corresponding action. Keep credentials out of chat, Git, tickets, shell history, screenshots, and logs. Billing alerts are notifications; they are not hard spending caps.

## 1. Candidate and repository gates

- [x] PR #55 documentation checkpoint <code>663ebccd070586da803ca78bdfc0709512c74fbe</code> was open and Draft; all four exact-head workflows passed. The code checkpoint is <code>275894658225bc01a31454bc8a783d3307a00a34</code>. Verify workflows against the latest PR SHA before deployment.
- [ ] Independent formal review of PR #49 by <code>17thedevv</code> and PR #55 by <code>Edtc235200732-create</code>; requests are open, submissions pending.
- [ ] D16 startup, restart-persistence, backup and disposable-restore rehearsal performed and signed by two humans; see the [D16 record](../../evidence/17T-92-d16-rehearsal.md).
- [ ] Review the #53 dependency boundary: #53 remains a separate Draft and its latest head is not an ancestor of #55. The #55 candidate carries the post-start ACL regression: revoking each CRUD grant on public.sessions and database CONNECT makes readiness return 503 while liveness stays 200; restoring grants recovers readiness without restarting API. Broader 17T-87 audit and live Agent cost-reconciliation scope remains open.
- [ ] Confirm the exact reviewed Git SHA is the one copied to the Droplet. Do not deploy a local uncommitted tree.

## 2. Owner decisions and cost envelope

| Decision | Proposed value | Owner approval / evidence |
| --- | --- | --- |
| Droplet | Ubuntu 24.04 LTS, Basic, 2 vCPU, 4 GiB RAM, 80 GiB SSD, Singapore (SGP1) | Owner authorized conditionally; re-check exact order price before create |
| Droplet price | $0.03571/hour listed (about $6 for 168 hours); 4,000 GiB transfer included | Verify actual order price and taxes; list price is not an account quote |
| Off-host backup destination | Owner's Windows workstation at <code>%USERPROFILE%\GigaBackups</code>; SSH/SCP; no paid DigitalOcean backup | Destination and restricted local permissions approved; key-recovery setup and verified transfer/restore pending |
| Inclusive total demo budget | USD 20 maximum for seven days, including DigitalOcean, up to USD 5 Gemini, taxes and other applicable costs | Owner approved; supersedes USD 40. Notifications are not hard caps; stay within the ceiling and delete on the approved date after verified backup/restore |
| Demo window and teardown plan | 2026-11-30 00:00 UTC through 2026-12-07 00:00 UTC; backup retained through 2026-12-14 00:00 UTC | Owner approved; operator is project owner; Droplet/database deletion authorized only after backup and restore pass. Revise dates if gates delay start |

Cloud Firewalls and DigitalOcean Monitoring are listed as free. Owner approval excludes Spaces, managed databases, Droplet backups, snapshots, domains and other paid services. Confirm plan, image, region, transfer, taxes and current billing terms in the account UI. The USD 20 ceiling is an owner limit, not a provider-enforced hard cap; billing alerts are notifications. Do not rely on introductory trial credit.

## 3. Storage and data policy

- [x] Owner approved the bounded non-production storage policy and USD 20 inclusive maximum in ADR-009, conditional on independent-review sign-off.
- [ ] Independent reviewer signs ADR-009.
- [x] Record owner-approved dates, teardown condition, backup schedule, RPO, RTO, and named operator: 2026-11-30 to 2026-12-07 UTC, delete only after verified encrypted backup/restore, retain backup to 2026-12-14, daily plus pre-demo, 24-hour RPO, 60-minute RTO; operator 17thedev.
- [x] Owner restricted the demo to synthetic accounts and non-sensitive demonstration content; Agent execution remains disabled.
- [x] Owner approved the Windows workstation destination and path. The canonical runbook proposes age encryption; still confirm/test the separate owner-held recovery copy, restricted permissions, reachability and a successful encrypted copy/restore.
- [ ] Confirm one successful encrypted off-host copy and disposable restore before public demonstration.
- [ ] Keep PostgreSQL private to the Compose network; never expose port 5432.

The self-managed PostgreSQL named volume is not managed durable storage. A backup does not change that classification or authorize production use.

## 4. Account, SSH and TLS

- [ ] Confirm `first-project` remains the intended target and recheck the order price/billing details immediately before provisioning. Prior read-only checks were not a full-account inventory or a spending cap.
- [x] Dedicated public SSH key is registered in DigitalOcean; its private half remains on the operator's workstation. Never send the private key or DigitalOcean token in chat.
- [x] Owner authorized detecting the operator's current public IPv4 and restricting SSH to that /32. Re-detect immediately before applying the Cloud Firewall; do not record the address in public evidence.
- [x] Owner approved a trusted Let's Encrypt IP-address certificate if supported; no domain purchase or DNS change is authorized.
- [ ] Install Certbot 5.4+; issue the short-lived IP certificate, configure automatic renewal and Nginx reload, and pass renewal dry-run. See the canonical runbook.

## 5. Gemini limits and test authorization

- [ ] Owner privately configures the server-only Gemini credential; no key may be pasted into chat, shell output, docs or logs.
- [x] Owner approved preferred model <code>gemini-3.1-flash-lite</code>, up to USD 5, no more than 20 provider calls including retries, 1,024 output tokens/call and 20,480 combined output tokens.
- [ ] Verify the selected Gemini project, account quota and provider spending controls before live requests. Application request limits are not a hard billing cap; include provider usage in the USD 20 total.
- [ ] Confirm who may run the public live-chat smoke, the approved test window, and the synthetic prompts/accounts.
- [ ] Keep Agent execution disabled and confirm no sandbox provider key, token, allocation or paid Agent runtime is configured.

## 6. Network, monitoring and backup operation

- [ ] Attach a Cloud Firewall before public service use: SSH 22 only from the just-detected operator /32; HTTP 80 and HTTPS 443 public. Keep PostgreSQL, API, operations and debug ports closed.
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
