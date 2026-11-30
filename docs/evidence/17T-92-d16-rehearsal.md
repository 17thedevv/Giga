# 17T-92 D16 Independent Startup and Restore Rehearsal

This record tracks the original two-human exercise. The separate [technical rehearsal results](https://github.com/17thedevv/Giga/pull/55#issuecomment-7269345683) remain available to the owner under [ADR-011](../decisions/ADR-011-owner-approved-academic-demo.md) after adoption. Leave the human fields pending unless the named participants complete them.

| Field | Value |
| --- | --- |
| Status | PENDING — no independent human rehearsal or sign-off recorded. |
| Procedure | [D16 in the local IaaS runbook](../cloud/runbooks/IAAS_LOCAL_DOCKER_V0.1.md#d16-independent-startup-and-restore) |
| Required PR | [#49](https://github.com/17thedevv/Giga/pull/49) |
| Prepared against PR #49 head | <code>35321bcd8291b7d234e7a406add7d6fe08135de2</code> |

This is a blank evidence record, not a rehearsal result. A human operator must perform the drill independently. A second human must inspect the SHA, startup, persistence and restore evidence and sign their own result.

## Rehearsal record

| Field | Human-recorded value |
| --- | --- |
| Exact checkout SHA | Pending |
| UTC start/end | Pending |
| Operator name | Pending |
| Verifier name | Pending |
| Host OS / Docker version / Compose version | Pending |
| Unique Compose project name | Pending |
| Database volume is newly created and disposable | Pending |

## Required checks

| Check | Result | Sanitized evidence / notes |
| --- | --- | --- |
| Checkout matches the reviewed candidate SHA | NOT RUN | Pending |
| Fresh empty-volume Compose config, build and startup | NOT RUN | Pending |
| Migration service exits 0; PostgreSQL, API and Nginx healthy | NOT RUN | Pending |
| <code>/health</code> succeeds and runtime role checks pass | NOT RUN | Pending |
| Synthetic account and conversation created | NOT RUN | Pending |
| Compose restart preserves the conversation | NOT RUN | Pending |
| Backup and sidecar complete successfully | NOT RUN | Pending |
| Restore targets only a generated disposable database | NOT RUN | Pending |
| Fixture rows and restored role grants verified | NOT RUN | Pending |
| <code>docker stats</code>, image/disk usage, DB size and restore time recorded | NOT RUN | Pending |
| No secrets, cookies, personal data or full conversation content captured | NOT RUN | Pending |

## Independent human sign-off

| Sign-off field | Value |
| --- | --- |
| Operator conclusion | Pending |
| Operator name and date | Pending |
| Verifier conclusion | Pending |
| Verifier name and date | Pending |
| Linked independent PR #49 review | Pending |

Accept only if both humans identify the exact same SHA, all required checks pass, and the evidence is sanitized. D16 remains pending until the actual operator and verifier complete these fields and an independent review is recorded.
