# ADR-012 — Single-maintainer development and release governance

**Status:** Owner-approved proposal; pending one-time independent ratification and merge
**Date:** 2026-12-07
**Tracking:** [Linear 17T-97](https://linear.app/17thedev/issue/17T-97/adopt-single-maintainer-governance-for-giga-v1)

## Context

The project owner is the product owner and repository administrator. The original two-person review process cannot be the routine delivery dependency for Giga v1. The owner directs one authorized maintainer, assisted by coding agents, to implement and integrate the release. Existing product, API, security, data-safety, cost, and deployment gates remain in force.

This changes locked INV-09 and the team's review workflow. It does not claim that DigitalOcean requires peer approval, and it does not retroactively change or fabricate any review.

## Decision

After this ADR is adopted through the ratification process below:

1. A qualified independent human approval is recommended but is not a required merge condition for ordinary PRs.
2. Each PR still requires an issue-linked branch, a scoped diff, AI-assisted technical review, resolution of P0/P1 findings, applicable automated regression and security checks, green exact-head CI, no unresolved conflicts, product-owner acceptance, and merge by an authorized maintainer.
3. Review findings, check names and exact tested head must be recorded. AI review is not represented as independent human approval. No approval may be forged, backdated, or attributed to a person who did not submit it.
4. Keep PRs and status checks, squash merge by default, and prohibit direct pushes to main, force pushes, secret exposure, unsafe data operations, and bypass of technical or security gates.
5. The owner may release an integrated v1 scope without completing the whole backlog. A feature freeze and explicit release scope remain authoritative. Deployment authorization, production migration approval, provider budgets, backup/restore and rollback gates remain separate.
6. API contract sign-off and browser verification required by ADR-001, the architecture invariants, and the current product scope remain in force. This ADR changes routine PR reviewer requirements; it does not freeze or approve a DRAFT API contract.
7. For cloud changes, a reproducible technical rehearsal and evidence remain required where the applicable release policy says so. A second-person cross-training rehearsal is recommended and is not a merge gate after adoption. The bounded academic demo remains governed by ADR-011, including its owner authorization, technical rehearsal, synthetic-only data, expiry, cost and recovery requirements.

## Adoption and transition

The existing locked-policy process requires a new ADR, independent peer review, and a documented transition. Therefore this proposal becomes effective only when:

1. An authorized independent project peer approves the exact head of the PR adopting this ADR and updating the canonical workflow documents.
2. Applicable CI and exact-head checks pass, with all P0/P1 findings resolved.
3. An authorized maintainer merges that reviewed PR to main.

That is a one-time ratification of this governance transition. After it is merged, independent human approval is optional for later ordinary PRs as described above. Until then, the current mandatory peer-review rules remain in force for changes other than the separately authorized PR #80 release exception.

## GitHub settings

The repository was checked on 2026-12-07: GitHub reports main as unprotected and no active branch rulesets. No administrator setting change is needed for this transition. If server-side rules are added later, preserve PR and status-check requirements while aligning any required-approval count with this ADR; record and verify the change rather than using an admin bypass.

## Consequences and limits

- One maintainer can carry a scoped change from implementation through release evidence without waiting for routine peer approval.
- Automated checks and AI-assisted review improve consistency but do not replace owner judgment or establish independent human review.
- The owner accepts responsibility for review depth, exact-head verification, release scope, operational safety and any residual risk.
- Existing API compatibility, authentication, authorization, privacy, production storage, migration, backup, rollback, budget, and sandbox restrictions are unchanged.
- ADR-012 does not itself authorize a deployment, production data write, paid provider call, budget seed, credential change or new cloud resource.
