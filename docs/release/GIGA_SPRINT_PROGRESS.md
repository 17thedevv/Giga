# Giga final sprint progress

**Checkpoint:** 2026-11-30 · **Candidate:** `ddc752c95b5d09b67d3131545e3f02fca042f40f` · **Classification:** NOT READY — BLOCKERS REMAIN

## Baseline and integration

- Verified the sprint checkout, branch and initial source before implementation.
- Sprint entry baseline: `590611b28ec055e0162caf87c479b6b41c1cc960`.
- GitHub `main` was read directly at `7cacaaaa61cb7ee2542ad2d12b6a275a0f8d811c`; it is included in the candidate history.
- At the initial report checkpoint, work was performed on `build/17t-12-release-closure`; other checkouts were preserved. No push, merge, cloud provisioning, production write or PR creation had occurred at that checkpoint.
- PR #49 source (`35321bcd8291b7d234e7a406add7d6fe08135de2`) is present in the candidate ancestry. PR #53 remains a separate stacked Draft, and PR #54 remains a separate Agent-only Draft.

## Implementation checkpoints

| Commit | Change |
| --- | --- |
| `6523a09` | Restore migration upgrade compatibility with forward migration 019; update API dependency set, bounded operational timeouts and PostgreSQL fixtures. |
| `aa5e41f` | Complete the Cloud Demo Chat workflows across account/navigation, conversations, safe Markdown, Skills, personalization and BYOK; set the Cloud Demo build flag. |
| `f2c6c27` | Add browser coverage for instructions and BYOK use. |
| `12ddf86` | Verify persisted mock-provider preference is ignored. |
| `8c29124` | Sign in before session smoke checks. |
| `d64dd11` | Repair native browser Chat acceptance selectors and diagnostics; add stable Skill-instructions selector and fail-fast stream check. |
| `ddc752c` | Make the Chat stream unit-test model fixture deterministic and independent of test order. |

The candidate preserves Agent source and historical migrations. Cloud Demo hides
unfinished Agent navigation and rejects direct access; actual Agent execution
is disabled.

## Verification recorded

- API: typecheck and build passed; `npm test --prefix apps/api` reported **668 passed, 0 failed, 0 skipped** against disposable PostgreSQL 18.4 on loopback. API production dependency audit reported zero vulnerabilities.
- Web: typecheck passed; full suite reported **24 files / 424 tests passed**; Cloud Demo production build passed with `VITE_CLOUD_DEMO=true`; production bundle security scan passed for one JavaScript asset.
- Infrastructure unit/configuration tests reported **19/19 passed** and shell syntax checks **4/4 passed** with Git Bash configured. Docker and Podman were unavailable locally.
- Native browser history: an earlier paired run exposed stale selectors in the deterministic profile; after the harness fix, that profile passed separately with `--fixture-only`.
- Follow-up on 2026-11-30: both the Chat-disabled and deterministic-provider profiles passed together in one `--cloud-demo` invocation against a fresh disposable PostgreSQL 18 database. The PostgreSQL cluster was stopped and removed after the run.
- Browser test scope covered signup/sign-in, protected deep links, HttpOnly cookie handling, streamed multi-turn conversations, controls, history persistence on refresh, rename/search/delete, Skills, personalization, BYOK, mobile navigation/theme, session recovery, and Agent/mock gating. The fixture provider was local and made no Gemini call.
- Evidence for each command, environment and limitation is in [test evidence](GIGA_TEST_EVIDENCE.md). These results are local; none is public-cloud acceptance.

## External status checked

- PR #49: open, Draft; head `35321bcd8291b7d234e7a406add7d6fe08135de2`; independent review and D16 remain pending. Historical Docker/CI evidence is from a different revision and its artifact expired 2026-11-23.
- PR #53: open, Draft; head `d3711fb58775bd726650907c0573e69be465b111`; still based on PR #49 and not included in this candidate.
- PR #54: open, Draft; head `19962acd3791b7061cec6afd2bc648df0d372293`; Agent-only and excluded from the Chat candidate.
- Linear 17T-12: In Progress. 17T-92: In Progress. 17T-87: Todo. 17T-54: In Review.
- Linear 17T-65 browser E2E is now In Progress; assignee is unchanged. The issue records the local candidate and partial browser evidence. Agent blank-workspace/run replay coverage, two successive stable runs, CI artifact, issue branch/PR and review remain outstanding.

## Remaining blockers and next actions

DigitalOcean read-only preflight on 2026-11-30 showed $0.00 month-to-date
usage, a $0.00 estimated balance, and $5.00 Inference Cloud Trial credit.
The Droplets page showed no current inventory, and the default project had no
attached resources. No hosting budget, domain, SSH key, Gemini key/spend cap,
or reviewed storage decision was available. See the deployment evidence file.

1. Review the completed deployment guide, live evidence, report materials, demo script, and release-summary updates.
2. Run `git diff --check`, review the exact documentation diff, and commit only the requested docs/README files.
3. Complete the remaining 17T-65 Agent replay and stable-run/CI evidence; keep the issue In Progress until acceptance and review are complete.
4. Obtain independent review, exact-candidate CI and the D16 Docker startup/restore drill.
5. Complete approved public HTTPS and real-provider GigaChat acceptance. Keep Full Giga blocked until isolated Agent execution is independently verified.

Public deployment, real provider, current-candidate Docker, exact-candidate CI,
independent review and backup/restore are **NOT RUN or PENDING** as detailed in
the [acceptance checklist](GIGA_ACCEPTANCE_CHECKLIST.md). No completion percentage
is claimed.
