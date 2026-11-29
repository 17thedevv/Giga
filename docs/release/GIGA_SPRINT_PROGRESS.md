# Giga final sprint progress

**Checkpoint:** 2026-11-30 · **CI-tested release revision:** `275894658225bc01a31454bc8a783d3307a00a34` · **Classification:** NOT READY — BLOCKERS REMAIN

## Baseline and integration

- Verified the sprint checkout, branch and initial source before implementation.
- Sprint entry baseline: `590611b28ec055e0162caf87c479b6b41c1cc960`.
- GitHub `main` was read directly at `7cacaaaa61cb7ee2542ad2d12b6a275a0f8d811c`; it is included in the candidate history.
- At the initial report checkpoint, work was performed on `build/17t-12-release-closure`; other checkouts were preserved. No push, merge, cloud provisioning, production write or PR creation had occurred at that checkpoint.
- PR #49 source (`35321bcd8291b7d234e7a406add7d6fe08135de2`) is present in the candidate ancestry. PR #53 remains a separate, diverged Draft; #55 contains newer operations/readiness code and smoke coverage but does not make 17T-87 complete. PR #54 remains Agent-only.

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
| `5d3b4f0` | Fix the Docker startup smoke expectation to check the latest defined migration (019), not stop at migration 017. |

The candidate preserves Agent source and historical migrations. Cloud Demo hides
unfinished Agent navigation and rejects direct access; actual Agent execution
is disabled.

## Verification recorded

- API: typecheck and build passed; `npm test --prefix apps/api` reported **668 passed, 0 failed, 0 skipped** against disposable PostgreSQL 18.4 on loopback. API production dependency audit reported zero vulnerabilities.
- Web: typecheck passed; full suite reported **24 files / 424 tests passed**; Cloud Demo production build passed with `VITE_CLOUD_DEMO=true`; production bundle security scan passed for one JavaScript asset.
- Infrastructure unit/configuration tests reported **19/19 passed** and shell syntax checks **4/4 passed** with Git Bash configured. Docker and Podman were unavailable locally.
- Native browser history: an earlier paired run exposed stale selectors in the deterministic profile; after the harness fix, that profile passed separately with `--fixture-only`.
- Follow-up on 2026-11-30: both the Chat-disabled and deterministic-provider profiles passed together in one `--cloud-demo` invocation against a fresh disposable PostgreSQL 18 database. The PostgreSQL cluster was stopped and removed after the run.
- Exact-revision GitHub Actions on `2758946`: backend, frontend, Git workflow validation and Docker Compose smoke all passed. Docker CI passed clean build/startup, fresh and 016-upgrade migrations, role boundaries, restart persistence, disposable backup/restore, browser fixtures, operations checks and HTTPS. The artifact is linked in [test evidence](GIGA_TEST_EVIDENCE.md).
- Browser test scope covered signup/sign-in, protected deep links, HttpOnly cookie handling, streamed multi-turn conversations, controls, history persistence on refresh, rename/search/delete, Skills, personalization, BYOK, mobile navigation/theme, session recovery, and Agent/mock gating. The fixture provider was local and made no Gemini call.
- Local command evidence is in [test evidence](GIGA_TEST_EVIDENCE.md); GitHub Actions results are linked there separately. CI and local fixtures are not public-cloud acceptance.

## External status checked

- PR #49: open, Draft; head `35321bcd8291b7d234e7a406add7d6fe08135de2`; exact-head Backend/Docker/Git Workflow passed. Review requested from `17thedevv`; formal review and D16 remain pending.
- PR #53: open, Draft; head `d3711fb58775bd726650907c0573e69be465b111`; stacked on PR #49 and diverged from #55. The candidate has a newer operations implementation; remaining 17T-87 scope is open.
- PR #54: open, Draft; head `19962acd3791b7061cec6afd2bc648df0d372293`; Agent-only and excluded from the Chat candidate.
- PR #55: open, Draft; code checkpoint `275894658225bc01a31454bc8a783d3307a00a34`; documentation checkpoint `663ebccd070586da803ca78bdfc0709512c74fbe` passed all four exact-head workflows. Review requested from `Edtc235200732-create`; formal review remains pending. Check the latest PR SHA before deployment.
- Linear 17T-12: In Progress. 17T-92: In Progress. 17T-87: Todo. 17T-54: In Review.
- Linear 17T-65 browser E2E is In Progress; assignee is unchanged. Docker CI now records the Chat/browser and HTTPS fixture journeys, while Agent blank-workspace/run replay and repeated stable-run evidence remain outstanding.

## Remaining blockers and next actions

DigitalOcean read-only preflight on 2026-11-30 showed $0.00 month-to-date
usage, a $0.00 estimated balance, and $5.00 Inference Cloud Trial credit.
The Droplets page showed no current inventory, and the default project had no
attached resources. The owner superseded the former USD 40 budget with a USD 20
inclusive maximum and confirmed dates, deletion after verified backup/restore,
SSH/TLS choices, Gemini call/token limits and the Windows backup destination.
Independent review, D16, Gemini credential/provider controls, encryption-key
recovery and live acceptance remain pending. See the deployment evidence file.

1. Obtain independent peer review on PR #55; keep it Draft until review is complete.
2. Complete the remaining 17T-65 Agent replay and stable-run/CI evidence; keep the issue In Progress until acceptance and review are complete.
3. Complete the independent D16 Docker startup/restore rehearsal.
4. Complete approved public HTTPS and bounded real-provider GigaChat acceptance. Keep Full Giga blocked until isolated Agent execution is independently verified.

Public deployment, real provider, independent review, the D16 rehearsal and
public-cloud backup/restore remain **NOT RUN or PENDING** as detailed in
the [acceptance checklist](GIGA_ACCEPTANCE_CHECKLIST.md). No completion percentage
is claimed.
