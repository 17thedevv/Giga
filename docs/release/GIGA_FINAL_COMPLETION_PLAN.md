# Giga final completion plan

**Status as of 2026-11-30: NOT READY — BLOCKERS REMAIN.** This plan records the
verified candidate, its implemented scope, and the gates that still require
external deployment or independent review.

## Verified source and integration

| Item | Verified value |
| --- | --- |
| Sprint entry baseline | `590611b28ec055e0162caf87c479b6b41c1cc960` |
| GitHub `main` at verification | `7cacaaaa61cb7ee2542ad2d12b6a275a0f8d811c` |
| Release branch | `build/17t-12-release-closure` |
| Candidate HEAD at implementation verification | `ddc752c95b5d09b67d3131545e3f02fca042f40f` |
| Product commits at implementation verification | Seven focused commits; listed in [sprint progress](GIGA_SPRINT_PROGRESS.md) |

The candidate includes the verified `main` snapshot and PR #49's source head.
It also incorporates the GigaChat frontend/backend work listed below. PR #53 remains a separate, diverged Draft stacked on PR #49; the #55 candidate contains newer operations/readiness code and smoke coverage, while broader 17T-87 scope remains open. PR #54 is Agent-only and outside Chat release scope. PR #55 is open as Draft on the published branch. Its CI-tested code revision is
`275894658225bc01a31454bc8a783d3307a00a34`; exact-revision backend, frontend,
workflow and Docker Compose Actions passed. The API remains DRAFT and no
contract freeze is claimed.

## Follow-up preflight — 2026-11-30

The checkout was at 66073471784b82e8398b7f0b8022233a0b659c2e; runtime source
remains ddc752c95b5d09b67d3131545e3f02fca042f40f. Both native browser
profiles passed together using the command
node infra/docker/tests/native-browser.mjs --cloud-demo against a fresh
disposable PostgreSQL 18 database. Docker and Podman are unavailable locally;
the GitHub Actions Docker smoke passed on the exact release revision, including
migration upgrade, roles, restart persistence, disposable restore and HTTPS.

Read-only DigitalOcean billing showed $0.00 month-to-date usage and a $0.00
estimated balance; the listed $5.00 credit is an Inference Cloud Trial, and
the default project showed no attached resources. No Droplet was provisioned.
See the GIGA_LIVE_DEPLOYMENT_EVIDENCE.md report for details.

## Feature inventory

| Area | Candidate state | Acceptance gap |
| --- | --- | --- |
| Authentication and account | Login/registration, session recovery, signout, responsive navigation and account controls implemented and exercised locally | Public HTTPS cookie/CSRF/session-expiry acceptance and independent review remain open |
| GigaChat | Persistent multi-turn SSE, model/reasoning controls, Stop/Retry/Regenerate, search/rename/delete, error recovery and safe Markdown | Real provider and public deployed browser evidence are absent |
| Skills and personalization | Create/edit/toggle Skills and persistent personalization paths are implemented and covered locally | Live deployment and independent acceptance remain open |
| BYOK | Credential create/validate/preference/delete flows; encrypted server storage and masked metadata UX | No public deployment/provider acceptance on the exact candidate |
| PostgreSQL | Migration 019 restores compatibility where usage columns already exist; API suite and exact-revision Docker migration checks passed | No production migration; independent D16 drill pending |
| Docker/operations | Compose, Nginx, roles, restart persistence, backup/restore and HTTPS smoke passed in isolated GitHub Actions | Local Docker unavailable; independent D16 reviewer drill pending |
| GigaAgent | Existing UI/control-plane/schema preserved; Cloud Demo feature gate hides unfinished Agent and runtime remains disabled | Isolated real execution, artifact delivery and security acceptance are not implemented/verified |

## Priorities and remaining effort

1. **P0 — independent review:** keep PR #55 Draft until review of the exact
   release revision is complete; no reviewer sign-off is claimed.
2. **P0 — GigaChat live acceptance:** use an approved HTTPS environment and
   bounded real-provider test; verify session/CSRF, account A/B isolation,
   persisted history, streamed delivery, Stop/Retry/Regenerate, quota/error UX,
   and secret redaction.
3. **P0 — operations acceptance:** complete the independent D16
   startup/restore rehearsal; exact-revision CI already passed HTTP/HTTPS,
   migration upgrade, restart persistence, role checks and disposable restore.
4. **P0 — human gate:** record independent peer review and cross-training.
5. **P2 — Agent:** preserve code and migrations; do not enable real execution
   until ADR-003, threat model, isolated runtime, cost controls, and operator
   evidence are approved.

The original task estimated a ten-hour sprint split across frontend, backend,
security, operations, QA, cloud rehearsal, documentation and release review.
Local implementation and evidence collection are complete for the work listed
in this branch. External gates have no reliable time estimate until an approved
deployment environment, reviewer and Docker-capable runner are available.

## Release acceptance criteria

Release acceptance is tracked in the [separate GigaChat and Full Giga checklist](GIGA_ACCEPTANCE_CHECKLIST.md).
The classification stays **NOT READY — BLOCKERS REMAIN** until all mandatory
GigaChat P0 gates and applicable independent review pass. Full Giga v0.2 has
additional Agent runtime and isolation requirements and cannot be inferred from
Chat acceptance.

See [test evidence](GIGA_TEST_EVIDENCE.md), [known limitations](GIGA_KNOWN_LIMITATIONS.md),
and the [final release report](GIGA_FINAL_RELEASE_REPORT.md) for the supporting
results and technical summary.
