# 17T-56 Agent approval and Stop UX evidence

Base `7c636de7d70d48b1b589a5b2356b3b62f48b98ba`. Branch `feat/17t-56-agent-approvals-cancel-ui`.
[Linear 17T-56](https://linear.app/17thedev/issue/17T-56/build-gigaagent-approval-and-durable-stop-ux-behind-api-gates)

## Behavior

The Demo confirmation shows the action, target, scope, effect, expiry and a
fingerprint of the displayed Demo metadata. The shared Real API effect hash
is a separate contract. The Demo store checks that the same request is still
pending when the decision is recorded. Approval and rejection preserve the run's
observed status and report the simulated decision. Expired, changed and repeated
requests cannot change the stored decision.

The Real view explains that Stop and approval are unavailable for active runs.
Real mutations require a reviewed backend contract and enabled capability.
Integration with the approval decision and Stop APIs is pending those gates.

## Verification

| Check | Result |
|---|---|
| `npm ci` in `apps/web` | Exit 0. |
| `npm run typecheck` | Exit 0. |
| `npm test` | 503 passed across 29 test files. Zero skipped. |
| `npm run build` | Exit 0. |
| `npm run test:production-security` | Exit 0. |
| `git diff --check` | Exit 0. |

The local Chrome rehearsal rendered the actual Agent run view inside its
normal providers with the built-in Demo fixture. At 1280×850, approval confirmation
showed the fingerprint and exact target. At 390×844, rejection confirmation wrapped
the metadata without page overflow. Escape restored focus in both layouts.
Recording either decision removed the submit action and retained the displayed
run status. Reproduce by opening the seeded Demo approval run, choosing the
action, pressing Escape, reopening confirmation, and recording the decision at
the two viewport sizes. [Desktop approval](desktop-approve.png) · [Mobile rejection](mobile-reject.png)

Deployed browser and authenticated Real mutation flows remain unverified
pending independent review of the DRAFT backend contracts and the capability gates.
