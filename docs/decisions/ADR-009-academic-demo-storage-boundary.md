# ADR-009 — Self-Managed PostgreSQL for a Time-Bounded Academic Demo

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

On 2026-11-30 (Asia/Bangkok), the project owner explicitly approved this bounded **non-production academic demonstration** in response to the owner-approval request in the active Codex task:

- USD 40 inclusive total budget for seven days, using one Basic Droplet; no Spaces, managed database, snapshots, automated Droplet backups, or other paid service.
- Self-managed <code>pgdata</code> on the Droplet; synthetic demo accounts/content only; Agent execution disabled; no production or customer-facing use.
- RPO 24 hours, RTO 60 minutes, encrypted daily backups and an additional pre-demo backup to an operator-controlled machine.

This is a conditional owner decision. The exact dates, retention/deletion date, named operator, off-host host/path/connectivity, encryption/key-recovery details, Gemini ceilings, SSH source range, and hostname/TLS choice remain pending. No provisioning is authorized until those fields are completed and the independent reviewer approves.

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
| Project owner | 17thedev (17T-12 owner) | APPROVE CONDITIONALLY | Explicit approval selection in the active Codex task response, 2026-11-30 Asia/Bangkok; operational fields remain pending |
| Independent reviewer | Pending | ☐ Approve ☐ Reject | Pending |

### Required approval details

| Approval detail | Value |
| --- | --- |
| Inclusive total budget | USD 40 for seven days — owner approved conditionally; no third-party paid backup service |
| Approved demo window | Seven-day duration approved; exact start/end dates pending |
| Data retention / deletion date | Pending |
| Backup destination and approved cost | Operator-controlled machine approved in principle; host, path, access method, and any incremental cost pending |
| Backup cadence / RPO / RTO | Daily plus pre-demo; RPO 24 hours; RTO 60 minutes — owner approved |
| Encryption and key recovery plan | Encrypted off-host backup approved; method, key custodian, and recovery procedure pending |
| Named operator | Pending |

The owner has approved the policy boundary, but the storage exception is not effective for provisioning until the independent reviewer signs and all required operational fields are recorded.
