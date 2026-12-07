# 17T-87 local observability evidence


## December 5 — authorized three-way conflict remediation

User explicitly authorized isolated conflict resolution and scoped branch pushes, without main merge. Base `35321bcd8291b7d234e7a406add7d6fe08135de2`, old feature head `d3711fb58775bd726650907c0573e69be465b111`, target main `efd9cfd7bfa82bbd7539f8a0ae986a90075ac4f7`. PR now targets main; the old stacked review instructions above are historical.

The original core was already incorporated through intervening release integration. Per-file comparison showed the eight conflicted target files contain the core plus later protections. They were reconciled individually as follows, rather than accepting a blanket ours/theirs policy:

| Conflict | Retained behavior and rationale |
|---|---|
| Docker smoke workflow | Keep backup unit tests in the infrastructure prerequisite set, plus the existing full Compose/browser/operations suite. |
| API operations | Keep all required migration checks (ACL, Chat context, usage, quota policy and durable budget), effective live privileges and bounded single-flight probes. Preserve main's existing deadlines; no test timeout was increased. |
| API server | Keep the required migration set and runtime startup privilege checks, private loopback readiness listener and safe lifecycle logging. |
| Runtime privileges | Keep granular usage/budget/attempt SELECT/INSERT/counter checks and prohibition on broad budget UPDATE. |
| Chat routes | Keep selected Skills and credential-mode attribution, quota/budget error categorization, request correlation and redacted SSE outcomes. |
| Observability tests | Keep all newer required-schema and effective runtime-role assertions, alongside existing correlation/redaction/outage scenarios. |
| Operations runbook | Keep hard-link atomic backup publication, interrupted partial/status behavior, unique retry paths and restore constraints. |
| Backup script | Keep private partial archive, race-safe publication, symlink/overwrite rejection and status/cleanup semantics. |

After those resolutions the merged code tree was byte-identical to current main, demonstrating the superseded delta rather than inventing another implementation. Only this evidence and scoped CI path triggers differ from main. Backend and Compose workflows now also run for this operations evidence/runbook so a documentation-only reconciliation receives actual verification. No applied migration was modified; no main merge, force push, cloud resource, provider call or production operation occurred.

Local validation on the reconciled tree: Windows Node 24.20.0/PostgreSQL 18 backend full suite PASS 688/688, zero failures/skips; API typecheck/build PASS. Config/monitor/backup tests PASS 19/19 using explicit Git Bash (`GIGA_TEST_SH`); the initial shell-less invocation failed because `sh` was absent from PATH and is not represented as a code failure or PASS. Exact-head Node 22/PostgreSQL and Compose CI remain required after push. Durable audit/operator actions, worker-loss exercises and live cost reconciliation remain separate incomplete acceptance items. Resolving these conflicts must not mark the full issue Done.

[Linear 17T-87](https://linear.app/17thedev/issue/17T-87/add-backend-observability-audit-trails-and-sandbox-cost-operations) · [Operations runbook](../cloud/runbooks/OBSERVABILITY_V1.md)

## Review scope

Draft [PR #53](https://github.com/17thedevv/Giga/pull/53) uses the Compose stack from Draft [PR #49](https://github.com/17thedevv/Giga/pull/49) at `35321bcd8291b7d234e7a406add7d6fe08135de2`. Review the observability delta against `build/17t-92-local-iaas-compose`. Trà owns the backend scope, with Thư as peer reviewer and independent code/security review pending. After independent approval and merge of #49, coordinate rebasing and retargeting #53 to `main`, verify the diff contains only 17T-87 changes, and rerun all three checks on the new HEAD.

## Verified source and CI

The Core observability implementation commit is `4a16202a246e07406e14996794cf3807bf28d764`. The exact reviewed PR HEAD tested by the three runs below is `385ae419ec2f5dad9a57bf3bf0a3832e91419b91`. That reviewed revision predates the readiness ACL fix. Use the [PR checks](https://github.com/17thedevv/Giga/pull/53/checks) and the `testedCommit` in the corresponding Docker artifact to verify the current HEAD.

| Check | Outcome |
| --- | --- |
| [Backend CI](https://github.com/17thedevv/Giga/actions/runs/42581651140) | Typecheck and build passed. Real PostgreSQL suite passed 657 tests with zero skips. |
| [Local Docker Compose smoke](https://github.com/17thedevv/Giga/actions/runs/42581651174) | HTTP and HTTPS passed. Verified fresh startup and 016 upgrade, roles, disposable restore, browser, SSE, restart, outage and backup signals. |
| [Validate Git Workflow](https://github.com/17thedevv/Giga/actions/runs/42581651129) | Branch, PR body and commit conventions passed. |

Local typecheck, build, five focused API tests, ten infrastructure tests, six Git policy tests and diff checks passed. The local full suite reported 564 passed, 25 failed and 32 skipped. Loopback restrictions and pg-mem limitations affected the local run. The GitHub run above exercised all 657 tests with real PostgreSQL.

## Coverage

| Scenario | Evidence source |
| --- | --- |
| Secret-bearing error, request-ID propagation, provider failure and bounded records under concurrent requests | API observability test |
| Database failure, pre-017 schema, concurrent probe deadline and optional services disabled | API observability test and disposable Compose smoke |
| Revoked and restored `SELECT`, `INSERT`, `UPDATE`, `DELETE` and database `CONNECT` after API startup | Disposable Compose operations smoke against real PostgreSQL. Each revocation returns generic readiness 503 with liveness 200. Each grant restores readiness without restarting the API. |
| Invalid bearer credential and private management listener | Public API rejection and cross-container reachability check in Compose smoke |
| API restart, PostgreSQL outage and failed/complete backup markers | Disposable Compose operations smoke |
| Backup/restore, real auth, fixture SSE, browser, fresh startup and upgrade from 016 | Existing Compose smoke on the exact proposed SHA |
| Stale queued Agent run and disabled provider | Real PostgreSQL test with a synthetic run |
| Cleanup, ambiguous allocation, quota anomalies and collector unavailable | Monitor unit tests with synthetic inputs |

## Resource sample

The [Docker smoke job](https://github.com/17thedevv/Giga/actions/runs/42581651174/job/129041543337) recorded `ops-report.json` on the GitHub Actions Ubuntu 24.04 runner for the reviewed HEAD above. The collector returned zero alerts with schema 17 and zero pool waiters after PostgreSQL recovered and a backup completed. See the [sanitized smoke artifact](https://github.com/17thedevv/Giga/actions/runs/42581651174/artifacts/13656963874).

| Signal | Observed |
| --- | --- |
| One collector invocation | 3.245 s wall time and 20 ms CPU in the Node process |
| Smoke process RSS before and after collection | 75,677,696 bytes (72.2 MiB) at both points |
| API / Nginx / PostgreSQL CPU | 0.01% / 0.00% / 0.02% |
| API / Nginx / PostgreSQL memory relative to container limits | 3.16% / 3.52% / 5.47% |
| PostgreSQL data filesystem usage | 42% |

Docker CPU and memory readings are point-in-time service samples. Collector CPU excludes child Docker commands and the RSS readings include the smoke harness. The collector runs on demand. All measurements describe the disposable CI stack. DigitalOcean capacity and API load overhead require measurement on the intended host.

## Linear acceptance scope

| Requirement | Status in #53 |
| --- | --- |
| Safe tracing and local operations | Implemented for request IDs, HTTP and Chat SSE categories, Compose readiness, database and backup signals, alerts and incident guidance. The management listener is loopback-only. |
| Agent worker, lifecycle and quota visibility | Implemented as aggregate reads of existing durable state for admission, cancellation, stuck runs, lease expiry, cleanup, ambiguous allocation and quota anomalies. Tested with local fixtures and simulated faults. Dedicated queue/tool latency and retry metrics, optional memory/plugin metrics, and an end-to-end worker-loss or over-budget operations exercise remain open. |
| Durable audit and operator actions | Deferred. Existing run and lifecycle state supports monitoring, while audit events for permissions, approvals, configuration and cleanup attempts require an explicit event schema, retention and access review. Role-gated reporting and idempotent operator retry/kill actions require authorization and fencing tests. |
| Sandbox cost operations | Deferred pending approval of provider access, budget controls and a reconciliation policy. Quota anomaly counts and simulated provider faults cover local behavior. Live billed usage, invoice matching and orphan recovery remain unverified. |

**Proposed follow-up for product-owner approval.** Specify an append-only, redacted operations audit trail with actor, action, target and outcome, a retention policy, role-gated access, and isolated tests for denied access, duplicates and worker/cleanup failures. Define idempotent retry and kill actions against the existing fencing rules. For cost reconciliation, first compare synthetic usage and charge fixtures with documented tolerances and a mismatch workflow. Treat read-only live provider reconciliation as a separate approval gate with scoped access and an agreed cost limit. Keep the existing Linear criteria open until the owner approves the split.

## December 7 — aggregate lease and quota metric follow-up

Test-only implementation commit `75e9dea59e29ba1bb6b4505925dc4b9edfa749b2` on `feat/17t-87-backend-operations` extends the real-PostgreSQL `/ops` fixture. It now creates an expired worker lease through `AgentRepository`, commits a synthetic quota attempt against a 1 ms test policy through `AgentQuotaService`, and asserts the aggregate counters increase without exposing the prompt, owner ID, lease token or worker ID. It does not change API routes, DTOs, migrations, runtime behavior or Cloud enablement.

Local checks on this source commit:

| Check | Result |
|---|---|
| `npm run typecheck` | Passed |
| `npm run build` | Passed |
| `npx tsx --test tests/observability.test.ts` | 6 passed, 0 failed, 1 skipped |
| `npm test` | 664 tests reported; 576 passed, 27 failed, 34 skipped |
| `git diff --check` | Passed |

The new aggregate scenario is the skipped test above: this machine has no `TEST_DATABASE_URL`, so the test helper selected `pg-mem` and explicitly skipped the PostgreSQL-only case. The full API run cannot establish a PostgreSQL result either; it reports dedicated-PostgreSQL suites without their required database and a `pg-mem` out-of-order migration case that encounters an already-existing index. At the local checkpoint, PostgreSQL backend CI was still required; exact-head CI subsequently passed as recorded below. Do not infer a pass from the local skip or full-suite run.

No provider, Cloud, production or database service was provisioned. Issue 17T-87 stays In Progress; audit schema/retention/access, operator retry/kill design, latency/retry coverage, and live billing evidence remain open or approval-gated.

## December 7 — exact-head PostgreSQL CI

Draft [PR #75](https://github.com/17thedevv/Giga/pull/75) head `e81b3eec7b22d5ad34f28270e996d334173d1110` was based on `main` `7c636de7d70d48b1b589a5b2356b3b62f48b98ba`. Its Backend CI [run 47702571984](https://github.com/17thedevv/Giga/actions/runs/47702571984) passed 715 tests with 0 failures and 0 skips on a PostgreSQL 16 service. Compose smoke [run 47702572118](https://github.com/17thedevv/Giga/actions/runs/47702572118) and Git workflow [run 47702572038](https://github.com/17thedevv/Giga/actions/runs/47702572038) also passed on that head. The ops fixture therefore ran in PostgreSQL CI; it was not inferred from the local pg-mem skip. No independent review was submitted. The follow-up evidence commit is documentation-only; the latest PR head and its checks are tracked in the master execution ledger.
## December 7 — queue/tool latency and retry metrics

Source commit efab17770f96b25d4fde4f9fcb409d98c1e6c3fa extends the private /ops snapshot with 24-hour p95 queue latency and tool latency, their sample counts, and retry attempts. Queue samples use each recently admitted run's first run.status=running event; tool samples use recorded agent_run_steps.duration_ms; retries sum attempt_count - 1 for runs updated in the window. Values contain no owner, run, workspace or tool labels. The implementation uses existing tables and adds no migration; the runbook now documents definitions and the zero-sample case.

The PostgreSQL integration fixture now creates a retry takeover, a run with a 10-second queue delay and a completed synthetic tool step. It asserts the queue/tool sample counts, p95 values and retry counter, in addition to the existing expired-lease and over-budget counters, and confirms private fixture values remain absent from /ops output.

Local typecheck/build, focused observability file (6 passed, 1 PostgreSQL-only skip) and diff check passed. On PR #75 source head efab17770f96b25d4fde4f9fcb409d98c1e6c3fa, the first Backend CI attempt reported one timing failure in the existing Chat stop test (10 ms cancellation assertion); the new PostgreSQL ops snapshot passed. Rerun job 146258938317 then passed all 715 tests with 0 failures and 0 skips on PostgreSQL 16. Compose smoke run 47704847118 and Git workflow run 47704903985 passed. The latest evidence-only head and final exact-head checks are recorded in the master execution ledger. PR remains Draft with no independent review; 17T-87 remains In Progress.
