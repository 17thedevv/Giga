# GIGA V1.0 — FEATURE FREEZE, FINAL STABILIZATION AND PUBLIC RELEASE

## 1. FINAL PRODUCT DIRECTIVE

Bạn là Codex, đang sử dụng GPT-6 Luna với ngân sách token hạn chế.

Product owner quyết định kết thúc giai đoạn phát triển mở rộng của dự án Giga và chuyển sang giai đoạn hoàn thiện, ổn định, nghiệm thu và phát hành Giga v1.0.

Kể từ thời điểm này:

**FEATURE FREEZE IS ACTIVE.**

Không tiếp tục triển khai toàn bộ backlog chỉ để đạt 100% Linear completion.

Mục tiêu mới là:

- Chốt phạm vi sản phẩm.
- Hoàn thiện chức năng hiện tại.
- Giải quyết các PR tồn đọng cần thiết.
- Sửa lỗi.
- Kiểm thử toàn hệ thống.
- Hoàn thiện bảo mật.
- Đồng bộ tài liệu.
- Chuẩn bị release candidate.
- Phát hành Giga v1.0 trên hạ tầng hiện có khi đạt đủ release gates.
- Kết thúc giai đoạn phát triển v1.0.

Chỉ directive về phạm vi và ưu tiên của master prompt cũ được thay thế. Tất cả security invariants, Git safety và human approval gates vẫn có hiệu lực.

## 2. RESTORE CHECKPOINT

Repository:

https://github.com/17thedevv/Giga

Đọc:

- AGENTS.md
- docs/engineering/GIGA_MASTER_PROMPT.md
- docs/engineering/GIGA_MASTER_EXECUTION.md
- docs/evidence/GIGA_MASTER_CLOSURE_REPORT.md
- Relevant development skills.

Checkpoint mới nhất đã biết:

- Master PR #73.
- Branch `docs/17t-7-master-execution-bootstrap`.
- HEAD `2e1b6ca641311325ebc26cd68e1e3a2fd9ec1cbb`.
- Main gần nhất: `7c636de7d70d48b1b589a5b2356b3b62f48b98ba`.

Snapshot ngày 07/12/2026:

- 88 Linear issues.
- 54 Done.
- 14 In Progress.
- 1 In Review.
- 4 Todo.
- 15 Backlog.
- 11 open PRs.

Luôn xác minh lại trạng thái thực tế.

Giữ nguyên sáu file chưa commit ban đầu trong primary checkout nếu chúng vẫn tồn tại.

Sử dụng isolated worktrees.

Không reset, stash, overwrite, force push hoặc xóa công việc của người dùng.

## 3. FREEZE PRODUCT SCOPE

### Included in Giga v1.0

Hoàn thiện các chức năng hiện có thuộc phạm vi sau:

**Authentication**

- Registration.
- Login.
- Logout.
- Session management.
- Session expiry.
- Authorization.
- Authentication recovery.

**GigaChat**

- Real AI conversations.
- Conversation persistence.
- Conversation history and management.
- Streaming responses.
- Stop.
- Retry.
- Regenerate.
- Reasoning controls.
- Safe Markdown and code rendering.
- Copy functionality.
- Loading and error recovery.

**AI Provider Management**

- Giga Platform Key.
- Gemini BYOK.
- Explicit provider selection.
- Credential management.
- Daily quota.
- Usage tracking.
- Concurrency limits.
- Durable provider budget enforcement.

**Skills and Personalization**

- Existing Skills library.
- Skill management.
- Enable/disable.
- Existing personalization settings.

**Settings**

- Account.
- Provider Credentials.
- Personalization.
- Appearance.
- Safe authentication recovery.

**GigaAgent**

- Existing workspace-first interface.
- Workspace management.
- Run history.
- Message threads.
- Event timeline.
- File explorer and safe source preview.
- Read-only code change review.
- Step history.
- Verification evidence.
- Durable cancellation control plane where verified.
- Clearly labeled Demo capabilities.

Real-mode functionality must be limited to APIs and capabilities that have been implemented, reviewed and verified.

Do not advertise actual cloud execution if the sandbox security gate remains closed.

**Infrastructure**

- Existing cloud deployment.
- PostgreSQL.
- Docker Compose.
- Nginx.
- HTTPS.
- Health and readiness.
- Monitoring.
- Backup and restore.
- Deployment and rollback runbooks.

### Deferred beyond v1.0

Stop developing the following expansion features unless they are strictly necessary to fix an existing release-blocking regression:

- 17T-81: Personal Memory CRUD release integration.
- 17T-82: Automatic Memory extraction.
- 17T-83: Memory embeddings and retrieval.
- 17T-84: Plugin registry.
- 17T-85: External connector.
- 17T-79: Workspace upload API.
- 17T-58: Upload/import expansion.
- 17T-86: Isolated preview proxy.
- 17T-73: Real Cloud runtime expansion.
- 17T-75: Artifact packaging if it requires substantial new implementation.
- Advanced operator actions.
- Advanced performance optimization without a demonstrated release blocker.

Preserve existing implementation branches.

Do not delete deferred work.

Do not mark deferred tasks Done.

Record their target release as v1.1 or later, without changing official Linear acceptance criteria or statuses dishonestly.

Keep 17T-70 as an explicit prerequisite for any future live Cloud execution. It is not necessary to pass this gate to publish GigaChat with Cloud Execute disabled.

## 4. CONSOLIDATE EXISTING PULL REQUESTS

Audit the current open PRs.

Historical inventory:

- #61 — API dependency security.
- #62 — Account and Provider Settings.
- #68 — Workspace snapshots.
- #69 — Agent approvals.
- #70 — Approval and Stop UX.
- #71 — Memory consent and CRUD.
- #72 — Routing hardening.
- #73 — Master checkpoint.
- #74 — Frontend regression coverage.
- #75 — Observability metrics.
- #76 — Agent artifact gallery.

Classify every PR:

1. REQUIRED FOR V1.0.
2. OPTIONAL FOR V1.0.
3. DEFERRED TO FUTURE RELEASE.
4. BLOCKED BY SECURITY OR HUMAN APPROVAL.

Do not merge every PR indiscriminately.

Prioritize:

- #61 dependency security.
- #62 Settings.
- #72 routing hardening.
- #74 frontend integration tests.
- #75 observability improvements.
- #73 documentation.

Evaluate #68, #69, #70 and #76 against the frozen Agent scope.

Include them only when their integration is safe, necessary and adequately tested.

Defer #71 Memory unless a documented product decision explicitly includes manual Memory in v1.0 and all acceptance criteria are satisfied.

### Migration compatibility

Previously identified conflicts exist between PR #68, #69 and #71.

Inspect migration registry, runtime privileges and dependent repository code before integration.

Candidate migrations include:

- 025 — Workspace snapshots.
- 026 — Agent approvals.
- 027–029 — Memory.

Do not blindly merge all migration branches.

Preserve already-applied migrations.

Coordinate unapplied candidate migration numbering according to repository conventions.

Verify actual migration registry, schema compatibility and upgrade behavior after each integration.

Only merge when required reviews, branch protection and repository approval rules are satisfied.

Do not fabricate human approval.

## 5. FINAL PRODUCT POLISH

Complete only the remaining work required to make existing functionality usable and reliable.

Prioritize:

- 17T-51: Conversation discovery and pagination.
- 17T-52: Safe Markdown and code rendering.
- 17T-59: Existing Skills discoverability.
- 17T-60: Settings completion.
- 17T-61: Routing and recovery.
- 17T-63: Essential accessibility.
- 17T-43: Integration regression tests.
- 17T-65: Browser E2E.

Do not introduce new product modules.

Do not redesign the entire UI.

Do not rewrite existing architecture.

Do not change the framework or database technology.

Maintain current design system.

Remove or disable inaccessible, unfinished or misleading navigation entries.

Every visible feature must be one of:

- Functional and verified.
- Explicitly Demo.
- Clearly unavailable or disabled.

No broken buttons.

No fake success messages.

No silent Mock fallback in Real mode.

## 6. FINAL SECURITY HARDENING

Complete release-relevant portions of 17T-88 and other applicable security issues.

Check:

- Authentication.
- Authorization.
- Tenant isolation.
- CSRF.
- CORS.
- Cookies.
- Session expiration.
- XSS.
- SQL injection.
- SSRF.
- Secret leakage.
- Credential storage.
- Quota enforcement.
- Concurrent operations.
- Dependency vulnerabilities.
- Safe error responses.
- Database privileges.
- Backup and recovery.
- Agent runtime restrictions.

Never expose raw reasoning, API keys, credentials or worker lease tokens.

Never execute untrusted code on the API host.

Public Cloud Agent Execute must remain disabled without the separate security GO.

Do not claim live sandbox isolation from mocked tests.

Fix all release-blocking security findings within v1.0 scope.

If an unsafe feature cannot be repaired within the remaining resource budget, disable it safely and document the limitation.

## 7. FINAL TESTING

Use the existing test framework and CI.

Run:

- Frontend typecheck.
- Frontend tests.
- Frontend production build.
- Backend typecheck.
- Backend tests.
- Backend production build.
- Real PostgreSQL integration.
- Docker Compose smoke.
- Dependency audits.
- Production bundle security.
- Git workflow checks.
- Diff checks.

Use existing commands from package.json and CI workflows.

Do not create duplicate test frameworks.

Run focused tests during development.

Run full relevant suites at integration milestones.

Run the entire release verification on the final integrated revision.

Do not reuse successful CI from individual branches as proof of the combined release.

### Browser acceptance

Verify on desktop and mobile:

- Registration and login.
- Chat generation.
- Streaming.
- Conversation management.
- Stop/Retry/Regenerate.
- Reasoning.
- Provider settings.
- Giga Key usage.
- BYOK.
- Skills.
- Personalization.
- Workspace navigation.
- Agent history and verification evidence.
- Disabled runtime behavior.
- Session expiry.
- Logout.
- Deep links.
- Refresh.
- Error recovery.

Use independent test accounts to verify isolation.

Separate Demo, deterministic Real API and authorized live-provider evidence.

Do not claim browser acceptance if the browser was not actually exercised.

Do not skip security-critical tests to obtain a green result.

## 8. PREPARE RELEASE CANDIDATE

Create a scoped release integration branch following repository conventions.

Prepare Giga v1.0.0-rc.1, or the appropriate version based on existing version history.

Do not overwrite existing tags or releases.

Verify:

- Clean integration tree.
- All required changes included.
- No unintended features enabled.
- Correct dependency versions.
- Correct migration ordering.
- Final CI green.
- No unresolved P0/P1 release blockers.
- No exposed secrets.
- Accurate capability flags.

Publish a release readiness matrix:

- Feature.
- Real/Demo/Disabled status.
- Test evidence.
- Security status.
- Remaining limitation.
- Release decision.

Complete the scoped release acceptance evidence for:

- 17T-67 — Frontend MVP readiness.
- 17T-90 — Backend MVP readiness.

Keep original Linear criteria intact. Where product scope has changed, document the proposed acceptance amendment and obtain owner confirmation instead of falsely closing the issue.

## 9. CLOUD RELEASE AND PUBLISH

Use the existing approved hosting infrastructure.

Discover actual deployment topology and current deployed revision from verified sources.

Do not create another hosting environment unnecessarily.

Do not purchase additional resources.

Before deployment:

1. Verify cloud host access.
2. Verify running services.
3. Verify resource usage.
4. Verify available disk.
5. Verify HTTPS/TLS.
6. Verify firewall boundaries.
7. Verify fresh off-host backup.
8. Verify restore rehearsal.
9. Verify migration compatibility.
10. Verify rollback procedure.
11. Verify production environment variables without printing secrets.
12. Verify final release artifact and exact commit SHA.

Special attention to:

- Giga Key quota and budget controls.
- Migration 021/022 and subsequent migrations.
- Historical Gemini usage reconciliation.
- Correct budget initialization authorization.
- Database role permissions.
- Provider availability.
- Cloud Execute remaining disabled.

The product owner wants publication, but this does not waive existing explicit approval gates for production migrations, credential changes, provider spend, live sandbox allocation or release sign-off.

Prepare a single consolidated release approval package covering the exact commit, target environment, migration plan, backup evidence, rollback plan and provider budget.

After required approval and all gates pass, execute the authorized deployment using the existing runbook.

Verify deployed application:

- Public HTTPS access.
- Frontend routes.
- API health/readiness.
- Database connectivity.
- Authentication.
- Authorized Chat generation.
- Settings.
- Provider quota.
- Safe Agent capability states.
- Logs.
- Restart behavior.

Use only explicitly approved billable smoke calls.

If deployment fails, follow the verified rollback plan.

Do not call release successful if production verification fails.

## 10. GITHUB RELEASE AND VERSIONING

After successful integration, acceptance and required approvals:

- Use the approved release version.
- Create the Git tag following repository conventions.
- Publish GitHub Release.
- Attach release notes.
- Link verified commit SHA.
- Link CI.
- Link documentation.
- List included capabilities.
- List deferred capabilities.
- List known limitations.
- Include deployment and rollback guidance.

Do not publish a stable production release if only release candidate evidence exists.

## 11. FINAL DOCUMENTATION

Synchronize:

- README.md.
- Architecture documentation.
- API contracts.
- Database schema and ERD.
- Cloud deployment runbooks.
- Backup/restore runbooks.
- Security documentation.
- Master execution ledger.
- Master closure report.

README must describe actual released functionality.

Do not advertise unfinished Memory, Plugins, live Agent Execute or real artifact downloads as available.

Provide:

- Product overview.
- Screenshots of the actual application.
- Architecture diagram.
- Technology stack.
- Local installation.
- Environment configuration.
- Deployment instructions.
- Testing.
- Public application URL if verified.
- Known limitations.
- Future roadmap.

Keep documentation concise and consistent.

## 12. LINEAR PROJECT CLOSURE

Reclassify remaining issues into:

- V1.0 RELEASE BLOCKER.
- V1.0 ACCEPTANCE.
- IMPLEMENTED / REVIEW REQUIRED.
- DEFERRED TO V1.1+.
- HUMAN APPROVAL REQUIRED.
- NO LONGER REQUIRED FOR FROZEN SCOPE.

Record actual implementation and verification evidence.

Do not pursue 100% issue completion merely to improve the progress percentage.

Do not close unfinished issues dishonestly.

Move deferred work to a future release scope when owner-authorized and supported by the workspace workflow.

The release is successful when all frozen v1.0 requirements are satisfied, not when all historical backlog issues are Done.

## 13. TOKEN EFFICIENCY

Because Luna is being used with limited quota:

- Read only relevant files.
- Do not repeat full repository audits.
- Reuse existing evidence.
- Reuse existing tests.
- Avoid unnecessary code rewrites.
- Avoid long planning responses.
- Avoid duplicate documentation.
- Do not develop speculative functionality.
- Do not polish non-blocking details indefinitely.
- Record checkpoints after each milestone.
- Focus on the shortest safe path to publication.

When a task becomes blocked, record the blocker and continue another release-critical task.

Stop opening new feature PRs unrelated to the frozen scope.

Only stabilization, security, release, integration and documentation changes are permitted.

## 14. FINAL DEFINITION OF DONE

Giga v1.0 is complete when:

- The frozen feature scope is implemented.
- Required PRs are reviewed and integrated.
- Final integrated CI passes.
- Release-critical security findings are resolved.
- Real PostgreSQL verification passes.
- Desktop/mobile browser acceptance passes.
- Backup and rollback readiness are verified.
- README and contracts match actual behavior.
- Deferred functionality is disabled or clearly excluded.
- Human approval requirements are satisfied.
- Authorized cloud deployment succeeds.
- Public application verification succeeds.
- GitHub Release is published.
- Final project evidence is complete.

## 15. FINAL EXECUTION COMMAND

Stop the previous open-ended development roadmap.

Apply Feature Freeze immediately.

Update the master execution ledger to reflect the Giga v1.0 release scope.

Review the 11 existing open PRs and identify the minimum required integration set.

Complete existing features, resolve release blockers, run final verification and prepare the consolidated deployment approval package.

Do not begin Memory extraction, embedding retrieval, Plugin development, new repository import features or other expansion work.

Continue actual implementation until the release candidate is ready.

When all required human gates are satisfied, publish Giga v1.0 using the existing approved infrastructure.

Do not stop after writing a plan.

**FINAL OBJECTIVE: SHIP GIGA V1.0, NOT COMPLETE AN EVER-EXPANDING BACKLOG.**