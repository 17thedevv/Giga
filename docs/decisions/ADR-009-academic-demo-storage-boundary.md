# ADR-009 — Self-Managed PostgreSQL for a Time-Bounded Academic Demo

> The historical decision below is preserved. Upon [ADR-011 adoption](ADR-011-owner-approved-academic-demo.md), use ADR-011 for this demo's approvals. The storage boundary and safeguards below still apply.

| Field | Value |
| --- | --- |
| Status | OWNER APPROVED CONDITIONALLY — independent reviewer approval and operational details pending |
| Date | 2026-11-30 |
| Decision owners | Project owner (17T-12 owner; response recorded below) and independent reviewer (pending) |
| Tracking | [17T-12](https://linear.app/17thedev/issue/17T-12/demo-deployment-and-end-to-end-verification-gigachat-full-giga-v02) |

## Context

[INV-05](../architecture/INVARIANTS_V0.1.md) requires production state to persist in managed durable storage and prohibits relying on ephemeral host disk for persistent state. The proposed academic demo uses the Docker Compose PostgreSQL service on one DigitalOcean Basic Droplet, with its database on the existing named <code>pgdata</code> volume. That volume is backed by the Droplet's local disk and is operated by the project team; it is not a managed database and is not independent of Droplet failure or deletion.

Encrypted off-host backups reduce the chance of permanent data loss, but they do not turn the primary database into managed storage and do not make this topology compliant with INV-05 for production.

## Owner decision — conditional approval recorded

On 2026-11-30 (Asia/Bangkok), the project owner approved this bounded **non-production academic demonstration** in response to the owner-approval request in the active Codex task. The later USD 20 maximum supersedes the earlier conditional USD 40 budget:

- USD 20 inclusive maximum for the seven-day demo, covering DigitalOcean, Gemini (up to USD 5), taxes, and other applicable charges. One Basic Droplet only; no domain purchase, Spaces, managed database, snapshots, automated Droplet backups, or other paid service.
- Self-managed <code>pgdata</code> on the Droplet; synthetic demo accounts/content only; Agent execution disabled; no production or customer-facing use.
- RPO 24 hours, RTO 60 minutes, encrypted daily backups and an additional pre-demo backup to an operator-controlled machine.
- Demo window: 2026-11-30 00:00 UTC to 2026-12-07 00:00 UTC. Retain encrypted backups through 2026-12-14 00:00 UTC. The owner authorized Droplet/database deletion at demo end only after encrypted backup and restore verification.
- Operator: project owner (17thedev). Independent reviewer/D16 verifier: Thư (Edtc235200732-create); participation and approval remain pending.
- The owner authorized detection of the operator's current public IPv4 and a /32 SSH allow rule. A dedicated SSH key was generated locally and its public half registered in the DigitalOcean account; the private key remains local.
- The owner approved a trusted Let's Encrypt IP-address certificate if supported, with automatic renewal and verification; no domain purchase is approved.
- Gemini acceptance is limited to at most 20 provider requests including retries, 1,024 output tokens per request and 20,480 combined output tokens. The credential will be configured privately by the owner.
- Encrypted backups are to the owner's Windows workstation at <code>%USERPROFILE%\GigaBackups</code> over SSH/SCP, with restricted local permissions and owner custody of the encryption key.

This remains conditional on the independent reviewer approving this ADR and the required PR reviews/D16 rehearsal. The runbook now proposes age X25519 encryption, with the private identity kept by the owner outside the backup directory and a separately stored offline recovery copy. The owner must confirm and test that recovery copy. The Gemini project/credential, actual provider quota and spending controls, current /32 detection, certificate issuance/renewal, and successful off-host backup/restore remain unverified. Do not provision or make live Gemini requests until the applicable gates are satisfied. The USD 20 owner ceiling is not a provider-enforced hard cap.

The following conditions remain binding:

1. The service is labeled as an academic demo, not production or a customer-facing service. No production reliability or recovery claim is made.
2. Only synthetic demo accounts and non-sensitive demonstration content are stored. No personal, regulated, confidential, or real customer data is entered. Agent execution remains disabled.
3. Record exact approved start/end dates, retention/deletion date, backup schedule, recovery-point and recovery-time objectives, and named operator before provisioning. The duration and RPO/RTO/cadence are approved above; the exact dates, retention date, and operator remain **unset**.
4. A specific off-host backup destination, encryption method, key custody and recovery procedure are reviewed. Its recurring and usage-based charges are separately approved before creating it. No Droplet snapshot, automated Droplet backup, managed database, or other paid service is implicitly approved by this proposal.
5. A disposable restore is verified before the demo and again after any material storage or backup change. Backup data and its completion sidecar are kept outside Git and access is limited to named operators.
6. The owner decision is recorded below. The independent reviewer must sign separately after reviewing this ADR and the exact candidate. An agent-authored statement is not approval evidence.

This conditional decision does **not** amend, waive, or reinterpret the locked production policy in INV-05. Any production use, real-user data, extended operation past the approved demo window, or service commitment requires managed durable storage and a separate reviewed decision and budget approval before use.

## Alternatives considered

| Option | Result |
| --- | --- |
| DigitalOcean Managed PostgreSQL | Better managed durability boundary; additional paid service and therefore outside this proposal until separately authorized. |
| Single-Droplet PostgreSQL named volume plus encrypted off-host backup | Proposed only for a bounded academic demo. It retains a single-host primary failure domain and requires owner/reviewer approval. |
| No public deployment | Safest option if the storage exception, backups, cost, or data limits are not approved. |

## Approval record

| Role | Name | Decision | Date/time and evidence |
| --- | --- | --- | --- |
| Project owner | 17thedev (17T-12 owner) | APPROVE WITH CONDITIONS; USD 20 maximum supersedes prior USD 40 | Explicit task responses, 2026-11-30 Asia/Bangkok; deletion only after verified backup/restore |
| Independent reviewer | Thư (Edtc235200732-create) | ☐ Approve ☐ Reject | Pending; no signature recorded |

### Required approval details

| Approval detail | Value |
| --- | --- |
| Inclusive total budget | USD 20 maximum for seven days, including DigitalOcean, up to USD 5 Gemini, taxes and applicable costs; no additional paid service |
| Approved demo window | 2026-11-30 00:00 UTC through 2026-12-07 00:00 UTC; if gates delay the start, obtain revised dates |
| Data retention / deletion date | Delete Droplet/database at demo end only after verified encrypted backup and restore; retain backup through 2026-12-14 00:00 UTC |
| Backup destination and approved cost | Owner's Windows workstation, <code>%USERPROFILE%\GigaBackups</code>; SSH/SCP; no paid backup service |
| Backup cadence / RPO / RTO | Daily plus pre-demo; RPO 24 hours; RTO 60 minutes — owner approved |
| Encryption and key recovery plan | age X25519 is proposed in the runbook; owner retains the private identity and must confirm/test a separate offline recovery copy and disposable restore |
| SSH and TLS | Dedicated public key registered; private key remains local. Owner authorized a detected source /32. Trusted Let's Encrypt IP certificate and automatic renewal approved conditionally on support |
| Gemini | Up to USD 5; 20 calls total including retries; 1,024 output tokens/call, 20,480 aggregate. Project, credential, quota and provider spending controls pending |
| Named operator | Project owner (17thedev); independent reviewer/D16 verifier Thư (Edtc235200732-create), participation pending |

The owner has approved the policy boundary, but the storage exception is not effective for provisioning until the independent reviewer signs and all required operational fields are recorded.
