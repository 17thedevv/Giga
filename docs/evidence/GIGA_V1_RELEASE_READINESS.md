# Giga V1 release readiness

> **Current governance checkpoint, 2026-12-07:** PR #80 is merged at `da900072fa84ecf977ecbaa6acaa9fe805551203`, with exact-head checks green and the owner-authorized scoped emergency exception recorded in the rollout packet. Proposed [ADR-012](../decisions/ADR-012-single-maintainer-governance.md) still needs one-time independent ratification before the new routine PR policy takes effect. This ratification is separate from the already authorized PR #80 limited release and does not block that release. Production deployment and deployed acceptance remain unverified.

> Current owner decision supersedes older approval-pending statements below: AI-assisted review/automation/owner acceptance is authorized via the documented emergency exception, **not independent human approval**. Owner-reviewed P1 source `8f935e90e74781a4a7eaa8ebbfe3cacd726f98ff` has all four exact-head CI workflows green. Migrations020–024, maintenance/backup and retained-copy rollback are GO in the [single packet](GIGA_V1_DIGITALOCEAN_ROLLOUT.md). Academic window is 2026-12-07T05:00Z–2026-12-14T05:00Z, backup retention through 2027-01-31T16:59Z; same USD20 total including prior consumption. Platform-funded Gemini may remain unavailable with no seed/live calls; safe BYOK is preserved. Final integrated/deployed verification remains open. This is a limited synthetic-data academic release, not customer production or a full live-AI signoff.

## Latest owner authorization and DigitalOcean preflight

`curl` preflight on the verified hostname: `/login` HTTP 200 and `/health` HTTP 200, both TLS verification result 0. No authenticated or provider smoke was run, and no deployed SHA was established.

On 2026-12-07 the owner authorized deployment after completion without a further routine human approval request. Do not repeatedly request deploy permission. Historical approval-pending entries below are superseded for ordinary deployment; platform branch protection and separate migration/data safety, credentials, provider spend and sandbox conditions remain.

Connected DigitalOcean inventory confirms active Droplet `gigachat-academic-sgp1` (`624799043`, `sgp1`), public `68.183.187.12`; no App Platform apps. SSH access was restored with a verified operator-only allowlist entry. Previous image, schema 001–019 and encrypted backup/disposable restore are recorded in the [single rollout approval packet](GIGA_V1_DIGITALOCEAN_ROLLOUT.md). The new release has not been deployed. Preserve the host and existing data through the remaining review, migration/recovery and budget gates.

> Latest amendment: **Real API-only production**. The [Real-only directive](../engineering/GIGA_V1_REAL_ONLY_DIRECTIVE.md) supersedes Demo allowances in the historical matrix below. #70/#76 Demo changes are deferred, while any useful Real-state copy must be reviewed separately. 17T-95 runtime cleanup and full browser UI acceptance are required release blockers. No production fixture fallback is permitted. The final capability matrix must contain Real or Disabled only; test mocks remain isolated.

Status: **NOT READY / NO RELEASE SIGN-OFF**. Owner feature freeze directive received 2026-12-07 Asia/Bangkok. Product feature freeze does not freeze the DRAFT API contract.

## Current candidate and historical PR disposition

Latest fetched main: `da10c42456a04677e7d42366a363748050b72b73` (academic PR #79 only). PR #80 is the integrated V1 candidate; its first-send P1 remediation and tests are detailed in [integration evidence](17T-67-v1-integration.md). Review 6215538983 is technical feedback, not independent approval. Exact new-head CI and independent re-review are required. No stable release tag is assigned. The table below preserves earlier source disposition; required source is already integrated where listed in the integration receipt.

## PR disposition

| PR | Proposed V1 decision | Exact head | Required gate |
|---|---|---|---|
| #61 | REQUIRED: runtime dependencies | d1e920ab7160dfedb2c41b8b031757e8a7cb56f0 | Human review; reconcile 46-commit main divergence; rerun audits/regression |
| #62 | REQUIRED: Settings | 4c1dce934bab58188ad3e8de31104a4d797f6dd3 | Human review and Real desktop/mobile acceptance |
| #68 | DEFERRED: durable snapshots/files | 02c63d8734ba99ec8bb6acd8a01f3c4ca6c68b35 | Excluded from V1; no migration 025 |
| #69 | DEFERRED: external-effect approvals | 8cf7f0a66949e7a1402ff57b200d8191df9c4c3e | Excluded; effects disabled, no migration 026 |
| #70 | DEFERRED: Demo approval/Stop UX | 3b57b90499b7e8df213d3df3d2ac6aa6d7ae7f5c | Excluded from Real-only V1 |
| #71 | DEFERRED v1.1+: Memory CRUD | 9b4e94d681a245ba1ab38e74102babe7574da7c4 | Preserve branch; exclude candidate migrations 027–029 from V1 |
| #72 | REQUIRED: routing/recovery | c0c71f083722f0b29ac77e8984761eff37d5506b | Human review, deployed deep-link/session acceptance |
| #73 | REQUIRED: execution documentation | 2e1b6ca641311325ebc26cd68e1e3a2fd9ec1cbb | Current freeze checkpoint and peer review |
| #74 | REQUIRED: frontend regression | 3b5400d6ff4e8d926c23bdcd20357258471fb1db | Investigate intermittent finalization test; human review |
| #75 | REQUIRED: observability candidate | 1074b69940e683a85d4ac8e055892064929f472c | Human review; basic release monitoring only; advanced operator actions deferred |
| #76 | DEFERRED: Demo artifact gallery | d36f78956ac6152753e58ea4fb1ab4ee41f6e988 | Excluded from Real-only V1 |

Required source has been integrated in PR #80 for one exact revision and review. Do not separately merge constituent PRs. Independent review is still required; source-branch checks do not replace new-head integrated CI. Production migrations require their separate GO.

## Capability and acceptance matrix

| Feature | Candidate behavior | Evidence / security state | Remaining limitation | Release decision |
|---|---|---|---|---|
| Auth/session/recovery | Real | Real-only candidate, session-fencing tests | Final deployed A/B tenant, expiry, cookies/CSRF browser acceptance | Required, pending |
| Chat/history/stream/Stop/Retry/Regenerate/reasoning | Real | Full-App first-send/refresh regression; 526/526 local web tests | Exact remediated-head CI/re-review and deployed/live-provider acceptance | Required, pending |
| Safe Markdown/copy/sidebar | Existing UI | SafeMarkdown, MessageBubble, ConversationSidebar already in main | Audit 17T-51/52 gaps; no duplicate implementation | Required, pending |
| Provider/BYOK/quota/budget | Real server authority | Existing backend; Settings #62 | Migration 021/022 adoption, reconciliation and budget approval evidence | Required, pending |
| Skills/personalization | Existing management | Existing UI/API and Chat skill controls | Audit 17T-59 discoverability; accessible flows | Required, pending |
| Agent control plane | Real reads, mutations disabled unless server capability permits | Existing workspace/history/thread/timeline/files/diff/verification/cancel | runExecution/ask/plan/execute/cloudRuntime remain disabled; final deployed checks pending | Limited scope, pending |
| Agent Demo | Disabled / excluded | Fixtures isolated under tests | No production fixture fallback or simulated execution | Excluded from V1 |
| Public Cloud Execute | Disabled | 17T-70 human GO absent | Live isolation evidence is mandatory for future enablement | Excluded from V1 |
| Memory/Plugins/upload/import/preview proxy | Disabled/unavailable | Preserved candidates only | 17T-81/82/83/84/85/79/58/86/73/75 expansions deferred v1.1+ | Excluded |
| Existing hosting/Postgres/Compose/Nginx/TLS | Existing infrastructure only | Prior runbooks/evidence; not freshly verified here | Exact deployed SHA, fresh off-host backup, restore, rollback and final approval | Required, pending |

## Linear scope classification

- V1 RELEASE BLOCKER / stabilization: 17T-94, 60, 61, 51, 52, 59, essential 63, release-relevant 88. Inspect implementation before declaring missing functionality.
- V1 ACCEPTANCE: 17T-43, 65, 67, 89 (release subset), 90; infrastructure acceptance 13/14; contract/skills review 8/15. Original criteria remain intact; propose amendments for owner confirmation before closing broader issues.
- IMPLEMENTED / REVIEW REQUIRED: 17T-74, 78, 56, 57, 81 and existing open PRs. This label does not make all of them V1 requirements.
- DEFERRED v1.1+: 17T-81/82/83/84/85/79/58/86/73, substantial 75 artifact packaging, advanced 87 operator actions and 66 optimization absent a demonstrated release blocker. Preserve work and official issue criteria; do not mark Done.
- HUMAN APPROVAL REQUIRED: 17T-70 activation, all merges, contract freeze, production migration/credentials/budget/provider spend and release sign-off. 17T-70 is not a blocker to shipping Chat with Execute disabled.

## Deployment gates — single approval packet

| Required item | Verified value / outstanding evidence |
|---|---|
| Exact release commit/version | PR #80 remediation; exact published SHA/CI receipt on PR and Linear 17T-67; stable tag unassigned |
| Existing target topology/deployed SHA | Previous image identity and schema 001–019 verified in rollout packet; no replacement yet |
| Production migration plan | Exact 020–024 hashes and retained-copy rollback prepared in rollout packet; separate GO absent |
| Provider quota/budget | NOT approved for spend/seed; reconcile historical usage first |
| Fresh off-host backup and restore rehearsal | Verified encrypted backup/decryption/disposable restore; refresh under write pause at cutover |
| Rollback artifact/runbook rehearsal | Old image retained; restore rehearsal passed; production retained-copy switch not executed |
| Final combined CI/PostgreSQL/Compose/audits | Prior head 434b43e all green; P1 remediation requires new-head CI |
| Desktop/mobile A/B tenant browser acceptance | Local responsive evidence exists; final deployed/zoom acceptance still open |
| Independent review | Technical feedback exists; independent exact-head approval absent |

Use only [GIGA_V1_DIGITALOCEAN_ROLLOUT.md](GIGA_V1_DIGITALOCEAN_ROLLOUT.md) for consolidated migration/recovery/budget approval. Ordinary deployment is already authorized. When independent review and outstanding separate approvals are satisfied, execute that runbook immediately; this matrix grants no migration, budget seed, paid call, credential change or live Execute permission.

## Integrated candidate verification — 2026-12-07

PR #80 source head `0fe92c7be4e5abd26cb13c501450f34a26ee55cf` is verified on its own branch, not inferred from constituent PRs. Local frontend: 521/521, typecheck/build (88 modules), bundle security passed. Clean API/web npm installs reported zero known vulnerabilities. API typecheck/build passed locally. Local pg-mem full run did NOT pass: 664 tests, 576 pass, 27 fail, 27 cancelled, 34 skipped, including unsupported migration/index/provenance behavior; this is not PostgreSQL acceptance.

Exact-source CI: Frontend 47741002940 SUCCESS; Backend 47741002822 SUCCESS, 715/715 against PostgreSQL 16.16 with zero skipped/cancelled/failures; Git workflow 47741002910 SUCCESS; Compose 47741002901 SUCCESS. Compose artifact records testedCommit 0fe92c7, 18 base checks PASS, Node 22.23.4 / PostgreSQL 16.15 / Chrome 158, zero live provider calls. Checks include auth/CSRF, persistence, roles, restore, fail-closed startup, browser/SSE/Skills/BYOK and fixture rollback. Do not turn this into live-provider or production acceptance.

See [rollout packet](GIGA_V1_DIGITALOCEAN_ROLLOUT.md) for exact migration 020–024 hashes, maintenance, separate budget approval and retained-copy rollback. Production metadata only establishes lower bounds: 8 retained/started Gemini generations, 7 completed/1 stopped, input357/output2036 and one missing output-usage value. No complete billing/attempt reconciliation is available. Old image cannot simply be rolled back against schema022's streaming trigger; no trigger bypass is proposed. Human review, migration/recovery GO, Gemini reconciliation/budget/live-call GO and final deployed acceptance remain open. Ordinary deployment is already authorized; do not ask again for that general permission.

Any evidence-only commit following this source needs its new-head CI status recorded before final deployment. No production application replacement or migration was performed.
