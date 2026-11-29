# ADR-009 — Self-Managed PostgreSQL for a Time-Bounded Academic Demo

| Field | Value |
| --- | --- |
| Status | PROPOSED — owner and independent reviewer approval pending |
| Date | 2026-11-30 |
| Decision owners | Project owner and independent reviewer (names/signatures pending) |
| Tracking | [17T-12](https://linear.app/17thedev/issue/17T-12/demo-deployment-and-end-to-end-verification-gigachat-full-giga-v02) |

## Context

[INV-05](../architecture/INVARIANTS_V0.1.md) requires production state to persist in managed durable storage and prohibits relying on ephemeral host disk for persistent state. The proposed academic demo uses the Docker Compose PostgreSQL service on one DigitalOcean Basic Droplet, with its database on the existing named <code>pgdata</code> volume. That volume is backed by the Droplet's local disk and is operated by the project team; it is not a managed database and is not independent of Droplet failure or deletion.

Encrypted off-host backups reduce the chance of permanent data loss, but they do not turn the primary database into managed storage and do not make this topology compliant with INV-05 for production.

## Proposed decision — approval required

Approve a narrow, time-bounded **non-production academic demonstration** using the self-managed <code>pgdata</code> volume only if every condition below is accepted:

1. The service is labeled as an academic demo, not production or a customer-facing service. No production reliability or recovery claim is made.
2. Only synthetic demo accounts and non-sensitive demonstration content are stored. No personal, regulated, confidential, or real customer data is entered. Agent execution remains disabled.
3. The owner records the approved start/end window, retention period, backup schedule, recovery-point and recovery-time objectives, and named operator before provisioning. These values are currently **unset**.
4. A specific off-host backup destination, encryption method, key custody and recovery procedure are reviewed. Its recurring and usage-based charges are separately approved before creating it. No Droplet snapshot, automated Droplet backup, managed database, or other paid service is implicitly approved by this proposal.
5. A disposable restore is verified before the demo and again after any material storage or backup change. Backup data and its completion sidecar are kept outside Git and access is limited to named operators.
6. The owner and independent reviewer sign below. A verbal or agent-authored statement is not approval evidence.

This proposal does **not** amend, waive, or reinterpret the locked production policy in INV-05. Any production use, real-user data, extended operation past the approved demo window, or service commitment requires managed durable storage and a separate reviewed decision and budget approval before use.

## Alternatives considered

| Option | Result |
| --- | --- |
| DigitalOcean Managed PostgreSQL | Better managed durability boundary; additional paid service and therefore outside this proposal until separately authorized. |
| Single-Droplet PostgreSQL named volume plus encrypted off-host backup | Proposed only for a bounded academic demo. It retains a single-host primary failure domain and requires owner/reviewer approval. |
| No public deployment | Safest option if the storage exception, backups, cost, or data limits are not approved. |

## Approval record

| Role | Name | Decision | Date/time and evidence |
| --- | --- | --- | --- |
| Project owner | Pending | ☐ Approve ☐ Reject | Pending |
| Independent reviewer | Pending | ☐ Approve ☐ Reject | Pending |

### Required approval details

| Approval detail | Value |
| --- | --- |
| Approved demo window | Pending |
| Data retention / deletion date | Pending |
| Backup destination and approved cost | Pending |
| Backup cadence / RPO / RTO | Pending |
| Encryption and key recovery plan | Pending |

Until both approvals and every required field are recorded, this remains a proposal and cloud deployment is blocked.
