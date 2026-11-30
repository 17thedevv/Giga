# ADR-010 — Review governance for one GigaChat academic demo

> Historical proposal. Upon [ADR-011 adoption](ADR-011-owner-approved-academic-demo.md), ADR-011 supersedes this proposal and its activation process.

**Status:** Proposed. No deployment authorization follows from this draft.

**Scope:** [17T-12](https://linear.app/17thedev/issue/17T-12/demo-deployment-and-end-to-end-verification-gigachat-full-giga-v02), release candidate `916d064a554cf379aad8f7e8bf0d30aca5018353` (same tree as PR #55 head `e7daa697a60f260362be1b3dcf3b45c364fc2fa4`).

The named reviewer is temporarily unavailable. The owner requests a one-time academic-demo exception and accepts the risk of issues that independent review or a second rehearsal participant might uncover later. The [technical rehearsal evidence](https://github.com/17thedevv/Giga/pull/55#issuecomment-7269345683) remains attached to the candidate. Its results establish what Codex ran; human participation, signatures, and independent approval must be recorded separately.

## Decision proposed

1. **Prefer replacement.** The approved amendment and its activation record may name a qualified independent human for this release only. The person must have access to the repository and the evidence, have enough Docker/PostgreSQL and cloud operations experience to reproduce the checks, and be independent of the release authors and operator. Record who replaces whom on each review; preserve any available original reviewer. Use [PR #49](https://github.com/17thedevv/Giga/pull/49) and [PR #55](https://github.com/17thedevv/Giga/pull/55) or the governance PR to record attributable, revision-specific decisions if the merged PRs no longer accept formal reviews. The replacement must complete the assigned reviews, decide ADR-009 if replacing its reviewer, and participate in the D16 cross-training as required. Reuse technical evidence and repeat checks only where needed for independent participation or investigation.
2. **Fallback only if no qualified replacement can complete those gates.** Permit an owner-operated demo while deferring independent release review of #49/#55, the two-human D16 sign-off, and independent ADR-009 sign-off. Mark all three **deferred**, leave signatures unfilled, and complete them when the reviewer is available. The activation record must name the owner, confirm the residual risk acceptance, state why replacement was unavailable, and identify who owns the follow-up. A technical rehearsal remains mandatory and must have reproducible evidence. This is an explicit, one-time variation of INV-09's cloud cross-training requirement and the related ADR-009/runbook release gates. It expires at the end of the approved demo and creates no precedent for another deployment.

## Approval and activation

[INV-09](../architecture/INVARIANTS_V0.1.md) is locked. Its change procedure requires an explicit new ADR, peer review, and a planned transition. This PR needs a documented approval from an independent human peer authorized by the project's governance to review the amendment. The [team workflow](../TEAM-WORKFLOW.md) names Trà and Thư for the owner/reviewer roles. If neither can serve independently, first obtain an explicit, recorded appointment of a qualified substitute by the authority responsible for that team rule; repository access alone is insufficient. The owner's request and the Git merge emergency override do not activate this cloud exception.

After peer approval and authorized merge, record the selected route, reviewer/role assignments or deferred decisions, candidate SHA, dates, owner, and passed operational gates in the existing [operator checklist](../cloud/runbooks/DO_FINAL_OPERATOR_CHECKLIST_V1.md) or its linked release evidence. Only the three items in the fallback may be deferred there. If the approved dates have lapsed, record a new owner-approved seven-day window before provisioning. Preserve the existing technical D16 record and link the follow-up review results. When the demo ends, restore the ordinary governance path and complete deferred review and cross-training when the reviewer returns.

## Operational boundaries for either route

- One approved DigitalOcean Basic Droplet, seven days maximum, USD 20 inclusive (including up to USD 5 for Gemini), and no extra paid resources. Preserve the approved deletion condition and backup retention dates.
- Synthetic accounts and non-sensitive demo data only. Agent execution stays disabled. Keep SSH source restrictions, private database and API bindings, trusted HTTPS and verified renewal.
- Before provisioning, verify the separate offline backup key recovery copy and the Gemini project's model access, quota, and spending controls. Configure a fresh server-only credential privately. Live acceptance is limited to 20 Gemini provider calls including retries, 1,024 output tokens per call, and 20,480 combined output tokens.
- At live acceptance, verify encrypted off-host backup and disposable restore. Keep daily and pre-demo backups (RPO 24 hours, RTO 60 minutes). Delete the Droplet and its data at the approved end after verifying backup and restore; retain the encrypted copy through the approved retention date.
- INV-05 and all production release, security, and managed durable storage requirements remain in force. This ADR never authorizes production use, real-user data, or an extension of the hosting window.
