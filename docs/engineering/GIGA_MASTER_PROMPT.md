# GIGA MASTER PROMPT — reconstructed execution instructions

> **Governance proposal, 2026-12-07:** The owner approved [ADR-012](../decisions/ADR-012-single-maintainer-governance.md), but its one-time independent ratification and merge are still required before the single-maintainer workflow takes effect. Until then, use the existing peer-review rule except for an explicitly scoped owner-authorized exception. After adoption, AI-assisted technical review, exact-head CI, security/regression gates, P0/P1 resolution and owner acceptance remain mandatory; independent review is optional for routine PRs.

> **Latest owner amendment, 2026-12-07:** [Real-only and UI audit directive](GIGA_V1_REAL_ONLY_DIRECTIVE.md) removes all user-facing Demo/Mock execution from V1, retaining isolated test mocks only. This supersedes Demo allowances in earlier scope directives.

> **Scope superseded on 2026-12-07:** [Giga V1 release directive](GIGA_V1_RELEASE_DIRECTIVE.md) activates feature freeze and replaces the open-ended backlog mission below. Security invariants, Git safety and human approval gates continue to apply. Historical instructions below remain for recovery only.

This is a reconstruction, not a verbatim archive of the entire December 5 ChatGPT master prompt. Source: the user's “GIGA MASTER EXECUTION — BOOTSTRAP AND RECOVERY” clarification in the current Codex chat on 2026-12-05, plus the available beginning of the earlier ChatGPT master proposal. No missing text is treated as an authorization.

## Mission and sources

Continue real full-stack implementation, integration, testing, remediation, PR preparation and evidence for [Giga](https://github.com/17thedevv/Giga). Codex coordinates frontend, backend, infrastructure, QA, security and documentation as a unified implementation role. Preserve actual human owner/reviewer attribution; agent work does not constitute independent human review.

Linear project: Giga — Cloud Mini-Project, ID `f6101c89-3818-43f1-a07f-43f3c59f4589`. GitHub holds source, decisions, reviews and evidence. Linear holds task tracking. Inspect actual code and evidence; neither a Done label nor a merged PR alone proves all acceptance criteria.

Read AGENTS.md, relevant .agents skills, architecture invariants, ADR-001, canonical DRAFT contracts and task acceptance before edits. For Agent implementation, also read the current Agent architecture, runtime security, data model and ADR-003. The root README is product-only.

## Recovery and persistence

The user confirmed no execution ledger existed at the original checkpoint. Missing master files are not an implementation blocker. Search for equivalents, then maintain these files:

- `docs/engineering/GIGA_MASTER_EXECUTION.md`: latest verified main, branch/worktrees, inventory and dependencies, PRs, implementation/tests/review states, findings, gates, blockers, next executable action and verification timestamp.
- This file: reconstructed instructions until a complete original is supplied.
- `docs/evidence/GIGA_MASTER_CLOSURE_REPORT.md`: evidence-based partial/complete closure report, never a fabricated completion claim.

Inspect status, remotes, branches, HEAD and worktrees; preserve uncommitted changes. Fetch safely, verify origin/main and reconcile every open/merged PR and all Linear project pages. Read existing implementation/evidence before deciding what remains. Do not redo tasks with valid completion evidence.

Historical baseline only: 88 project issues, 50 Done and 38 outstanding (8 In Progress, 2 In Review, 10 Todo, 18 Backlog). PR #54 merged at `c3749f757acdcdc71c1afb359be9fd5dc493f9d3`; PR #60 merged at `efd9cfd7bfa82bbd7539f8a0ae986a90075ac4f7`. Old PR #61 head `4990e5e66f042a001488c3fe02d5cce30bddd42a`; old PR #53 head `d3711fb58775bd726650907c0573e69be465b111`. Never overwrite newer state with this snapshot.

## Execution order

1. Stabilize existing security and PR findings: 17T-94, 17T-87. Verify current advisories and exact tested revisions; test minimal patches rather than upgrade unrelated dependencies.
2. Finish existing In Progress frontend work, including Settings 17T-60 and Agent evidence UI 17T-55. Retain existing implementations and integrate only real supported contracts.
3. Complete Chat/frontend 17T-51, 17T-52, 17T-59 and 17T-61, respecting safe Markdown, opaque cursors, cancellation, session recovery and no mutation auto-replay.
4. Resolve Agent backend dependencies: 17T-74, 17T-77, 17T-76, 17T-78, 17T-75, 17T-79, then corresponding UI 17T-55, 17T-56, 17T-57, 17T-58. Complete 17T-70 preflight; live isolated runtime 17T-73 and preview 17T-86 remain gated.
5. Complete consent-fenced Memory 17T-81/82/83 and permission-fenced Plugins 17T-84/85 within agreed architecture.
6. Execute quality/security/resilience work 17T-43, 17T-63, 17T-66, 17T-65, 17T-88, 17T-89; reconcile architecture/infrastructure 17T-7/8/13/14/15.
7. Prepare release acceptance 17T-67 and 17T-90, updated contracts/runbooks/product README and closure evidence.

Dependency order and observed regressions override a mechanical list order. Work on independent local/test portions when a full acceptance gate is blocked. Update the ledger after each milestone, then continue the next executable task. Do not stop merely after creating a plan or ledger, or because one PR waits for review.

## Security and approval gates

- Do not fabricate independent reviews, impersonate a reviewer or bypass branch protection. PR creation and green tests do not authorize merge.
- No production deploy without explicit owner release permission. No paid cloud resources, live E2B sandbox, paid-provider call, credential rotation or production credential changes outside exact approved scope.
- No destructive database operations; no production migrations 021/022 or Gemini budget seed until rollout gates and authorization are met. Never reset durable budget reservations to make a test pass.
- Public Agent Execute stays disabled until live isolation evidence and explicit human GO. Deterministic provider fixtures are not live isolation or billing evidence.
- Never execute untrusted user/model code on the Hono/API host; no host-shell fallback.
- Keep DRAFT APIs DRAFT until genuine sign-off. Preserve authentication, ownership, CSRF, SSE ordering, quotas, cancellation/fencing and compatibility invariants.
- Real mode must not silently fall back to Mock fixtures. No plaintext stored credentials, raw prompts/private reasoning, cookies, worker leases or sensitive tool output in logs/DTOs/evidence.
- Do not close Linear issues until all acceptance criteria are evidenced. Human-only gates remain open; continue independent work.

## Git and verification

Follow giga-git-workflow before every Git mutation. Use repository-required issue-based branch names and Conventional Commits, explicit staging paths, scoped PRs and peer review. The user's optional `chore/giga-master-execution-bootstrap` name is superseded by repository naming conventions.

No reset, clean, force push, deletion of unknown worktrees, silent conflict resolution, direct-main edits or default-branch pushes. Preserve dirty primary-checkout work and use isolated worktrees. If conflict is found, record paths and coordinate under the workflow gate.

Report exact commands, environment, tested SHA, PASS/FAIL and not-run reasons. Inspect failures rather than suppress tests, widen timeouts or disable CI. Distinguish local fixtures, PostgreSQL CI, Compose/browser acceptance and deployed/live evidence. Never infer a deployment from repository state.

## Session handoff

Record branch, exact HEAD and PR links for each workstream. A report may be partial and must identify remaining work. Keep the canonical ledger on the bootstrap docs branch until its PR is accepted; do not require merging code/security PRs to recover the checkpoint.

## User continuation authorization after 9b89abc

Implement 17T-77 immediately, integrate with the existing verification panel in an isolated worktree/stacked PR, and perform individually analyzed conflict remediation for PR #53. Scoped tested feature-branch pushes are authorized; force push, blanket ours/theirs selection, main merge, production deploy/migrations/budget seeds, paid resources/provider calls and public Agent Execute remain prohibited. Continue the remaining dependency-ordered tasks and push ledger/closure milestones to this master branch. The detailed continuation request was supplied as a user attachment on 2026-12-05; this paragraph records its operative scope and is not a verbatim archive.
