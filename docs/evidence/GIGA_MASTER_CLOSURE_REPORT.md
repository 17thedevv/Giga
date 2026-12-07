# GIGA MASTER CLOSURE REPORT

## Superseding deployment and package checkpoint — 2026-12-07 13:29 Asia/Bangkok

PR #80 is merged at `da900072fa84ecf977ecbaa6acaa9fe805551203`; the authorized limited academic demo is running on the existing Droplet. Read-only SSH with the configured strict-host-key ED25519 identity succeeded; public HTTPS `/login` returned 200 with TLS verification, and API/Nginx/PostgreSQL containers reported healthy. The expiry timer is active for 2026-12-14 05:00 UTC. See the [rollout packet](GIGA_V1_DIGITALOCEAN_ROLLOUT.md) and [current deployment evidence](17T-67/v1-deployment/ACADEMIC_SUBMISSION_EVIDENCE.md).

The private academic ZIP has since been refreshed to add the full 22-slide spoken script (DOCX/PDF/Markdown; 8:40 target): 42 entries, 41 checksum matches, zero credential/private-key/database-backup artifacts, SHA-256 `33e8e73c462f0f7c1052c83728e24846766ebcffe0849ca66d29270afad11676`. Gemini Platform Key remains disabled pending complete usage reconciliation; no live AI acceptance is claimed. The package contains student identities only in private local files, not Git. PR #81 remains Draft; broader 17T-67 acceptance and review gates remain open. The historical entries below describe their original checkpoints.

> Deployment milestone2026-12-07: PR#80 squash-merged into`da900072fa84ecf977ecbaa6acaa9fe805551203` under the recorded owner exception, no independent human approval claim. Exact final main CI green; new image actually running healthy, migrations020–024 applied, original DB retained, encrypted off-host backup/restore and retained-copy old-image API rehearsal PASS. Actual deployed HTTPS/auth/persistence/Settings/Skills/Agent-disabled desktop/mobile checks PASS;11 screenshots. Platform budget uninitialized/dispatch blocked,0 provider attempts, no liveAI/BYOK acceptance. Public reopened2026-12-07T05:00:04Z; this is a limited synthetic-data academic deployment, not full GigaChat or customer production. [Single packet](GIGA_V1_DIGITALOCEAN_ROLLOUT.md) contains actual receipt; [master ledger](../engineering/GIGA_MASTER_EXECUTION.md) contains continuation and expiry controls. Older NOT READY states below are historical.

> Latest checkpoint, 2026-12-07: PR #80 P1 first-send route remount reproduced and fixed locally; full production App regression, cancellation and boundary recovery coverage added. Focused 51/51, full web 526/526, typecheck/build/bundle security pass. New-head CI/Compose and independent re-review remain required. Latest fetched main `da10c42456a04677e7d42366a363748050b72b73` includes academic PR #79 only. No production replacement/migration/seed/provider call; ordinary deployment is authorized, with separate migration/recovery and reconciled budget inputs still pending in the [single rollout packet](GIGA_V1_DIGITALOCEAN_ROLLOUT.md). Current source/test details and continuation instructions are in [master ledger](../engineering/GIGA_MASTER_EXECUTION.md) and [integration evidence](17T-67-v1-integration.md). Older state descriptions below are historical; no release sign-off or issue closure is claimed.

Current recovery: Draft #77 / `docs/17t-7-v1-release-checkpoint` supersedes closed, unmerged #73. Real-only auth milestone is Draft #78 at `58986717bf70236cee7e7e12ea8adf043831b44b`, stacked on Settings #62; local full suite 529/529 passed. Remaining application runtime cleanup and real browser UI acceptance remain open. This is partial implementation, not a complete Real-only release.

> **Latest V1 scope: Real API-only**, per [owner amendment](../engineering/GIGA_V1_REAL_ONLY_DIRECTIVE.md). User-facing Demo/Mock is excluded. Cleanup/UI release blocker 17T-95 is in progress on a branch based on Settings PR #62; no production-only cleanup or visual acceptance is yet complete. PR #70/#76 Demo functionality is preserved for future scope. Release remains NOT READY.

> **V1 feature freeze active, 2026-12-07. Release NOT READY.** Owner scope supersedes the historical backlog/next-task entries below. [Release readiness matrix](GIGA_V1_RELEASE_READINESS.md) records included/deferred work and remaining gates. T58 work is preserved without further implementation. No stable tag, deployment or release is claimed.

Status: **PARTIAL — PROJECT NOT CLOSED**. Last verified 2026-12-07 01:53 Asia/Bangkok.

## Recovery

[Execution ledger](../engineering/GIGA_MASTER_EXECUTION.md) and [reconstructed instructions](../engineering/GIGA_MASTER_PROMPT.md) are canonical for this continuation. The user confirmed the ledger had never been created. Recovery used live GitHub/Linear, actual Git refs/worktrees and existing evidence; old chat summaries are historical context.

Verified main: `efd9cfd7bfa82bbd7539f8a0ae986a90075ac4f7`. Main contains the merged change-review and Giga Key PRs; their implementation was retained. Project query returned 88 issues without pagination remaining, including 38 outstanding. No official statuses were changed.

## Delivered milestones

| Workstream | Delivery and evidence | Remaining gate |
|---|---|---|
| Runtime advisories | [PR #61](https://github.com/17thedevv/Giga/pull/61), code `5e15da439298aacc8154486491fa6aef9e1ad100`: cross-spawn 7.1.1 and minimatch 11.0.10; tar 8.0.2 retained. Both audits zero; local typecheck/build and 85/85 simulated sandbox tests PASS. [Node 22/PostgreSQL CI](https://github.com/17thedevv/Giga/actions/runs/47492706278) and [Compose CI](https://github.com/17thedevv/Giga/actions/runs/47492706402) PASS on that code head. | Independent human review and explicit merge/release authorization. |
| Settings continuation | [Draft PR #62](https://github.com/17thedevv/Giga/pull/62): existing account/provider/usage work retained; stale Chat history responses fenced after unmount. Deterministic delayed-response regression added; Windows full suite 507/507 PASS. Login reset now happens before paint. Final Linux frontend, Compose and Git checks PASS on 0a94b3c. | Browser/deployed acceptance and independent human review remain. Earlier 557989c CI failure is preserved below. |
| Observability integration audit | [PR #53](https://github.com/17thedevv/Giga/pull/53): verified its former stack base merged and patch delta matched main. Retargeted to main without branch rewrite. | Eight real conflict paths; no resolution attempted. Existing core CI is not full acceptance or merged-integration proof. Durable audit/operator controls and runtime dependencies still outstanding. |
| Master bootstrap | Three master files in [Draft PR #63](https://github.com/17thedevv/Giga/pull/63), branch `docs/17t-7-master-execution-bootstrap`, based on verified main, separate from implementation. | Review; full Phase 0 code/evidence audit remains incomplete. All 38 outstanding issue comment threads were retrieved without next pages. |

## Limits and preserved state

Six pre-existing uncommitted web files on the primary `feat/17t-80-agent-llm-decider` checkout were left untouched. Task work used isolated worktrees. No branch reset, force push, destructive cleanup, default-branch push, merge, production write, provider call, paid provisioning, live sandbox, migration 021/022 or budget initialization occurred.

No fresh live isolation, cloud cost, backup, production migration or deployed-browser acceptance was claimed. Earlier reports of paused Chat/backup recovery are historical and were not revalidated here. The development-only web ws advisory and existing React act warnings remain documented; runtime audit cleanliness does not imply development audit cleanliness.

## Next executable actions

Final Settings code head `0a94b3c0aa3ae91ae6859d84ea4348ce52fddf93` passed [Linux frontend](https://github.com/17thedevv/Giga/actions/runs/47493506595), [Compose](https://github.com/17thedevv/Giga/actions/runs/47493506600) and Git conventions. It remains Draft for human/browser acceptance; the failed run above is retained as history.

Agent evidence UI continuation was published in [Draft PR #64](https://github.com/17thedevv/Giga/pull/64), code `e6fd134be03525ff24eb6aa0888e406d664b73f8`. A new failing regression demonstrated quoted JSON private-metadata leakage; after remediation 118 focused and 494 full local web tests PASS, alongside typecheck/build/bundle checks. [Linux frontend CI](https://github.com/17thedevv/Giga/actions/runs/47494012320) and Git conventions PASS; [Compose CI](https://github.com/17thedevv/Giga/actions/runs/47494012332) also PASS on the same head. Existing implementation was retained, with no live provider or pagination capability enabled.

Security PR final documentation head `d1e920ab7160dfedb2c41b8b031757e8a7cb56f0` also passed [backend](https://github.com/17thedevv/Giga/actions/runs/47493731956) and [Compose](https://github.com/17thedevv/Giga/actions/runs/47493731935). Master files are published in [Draft PR #63](https://github.com/17thedevv/Giga/pull/63), initial commit `fa26365c2b64b611eb7ded8b8f1ef09ef69c1de9`.

All three active code PRs now have successful final-head CI; keep their human/browser gates open. Resolve observability conflicts only through the documented coordination gate. Then continue unblocked Agent step-history work: the current internal repository method exposes arguments/results and lacks bounded pagination/provenance, so it is unsafe to wire directly to HTTP. Preserve DRAFT review and freshness constraints. Do not mark the 38 outstanding tasks complete from these milestones.

## Continuation milestone — 15:05 Asia/Bangkok

17T-77 is implemented in Draft PR #65 at `b84f14825b52c661e954cf13ef27a3e6b712f1cb`. Dedicated local PostgreSQL 18 full suite passed 700/700 with zero skips, plus API typecheck/build, web typecheck and Git policy checks. Exact-head CI and frontend/browser integration are pending. Snapshot provenance remains null; DRAFT review and all live/runtime/production gates remain open. Per-file PR #53 remediation is explicitly authorized by the user but not yet completed. Project closure remains PARTIAL.

## Backend CI and conflict remediation milestone

PR #65 at `b84f148` now passes Node 22/PostgreSQL 16 backend, frontend, Compose and Git CI. PR #53 is mergeable at `9db34e6`; net changes reconcile evidence/CI triggers because the core code is already on main. Local 688/688 PostgreSQL and 19/19 infra cases pass; final-head backend/Compose CI pending. Candidate frontend integration is isolated, defaults disabled, and has 18 focused tests passing; full-suite/browser acceptance is in progress. Full project closure and human review remain open.

## Latest verified milestone — 2026-12-06

PR #53 final `9db34e6` backend/Compose/Git CI all SUCCESS. Draft [PR #66](https://github.com/17thedevv/Giga/pull/66) at `6b4d883ea6ca8f09f9ee2087beeeeeea0fbe76d9` publishes the explicitly authorized stacked panel/backend integration. Full web 502/502, final focused 18/18, typecheck/build/bundle security PASS. Real PostgreSQL/Hono/Chrome desktop and mobile rehearsal passed with final exit 0, including bounded pagination, cross-owner denial clearing PASS, reload recovery, safe drawer and no horizontal overflow/private output. [Synthetic screenshots and reproducible evidence](https://github.com/17thedevv/Giga/blob/test/17t-55-step-history-integration/docs/evidence/17t-55-integration/README.md) distinguish component rehearsal from deployed acceptance. Earlier harness failures are documented. PR #66 CI pending; production pagination remains OFF. No provider/sandbox execution, human approval, production migration, merge or release is inferred. Project closure remains PARTIAL; next dependency audit is durable cancellation/fencing before implementing missing behavior.

PR #66 now has final-head frontend/Compose/Git SUCCESS. Missing cancellation behavior is being implemented separately on `feat/17t-76-agent-cancel`, based on PR #65 (migration 024 after provenance 023). Fifteen focused PostgreSQL cases, API typecheck/build, web typecheck and Git/skill checks PASS; full regression pending. Internal cleanup/fence machinery is reused, public capability remains disabled, and stop acknowledgement never claims provider destruction. No issue closure or human sign-off is inferred.

## Published cancellation candidate

Draft [PR #67](https://github.com/17thedevv/Giga/pull/67) at `5802bb3ac4017014317645c2abc815a62be25447` contains the missing durable stop control plane and bounded reconciliation. Local PostgreSQL full suite 714/714 plus focused 15/15 PASS, zero skips; API typecheck/build, web typecheck and Git/skills checks PASS. Exact-head backend/Compose CI pending, Git conventions PASS. All candidate features remain disabled in discovery/application wiring, no real provider/sandbox/production calls, and human review/activation/acceptance remain open. Six original dirty files remain untouched. Full project remains PARTIAL. Next independent implementation is persisted snapshots/files API after inspecting the existing transient manifest adapters.

## Final-head CI result

PR #67 at `5802bb3ac4017014317645c2abc815a62be25447` has backend Node 22/PostgreSQL 16, Compose and Git SUCCESS. PR #66 at `6b4d883ea6ca8f09f9ee2087beeeeeea0fbe76d9` has frontend/Compose/Git SUCCESS; backend foundation PR #65 independently passed all its workflows. PR #53 conflict remediation has final-head backend/Compose/Git SUCCESS. Historical pending statements above are superseded. All remain subject to actual human review and applicable acceptance/activation gates. No production writes, main merge or official issue closure occurred. Checkpoint is published in master PR #63; next independent task is snapshot persistence, not reimplementation of validated step history/cancellation/panel work.

## Snapshot and approval candidates — 2026-12-07

Draft [PR #68](https://github.com/17thedevv/Giga/pull/68) now points to `02c63d8734ba99ec8bb6acd8a01f3c4ca6c68b35`. The docs head `9468b2a76789dc30861f53a8178296057f8f5ada` exposed a race in the existing Chat Stop test. The fixture now waits for the first provider delta before sending Stop. API typecheck and the focused PostgreSQL suite passed 14/14 with zero skips. GitHub [backend](https://github.com/17thedevv/Giga/actions/runs/47685709041), [frontend](https://github.com/17thedevv/Giga/actions/runs/47685709025) and [Git workflow](https://github.com/17thedevv/Giga/actions/runs/47685709060) passed. [Compose](https://github.com/17thedevv/Giga/actions/runs/47685709137) is pending at this checkpoint. No review submission was observed. Linear 17T-74 remains In Progress.

Project remains PARTIAL. The bounded approval candidate for 17T-78 is committed at `43bf3e3e06e35c1f77ccdb9993c58a45016f8ee2`. Local PostgreSQL verifies decision and cancellation behavior. Full API regression, PR review and contract approval remain open at this checkpoint. Public Cloud Execute and external approval discovery remain disabled.
### Delivery update

Final [Compose smoke](https://github.com/17thedevv/Giga/actions/runs/47685709137) on PR #68 also passed. All four workflows passed at `02c63d8734ba99ec8bb6acd8a01f3c4ca6c68b35`. The Draft remains subject to peer and security review.

Draft [PR #69](https://github.com/17thedevv/Giga/pull/69) publishes the 17T-78 implementation and [evidence](https://github.com/17thedevv/Giga/blob/feat/17t-78-agent-approvals/docs/evidence/17T-78-bounded-agent-approvals.md) at `8cf7f0a66949e7a1402ff57b200d8191df9c4c3e`. The final fresh PostgreSQL 18 run passed 726/726, zero skips. API typecheck/build, web typecheck and local Git workflow checks passed. Linear contains the PR and evidence links and remains In Progress. GitHub CI and independent peer/security review are pending.

## Agent UX milestone — 2026-12-07

PR #69 at `8cf7f0a66949e7a1402ff57b200d8191df9c4c3e` passed [backend](https://github.com/17thedevv/Giga/actions/runs/47686189459), [frontend](https://github.com/17thedevv/Giga/actions/runs/47686189490), [Compose](https://github.com/17thedevv/Giga/actions/runs/47686189600) and [Git workflow](https://github.com/17thedevv/Giga/actions/runs/47686189483). Neither PR #68 nor #69 had a review submission when checked.

Draft [PR #70](https://github.com/17thedevv/Giga/pull/70) on `feat/17t-56-agent-approvals-cancel-ui` at `3b57b90499b7e8df213d3df3d2ac6aa6d7ae7f5c` delivers demo decisions and explicit Real availability messages. Web 503/503, typecheck, build, bundle security and local Git validation passed. Chrome 1280×850 approval and 390×844 rejection passed, including keyboard focus restoration and no horizontal overflow. [Evidence and screenshots](https://github.com/17thedevv/Giga/blob/feat/17t-56-agent-approvals-cancel-ui/docs/evidence/17t-56-agent-actions/README.md). Linear 17T-56 is In Progress and linked. Real mutation acceptance depends on DTO review and capability approval. CI and peer review remain pending for this draft.

Next independent backend work is 17T-81 Memory consent and CRUD, with 17T-22 Done and no implementation branch found. Initial work will use local PostgreSQL and the DRAFT consent contract. Snapshots, artifacts, Real Agent actions and production approval gates remain open.

## Memory consent checkpoint — 2026-12-07

Draft [PR #71](https://github.com/17thedevv/Giga/pull/71) at `c541509cfbb3d1ed2c600e38655cde9d487373e4` delivers the first 17T-81 milestone: session-owner-scoped, disabled-by-default Memory consent settings with explicit auto-mode gating, consent revisions, CSRF/origin checks, no-store responses and restricted migration 027 privileges. This is not the full CRUD acceptance: item create/list/edit/delete/clear/suppression, capture, retrieval, embeddings, worker and UI behavior remain outstanding. [Evidence](https://github.com/17thedevv/Giga/blob/feat/17t-81-memory-consent-crud/docs/evidence/17T-81-memory-consent.md).

Local API typecheck/build passed; isolated PostgreSQL regression passed 720/720 with zero skips; disposable migration 025–027 coexistence and idempotent re-apply passed. Exact-head [Backend CI](https://github.com/17thedevv/Giga/actions/runs/47687559833), [Git workflow](https://github.com/17thedevv/Giga/actions/runs/47687559777) and [Compose smoke](https://github.com/17thedevv/Giga/actions/runs/47687559758) all passed. PR remains Draft, is mergeable, and independent review is pending. Linear issue 17T-81 remains In Progress.

PR #70 final-head frontend, Compose and Git workflows passed: [Frontend](https://github.com/17thedevv/Giga/actions/runs/47686888598), [Compose](https://github.com/17thedevv/Giga/actions/runs/47686888616), [Git workflow](https://github.com/17thedevv/Giga/actions/runs/47686888606). This supersedes the earlier pending-CI note; independent review remains pending. Project closure remains PARTIAL. Verified `origin/main` is `7c636de7d70d48b1b589a5b2356b3b62f48b98ba`; Linear project inventory is 88 issues: 55 Done, 10 In Progress, 1 In Review, 6 Todo and 16 Backlog. No review, production rollout, live sandbox GO or API freeze is inferred.

## Verified continuation — 2026-12-07

17T-81 consent and owner-scoped Memory CRUD candidate is published in Draft [PR #71](https://github.com/17thedevv/Giga/pull/71), branch `feat/17t-81-memory-consent-crud`, exact head `9b4e94d681a245ba1ab38e74102babe7574da7c4`. Local evidence passed API typecheck/build, PostgreSQL CRUD 10/10, DB safety 7/7 and full API regression 731/731 with zero skips. Exact-head Backend, Docker Compose and Git convention CI all passed. [Detailed evidence](17T-81-memory-consent.md).

The PR remains Draft with zero submitted reviews; Memory/API contracts remain DRAFT. Batch suppression clearing, HMAC key rotation/retention, browser acceptance and independent review remain open. No production key, migration, deploy, paid call, cloud resource or live sandbox was used. 17T-81 stays In Progress and project closure remains PARTIAL.

The 88-issue Linear inventory currently has 55 Done, 10 In Progress, 1 In Review, 6 Todo and 16 Backlog. Current open PRs are #71, #70, #69, #68, #62 and #61. 17T-74 has an existing implementation candidate in Draft PR #68 and is not being reimplemented. Next executable task is High-priority 17T-61: its dependencies 17T-50/48/49 are Done, and no branch/PR exists. Start it in an isolated worktree while preserving the six dirty files in the primary checkout.

## 17T-61 implementation and review gate — 2026-12-07

High-priority 17T-61 is In Progress and published in Draft [PR #72](https://github.com/17thedevv/Giga/pull/72), exact head `c0c71f083722f0b29ac77e8984761eff37d5506b` based on verified `main` `7c636de7d70d48b1b589a5b2356b3b62f48b98ba`. Local clean install, 509/509 web tests, typecheck, production build, zero-vulnerability npm audit, and Git conventions passed. Local Chrome Mock smoke passed deep-link refresh, root/default Chat, unknown-route 404 and Back/Forward.

Evidence at [17T-61 frontend routing](https://github.com/17thedevv/Giga/blob/feat/17t-61-frontend-navigation/docs/evidence/17T-61-frontend-routing.md) records that malformed percent-encoded URL handling is covered in component tests but was not browser-verified because both local Vite servers throw before serving the SPA. Deployed same-origin browser acceptance is not claimed. At the latest check, frontend/Compose CI was still in progress, Git conventions had passed, and no independent review had been submitted. The PR remains Draft; no merge or issue closure is inferred.

The current Linear inventory is 88 issues: 55 Done, 11 In Progress, 1 In Review, 5 Todo and 16 Backlog. The next executable high-priority task is 17T-60, whose dependencies 17T-93 and 17T-39 are Done. Continue from its existing worktree and PR #62 by checking exact head, CI, review and unmet browser criteria; do not reimplement accepted work. 17T-65 remains blocked by 17T-60/61/43 and its other dependencies. 17T-81 PR #71 remains Draft with no submitted review and cannot be merged yet.

## Verified continuation — 2026-12-07

17T-61 PR #72 exact-head frontend, Compose and Git CI passed at `c0c71f083722f0b29ac77e8984761eff37d5506b`; its Draft and review/browser gates remain. 17T-60 local Mock browser QA plus fresh web tests (507/507) and typecheck passed. Evidence-only head `8e8bd0e0c0dc881c8aac25b596a02b5f84cfe9b8` is on PR #62, returned to Draft, with exact-head CI not yet visible. PR #62 has zero reviews and a current-main conflict in `apps/web/src/styles/workspace.css`; it was not rebased or merged.

PR #68 / 17T-74 has all four final-head workflows green but no submitted review. PR #71 / 17T-81 includes the consent-gated item CRUD candidate and has Backend, Compose and Git workflows green at `9b4e94d681a245ba1ab38e74102babe7574da7c4`; no review is submitted, and suppression-history clearing remains a DRAFT-contract design question. 17T-87 is Done and 17T-94 is In Review. The verified 88-issue inventory is 55 Done, 11 In Progress, 1 In Review, 5 Todo and 16 Backlog.

Next implementation: 17T-43 frontend integration/regression tests. Its five dependencies (17T-33/38/39/40/42) are Done and no matching branch/worktree/PR was found. Start by auditing existing tests; use deterministic fixtures only. 17T-65 remains blocked by 17T-60/61/43 and its other dependencies. Project closure remains PARTIAL; no merge, production deployment, live provider/sandbox call or human approval is inferred.

## 17T-43 and current recovery status — 2026-12-07 03:53 Asia/Bangkok

The 17T-43 test-only candidate is published in Draft [PR #74](https://github.com/17thedevv/Giga/pull/74), exact head `cf8df56a1195654ccaa8c50e2d3f24a087ff3320`, based on verified main `7c636de7d70d48b1b589a5b2356b3b62f48b98ba`. Local focused/full frontend tests (2/2, 504/504 across 30 files), typecheck, build, production bundle security and diff check passed. Exact-head frontend and Git workflow CI passed; Compose remained in progress at this checkpoint. Independent peer review remains absent; no merge or Done transition is claimed. Evidence: [17T-43 frontend integration](https://github.com/17thedevv/Giga/blob/test/17t-43-frontend-integration/docs/evidence/17T-43-frontend-integration.md).

The live Linear inventory is 88 issues: 54 Done, 13 In Progress, 1 In Review, 4 Todo and 16 Backlog. Open PRs: #61, #62, #68–#74. All were without submitted reviews when checked. PR #62 retains a verified CSS merge conflict; #68/#69/#71 retain previously verified migration/source conflicts requiring coordination. The primary checkout's six user changes remain untouched.

17T-87 remains In Progress: its remaining acceptance includes local worker-loss/over-budget and latency/retry tests, approved audit/reporting design, idempotent operator actions, and separately gated live provider billing evidence. Existing 17T-87 branch has no diff against current main. Continue with a local, already-scoped test/instrumentation gap only; owner/API, live billing, Cloud, production, human review, and merge gates remain. Project closure remains PARTIAL.

### T43 exact-head follow-up — 2026-12-07 03:57 Asia/Bangkok

Evidence commit `3b5400d6ff4e8d926c23bdcd20357258471fb1db` on Draft PR #74 changes only the evidence document. The prior implementation head `cf8df56a1195654ccaa8c50e2d3f24a087ff3320` passed all three workflows; Git conventions passed on the new evidence head while frontend and Compose were still running. Keep the PR Draft until final-head CI and independent review are verified.

### 17T-87 exact-head follow-up — 2026-12-07

PR [#75](https://github.com/17thedevv/Giga/pull/75) adds test-only local operational coverage on branch `feat/17t-87-backend-operations`, exact head `e81b3eec7b22d5ad34f28270e996d334173d1110`, based on main `7c636de7d70d48b1b589a5b2356b3b62f48b98ba`. It tests aggregate expired-lease and over-budget counters through the existing repository/quota service and checks that prompts, owner IDs, worker IDs and lease tokens do not appear in `/ops` output. No API contract, migration, runtime, provider, Cloud or production behavior changed.

Local API typecheck/build passed; the focused observability file reports 6 passed, 0 failed, 1 skipped. The PostgreSQL-only scenario skipped because `TEST_DATABASE_URL` is unavailable locally. The full API suite reported 576 passed, 27 failed, 34 skipped; PostgreSQL-dependent suites lack their required test database and a pg-mem migration-order case reports a duplicate index. The source head `e81b3eec7b22d5ad34f28270e996d334173d1110` passed Backend CI 715/715 with 0 skips on PostgreSQL 16; Compose and Git workflow passed. Documentation-only PR head `77a0e3b727c77a5afc5a24fba550e36afee96a3b` then passed all three checks. Independent review is absent. Keep 17T-87 In Progress and PR #75 Draft. Other acceptance for audit/reporting design, operator actions, dedicated latency/retry metrics and live billing remains open or approval-gated; overall closure remains PARTIAL.

## Verified recovery checkpoint — 2026-12-07 05:06 Asia/Bangkok

**Repository:** verified `origin/main` `7c636de7d70d48b1b589a5b2356b3b62f48b98ba`. The primary checkout remains on `feat/17t-80-agent-llm-decider` at `cbfc2330b904ab427271268f08048c9355926458` with six pre-existing web edits untouched. Current project Linear count is 88: 54 Done, 13 In Progress, 1 In Review, 4 Todo and 16 Backlog.

**17T-60 / PR #62:** merged current main into `feat/17t-60-account-settings-shell`, preserving both Settings and Agent verification style blocks in the only CSS conflict. Merge commit `1419094452a6473a766ea8d8074f18bb1b805f57`; evidence commit/final head `4c1dce934bab58188ad3e8de31104a4d797f6dd3`. Local frontend suite passed 525/525 over 30 files; typecheck, build (93 modules), production bundle security and diff check passed. Exact final-head Frontend, Compose and Git workflow runs `47707577500`, `47707577477`, `47707577655` all passed. GitHub now reports mergeable. PR remains Draft with no submitted reviewer approval; exact viewport and deployed Real-mode criteria remain open. Issue remains In Progress.

**17T-87 / PR #75:** exact head `1074b69940e683a85d4ac8e055892064929f472c` passed Backend CI on PostgreSQL 16 (715 tests, no failures/skips), Compose and Git workflow. The tested local latency/retry metrics and privacy coverage are evidence-backed. Audit retention/operator action design and live billable reconciliation remain open or approval-gated; keep 17T-87 In Progress and PR Draft.

**PR #61 / 17T-94:** head `d1e920ab7160dfedb2c41b8b031757e8a7cb56f0` has successful prior Backend, Compose and Git checks and is GitHub-mergeable, but current-main comparison is diverged (3 ahead / 46 behind) and no review is submitted. It stays open/In Review pending an actual reviewer and current integration acceptance.

**PRs #68–#72:** each is open Draft, has zero submitted reviews and has green exact-head workflow evidence (Backend/Frontend/Compose/Git as applicable). PR #68/17T-74 prerequisites 17T-68 and 17T-71 are Done; the issue remains In Progress pending peer/security review. Linear 17T-78 and 17T-81 retain their review/contract gates.

**Migration integration risk:** PR #68 introduces migration 025, #69 introduces 026, and #71 introduces 027–029. Read-only pairwise merge-tree simulations show real conflicts across the migration registry/runtime privileges and shared Agent repository, route/test, composition, test DB helper and DRAFT contract files. The PRs need serial reviewed integration and exact-head regression after each sync; no branch was merged or conflict-resolved in this audit.

**Next executable work:** High-priority 17T-75 remains blocked by 17T-74. High-priority 17T-57 has direct prerequisites 17T-55 and 17T-53 Done. The main tree already contains Agent artifact fixtures and a basic Artifacts tab; next, audit against the issue and implement only missing Demo-safe UI/tests, leaving Real mode explicitly unavailable until the reviewed backend artifact API exists. 17T-65 remains dependency-blocked. Overall project closure is **PARTIAL**; no production deployment, live provider/sandbox call, reviewer approval, issue closure or merge is claimed.

## T57 milestone and T58 continuation — 2026-12-07 05:37 Asia/Bangkok

17T-57 is now In Progress in Linear. Draft [PR #76](https://github.com/17thedevv/Giga/pull/76), branch `feat/17t-57-agent-artifact-gallery`, is at exact head `d36f78956ac6152753e58ea4fb1ab4ee41f6e988`, based on verified `origin/main` `7c636de7d70d48b1b589a5b2356b3b62f48b98ba`. Frontend CI `47711267247` and Git workflow `47711267161` passed; Compose `47711267199` was running. Local focused tests passed 49/49, full web suite 508/508, typecheck/build and production-bundle security check passed. The gallery is Demo-only for previews; Real mode clearly reports unavailable. No API/DTO/DB/cloud behavior changed.

Manual desktop/mobile screenshots were not captured because no CUA browser provider was available and the current Chrome window could not be activated. Image payload preview, Real downloads and backend-gated security cases remain open. Keep PR #76 Draft and 17T-57 open; independent peer review remains required. Detailed evidence: [17T-57 artifact gallery](https://github.com/17thedevv/Giga/blob/feat/17t-57-agent-artifact-gallery/docs/evidence/17T-57-agent-artifacts-ui.md).

The refreshed live Linear inventory is 88 issues: 54 Done, 14 In Progress, 1 In Review, 4 Todo, 15 Backlog. Existing 17T-56 implementation and desktop/mobile evidence are already on Draft PR #70; do not reimplement. Start 17T-58 next because both direct dependencies, 17T-53 and 17T-48, are Done. Only implement the blank-first, gated UI: Real upload/import remains disabled; no bytes, repository URL, credentials or network upload may be sent. Its acceptance also requires browser/mobile evidence; if browser automation remains unavailable, record the limitation accurately. 17T-66 is blocked by 17T-51/52. Project closure remains **PARTIAL**; all review, merge, deployment, cloud, paid provider and sandbox approval gates remain unchanged.

### T57 exact-head CI follow-up — 2026-12-07 05:42 Asia/Bangkok

PR #76 exact-head Frontend CI `47711267247`, Compose smoke `47711267199`, and Git workflow `47711267161` all passed. GitHub reports the PR mergeable; it remains Draft with no independent review submission. CI does not satisfy the outstanding desktop/mobile browser evidence, verified image payload, Real artifact backend, or human review acceptance.

## Deployment recovery milestone — 2026-12-07 06:36 Asia/Bangkok

This entry supersedes earlier SSH-timeout and generic deployment-approval blockers. Owner authorization is preserved verbatim in [deployment directive](GIGA_V1_DEPLOYMENT_AUTHORIZATION.md). Ordinary deployment, exact operator-IP SSH repair, backup/restore, restart and rollback on the existing Droplet are authorized; separate migration/budget/spend/Execute gates remain.

- Existing DigitalOcean Droplet 624799043 `gigachat-academic-sgp1` / sgp1 / public `68.183.187.12` is active. No new resource was created.
- SSH root cause verified: the current operator IPv4, independently confirmed by two IP services, was absent from Cloud Firewall `0c641c56-e9f7-4c1d-854d-e083e253179a`. Added only that verified `/32` to TCP 22. Preserved all existing rules, host-key verification and authentication policy. SSH now succeeds. No public PostgreSQL listener.
- Running previous API image: `giga-api:f9f81cc8dfd4d83b201a05303b97be5e596bfb13`, image ID `sha256:505b6efca3eaff6b276df3642766c17479a8b00a2ea756a91b3db6da24dc0047`. `/opt/giga` is an archive checkout, not a Git worktree; image tag is revision evidence, not independently proven source provenance. API, Nginx and PostgreSQL containers healthy. Root disk 6% used, ~3.2 GiB RAM available at preflight.
- Production migration registry contains 001–019. Current main's candidate adds 020–024. **No migration executed.** Starting the new API may auto-migrate; do not start it until the exact production migration plan is approved, especially 021/022 and budget reconciliation.
- Fresh encrypted backup copied off-host: `giga-cloud-20261206T233040Z-96cff38e59fe440ba1b3bcc1a295ebae.dump.age`, 224604 bytes, SHA-256 `d7479a5e4d03409e7125b76e689e8e7121f215abe841681c80b5c63490183d7b`. Authenticated age decryption and restore into a newly generated disposable database passed; role checks passed and restored migration count was 19. Wrapper removed only its own disposable database. No production data replaced; no plaintext backup retained or committed.
- Public target remains https://gigachat.44b7bb0c.sslip.io/ . Prior HTTP 200 is evidence of the OLD application, not a V1 deployment. No application replacement performed at this milestone.

Next executable work: finish Real-only production paths under 17T-95 / PR #78, run final integration verification and obtain actual review. Prepare one consolidated migration approval package with exact 020–024 impact, backup and rollback before any production migration. Final release SHA remains unassigned. Browser acceptance and independent review remain open. Preserve all six original primary-checkout edits.

## 17T-95 production-path checkpoint — 2026-12-07 09:47 Asia/Bangkok

Code branch `refactor/17t-95-real-api-only` / Draft PR #78 exact HEAD `4551f10f858888025f297a3121d34992e93c4e6e`, stacked on Settings #62. Production App/context/type, Chat and Agent no longer select Mock data; runtime fixtures moved to tests/fixtures. Agent control-plane UI now uses real views and unchanged backend capability gates. Live Execute remains unapproved. Startup removes only the four identified legacy keys, preserving user preferences. Full frontend 509/509, typecheck/build (87 modules), expanded bundle-security and diff checks passed. Twenty-eight obsolete simulation/source-switch cases retired; real Agent boundary coverage retained; seven cleanup/scanner cases added. Evidence and two actual local Login screenshots are on PR #78. Original primary six dirty files remain untouched; code branch is clean.

Exact-head Git workflow runs 47737844802 / 47737815679 passed. Frontend 47737815696 and Compose 47737815731 were in progress at verification. No review or release sign-off claimed. CUA in-app browser works again; Login 1440x900 and 390x844 inspected with no horizontal overflow, both fields empty. Authenticated UI matrix and production acceptance still open. Local Docker executable is unavailable; CI PostgreSQL/Compose results are required, no local database PASS asserted.

Next executable action: reuse existing deterministic browser fixture tooling from prior release work, complete the authenticated viewport/theme/zoom audit, then verify one integrated release candidate and security/routing/test/ops PRs. Final source SHA and migration/rollback approval packet remain pending. Production still runs the prior API image with migrations 001–019; no new deployment performed. Preserve the fresh backup/restore evidence above and refresh it at final cutover.

## UI remediation and integration handoff — 2026-12-07 10:05 Asia/Bangkok

Real-only PR #78 now at `7c378189991dd20f0e32a353ee720f4a4cf8ad6c`. Fixed actual 320x568 Composer row overlap and nested Skills grid overflow; captured before/after images. Final measurements cover nine sizes on five authenticated routes in Light and Dark (45 + 45), with no inspected horizontal overflow/source selector; Composer Send measured 44px and separate control/Skills rows. These are local real HTTP/auth routes with explicit pg-mem and deterministic provider, not real PostgreSQL or deployed/provider acceptance. Browser zoom remains unverified (Ctrl-plus had no measurable effect). Local pg-mem usage aggregates returned arrays; frontend failed closed, so no usage-success PASS inferred. Details: `docs/evidence/17T-95-responsive-audit.md` on PR #78. Focused tests 63/63, builds/bundle scan/diff passed; current exact-head CI pending.

CI failures retained honestly: 4551f10 Compose 47737815731 hit stale source-selector/Agent-hide assertions. f25e7a4 Frontend 47738187622 and Git passed; Compose 47738187592 failed with artifact detail `test is not defined` in the new assertion. Fixed helper scope, added Composer and populated Skills layout regressions. The next run must pass; neither failed run is evidence of successful Compose acceptance.

All required PR reviews #61/#62/#72/#74/#75/#78 were rechecked and still empty. origin/main remains 7c636de. Original primary six dirty files unchanged. Linear 17T-12 is currently Done; preserve that historical closure rather than reopening/reimplementing it. The V1 release acceptance subset will be prepared on the existing 17T-67 issue as an integration candidate, without declaring its broader Full-Agent criteria Done. Use the issue's `chore/17t-67-frontend-release-gate` branch and an isolated worktree. Integration reason: assemble the already implemented security, Settings/Real-only, routing, regression, pagination and basic operations dependencies into one exact revision for release checks and review; no new product capability. Original branches/PRs and all human review/production migration gates remain intact. This is a documented integration exception to small implementation PR scope; no direct main write or fake review.

## Integrated candidate verification — 2026-12-07

PR #80 source head `0fe92c7be4e5abd26cb13c501450f34a26ee55cf` is verified on its own branch, not inferred from constituent PRs. Local frontend: 521/521, typecheck/build (88 modules), bundle security passed. Clean API/web npm installs reported zero known vulnerabilities. API typecheck/build passed locally. Local pg-mem full run did NOT pass: 664 tests, 576 pass, 27 fail, 27 cancelled, 34 skipped, including unsupported migration/index/provenance behavior; this is not PostgreSQL acceptance.

Exact-source CI: Frontend 47741002940 SUCCESS; Backend 47741002822 SUCCESS, 715/715 against PostgreSQL 16.16 with zero skipped/cancelled/failures; Git workflow 47741002910 SUCCESS; Compose 47741002901 SUCCESS. Compose artifact records testedCommit 0fe92c7, 18 base checks PASS, Node 22.23.4 / PostgreSQL 16.15 / Chrome 158, zero live provider calls. Checks include auth/CSRF, persistence, roles, restore, fail-closed startup, browser/SSE/Skills/BYOK and fixture rollback. Do not turn this into live-provider or production acceptance.

See [rollout packet](GIGA_V1_DIGITALOCEAN_ROLLOUT.md) for exact migration 020–024 hashes, maintenance, separate budget approval and retained-copy rollback. Production metadata only establishes lower bounds: 8 retained/started Gemini generations, 7 completed/1 stopped, input357/output2036 and one missing output-usage value. No complete billing/attempt reconciliation is available. Old image cannot simply be rolled back against schema022's streaming trigger; no trigger bypass is proposed. Human review, migration/recovery GO, Gemini reconciliation/budget/live-call GO and final deployed acceptance remain open. Ordinary deployment is already authorized; do not ask again for that general permission.

Any evidence-only commit following this source needs its new-head CI status recorded before final deployment. No production application replacement or migration was performed.
