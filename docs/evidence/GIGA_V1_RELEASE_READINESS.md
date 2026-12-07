# Giga V1 release readiness

## Latest owner authorization and DigitalOcean preflight

`curl` preflight on the verified hostname: `/login` HTTP 200 and `/health` HTTP 200, both TLS verification result 0. No authenticated or provider smoke was run, and no deployed SHA was established.

On 2026-12-07 the owner authorized deployment after completion without a further routine human approval request. Do not repeatedly request deploy permission. Historical approval-pending entries below are superseded for ordinary deployment; platform branch protection and separate migration/data safety, credentials, provider spend and sandbox conditions remain.

Connected DigitalOcean inventory confirms active Droplet `gigachat-academic-sgp1` (`624799043`, `sgp1`), public `68.183.187.12`; no App Platform apps. Public HTTPS responds with Nginx redirect to `https://gigachat.44b7bb0c.sslip.io/`. SSH port 22 timed out with the existing key and strict known-host checks. Existing live application revision and backup/rollback readiness have not been verified, and the new release has not been deployed. Preserve the host and existing data while completing Real-only and UI acceptance.

> Latest amendment: **Real API-only production**. The [Real-only directive](../engineering/GIGA_V1_REAL_ONLY_DIRECTIVE.md) supersedes Demo allowances in the historical matrix below. #70/#76 Demo changes are deferred, while any useful Real-state copy must be reviewed separately. 17T-95 runtime cleanup and full browser UI acceptance are required release blockers. No production fixture fallback is permitted. The final capability matrix must contain Real or Disabled only; test mocks remain isolated.

Status: **NOT READY / NO RELEASE SIGN-OFF**. Owner feature freeze directive received 2026-12-07 Asia/Bangkok. Product feature freeze does not freeze the DRAFT API contract.

## Verified checkpoint

Main `7c636de7d70d48b1b589a5b2356b3b62f48b98ba`; prior master head `2e1b6ca641311325ebc26cd68e1e3a2fd9ec1cbb`. GitHub has 11 open PRs. Every PR below has zero submitted reviews and is individually GitHub-mergeable when rechecked. Mergeability is not acceptance. No local Git tags were found; remote release/version history still requires verification before choosing a release tag.

## PR disposition

| PR | Proposed V1 decision | Exact head | Required gate |
|---|---|---|---|
| #61 | REQUIRED: runtime dependencies | d1e920ab7160dfedb2c41b8b031757e8a7cb56f0 | Human review; reconcile 46-commit main divergence; rerun audits/regression |
| #62 | REQUIRED: Settings | 4c1dce934bab58188ad3e8de31104a4d797f6dd3 | Human review and Real desktop/mobile acceptance |
| #68 | OPTIONAL: durable snapshots/files | 02c63d8734ba99ec8bb6acd8a01f3c4ca6c68b35 | Include only if needed; migration 025/storage/security review |
| #69 | OPTIONAL: external-effect approvals | 8cf7f0a66949e7a1402ff57b200d8191df9c4c3e | Prefer exclusion with effects disabled; migration 026/contract review if included |
| #70 | OPTIONAL: Demo approval/Stop UX | 3b57b90499b7e8df213d3df3d2ac6aa6d7ae7f5c | Human review; no implicit activation of pending Real mutations |
| #71 | DEFERRED v1.1+: Memory CRUD | 9b4e94d681a245ba1ab38e74102babe7574da7c4 | Preserve branch; exclude candidate migrations 027–029 from V1 |
| #72 | REQUIRED: routing/recovery | c0c71f083722f0b29ac77e8984761eff37d5506b | Human review, deployed deep-link/session acceptance |
| #73 | REQUIRED: execution documentation | 2e1b6ca641311325ebc26cd68e1e3a2fd9ec1cbb | Current freeze checkpoint and peer review |
| #74 | REQUIRED: frontend regression | 3b5400d6ff4e8d926c23bdcd20357258471fb1db | Investigate intermittent finalization test; human review |
| #75 | REQUIRED: observability candidate | 1074b69940e683a85d4ac8e055892064929f472c | Human review; basic release monitoring only; advanced operator actions deferred |
| #76 | OPTIONAL: Demo artifact gallery | d36f78956ac6152753e58ea4fb1ab4ee41f6e988 | Human review and missing desktop/mobile evidence; no Real downloads |

All required/optional integration is **BLOCKED BY HUMAN REVIEW**. No independent reviewer is invented. Existing branch CI results are retained in the ledger but do not prove a combined candidate. Proposed minimum integration order: #61, #62, #72, #74, #75, #73, with compatibility checks after each reviewed integration. No production migrations are authorized by this ordering.

## Capability and acceptance matrix

| Feature | Candidate behavior | Evidence / security state | Remaining limitation | Release decision |
|---|---|---|---|---|
| Auth/session/recovery | Real + explicit Demo | Existing tests; #62/#72 candidates | Combined A/B tenant, expiry, cookies/CSRF browser acceptance | Required, pending |
| Chat/history/stream/Stop/Retry/Regenerate/reasoning | Real + explicit Demo | Existing routes/UI and tests | Chat finalization full-suite failure needs diagnosis; integrated browser/live-provider acceptance | Required, pending |
| Safe Markdown/copy/sidebar | Existing UI | SafeMarkdown, MessageBubble, ConversationSidebar already in main | Audit 17T-51/52 gaps; no duplicate implementation | Required, pending |
| Provider/BYOK/quota/budget | Real server authority | Existing backend; Settings #62 | Migration 021/022 adoption, reconciliation and budget approval evidence | Required, pending |
| Skills/personalization | Existing management | Existing UI/API and Chat skill controls | Audit 17T-59 discoverability; accessible flows | Required, pending |
| Agent control plane | Real where reviewed, otherwise unavailable | Existing workspace/history/thread/timeline/files/diff/verification/cancel | Capability and integration acceptance; snapshots optional | Limited scope, pending |
| Agent Demo | Clearly labeled fixtures | Existing UI; optional #70/#76 | No claim of real sandbox/artifact success | Included as Demo |
| Public Cloud Execute | Disabled | 17T-70 human GO absent | Live isolation evidence is mandatory for future enablement | Excluded from V1 |
| Memory/Plugins/upload/import/preview proxy | Disabled/unavailable | Preserved candidates only | 17T-81/82/83/84/85/79/58/86/73/75 expansions deferred v1.1+ | Excluded |
| Existing hosting/Postgres/Compose/Nginx/TLS | Existing infrastructure only | Prior runbooks/evidence; not freshly verified here | Exact deployed SHA, fresh off-host backup, restore, rollback and final approval | Required, pending |

## Linear scope classification

- V1 RELEASE BLOCKER / stabilization: 17T-94, 60, 61, 51, 52, 59, essential 63, release-relevant 88. Inspect implementation before declaring missing functionality.
- V1 ACCEPTANCE: 17T-43, 65, 67, 89 (release subset), 90; infrastructure acceptance 13/14; contract/skills review 8/15. Original criteria remain intact; propose amendments for owner confirmation before closing broader issues.
- IMPLEMENTED / REVIEW REQUIRED: 17T-74, 78, 56, 57, 81 and existing open PRs. This label does not make all of them V1 requirements.
- DEFERRED v1.1+: 17T-81/82/83/84/85/79/58/86/73, substantial 75 artifact packaging, advanced 87 operator actions and 66 optimization absent a demonstrated release blocker. Preserve work and official issue criteria; do not mark Done.
- HUMAN APPROVAL REQUIRED: 17T-70 activation, all merges, contract freeze, production migration/credentials/budget/provider spend and release sign-off. 17T-70 is not a blocker to shipping Chat with Execute disabled.

## Consolidated deployment approval package — incomplete

| Required item | Verified value / outstanding evidence |
|---|---|
| Exact release commit/version | UNASSIGNED: no integrated RC or stable tag yet |
| Existing target topology/deployed SHA | NOT freshly verified; discover from existing runbooks and approved host |
| Production migration plan | NOT approved; inspect actual applied registry incl. 021/022; preserve already applied migrations |
| Provider quota/budget | NOT approved for spend/seed; reconcile historical usage first |
| Fresh off-host backup and restore rehearsal | NOT verified for release candidate |
| Rollback artifact/runbook rehearsal | NOT verified for release candidate |
| Final combined CI/PostgreSQL/Compose/audits | NOT RUN: integrated revision does not exist |
| Desktop/mobile A/B tenant browser acceptance | NOT RUN on final candidate; CUA unavailable in prior attempt |
| Human review and release approval | ABSENT; request only when concrete package is complete |

No production deployment, migration, budget seed, credentials change, provider call, cloud purchase, sandbox allocation or GitHub Release is authorized by this incomplete package. Continue safe stabilization and evidence work.

## Integrated candidate verification — 2026-12-07

PR #80 source head `0fe92c7be4e5abd26cb13c501450f34a26ee55cf` is verified on its own branch, not inferred from constituent PRs. Local frontend: 521/521, typecheck/build (88 modules), bundle security passed. Clean API/web npm installs reported zero known vulnerabilities. API typecheck/build passed locally. Local pg-mem full run did NOT pass: 664 tests, 576 pass, 27 fail, 27 cancelled, 34 skipped, including unsupported migration/index/provenance behavior; this is not PostgreSQL acceptance.

Exact-source CI: Frontend 47741002940 SUCCESS; Backend 47741002822 SUCCESS, 715/715 against PostgreSQL 16.16 with zero skipped/cancelled/failures; Git workflow 47741002910 SUCCESS; Compose 47741002901 SUCCESS. Compose artifact records testedCommit 0fe92c7, 18 base checks PASS, Node 22.23.4 / PostgreSQL 16.15 / Chrome 158, zero live provider calls. Checks include auth/CSRF, persistence, roles, restore, fail-closed startup, browser/SSE/Skills/BYOK and fixture rollback. Do not turn this into live-provider or production acceptance.

See [rollout packet](GIGA_V1_DIGITALOCEAN_ROLLOUT.md) for exact migration 020–024 hashes, maintenance, separate budget approval and retained-copy rollback. Production metadata only establishes lower bounds: 8 retained/started Gemini generations, 7 completed/1 stopped, input357/output2036 and one missing output-usage value. No complete billing/attempt reconciliation is available. Old image cannot simply be rolled back against schema022's streaming trigger; no trigger bypass is proposed. Human review, migration/recovery GO, Gemini reconciliation/budget/live-call GO and final deployed acceptance remain open. Ordinary deployment is already authorized; do not ask again for that general permission.

Any evidence-only commit following this source needs its new-head CI status recorded before final deployment. No production application replacement or migration was performed.
