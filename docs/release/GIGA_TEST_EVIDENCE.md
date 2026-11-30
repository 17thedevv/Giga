# Giga test evidence

**Evidence updated:** 2026-11-30

**Release branch:** `build/17t-12-release-closure`
**CI-tested release revision:** `275894658225bc01a31454bc8a783d3307a00a34`
**Runtime source tested locally:** `ddc752c95b5d09b67d3131545e3f02fca042f40f`

**GitHub `main` observed:** `7cacaaaa61cb7ee2542ad2d12b6a275a0f8d811c`

The local results below prove only the named environments. PR #55 was later
published as Draft; exact-revision GitHub Actions evidence is recorded below.

## Local source checks

| Scope | Command | Result |
| --- | --- | --- |
| API tests | `npm test --prefix apps/api` | **668 passed, 0 failed, 0 skipped** against disposable PostgreSQL 18.4 on loopback |
| API types | `npm run typecheck --prefix apps/api` | PASS |
| API build | `npm run build --prefix apps/api` | PASS |
| API production dependencies | `npm audit --omit=dev` from `apps/api` | PASS; 0 vulnerabilities reported |
| Web tests | `npm test --prefix apps/web` | **24 files, 424 tests passed** after the test-order fixture fix |
| Web types | `npm run typecheck --prefix apps/web` | PASS |
| Web Cloud Demo build | PowerShell: `$env:VITE_CLOUD_DEMO='true'; npm run build --prefix apps/web` | PASS; Vite built 80 modules; JavaScript output approximately 370.82 kB |
| Web production bundle check | `npm run test:production-security --prefix apps/web` | PASS; one JavaScript asset scanned |
| Infrastructure unit/config tests | PowerShell: `$env:GIGA_TEST_SH='C:\Program Files\Git\bin\bash.exe'; node --test infra/docker/tests/config.test.mjs infra/docker/tests/backup.test.mjs infra/docker/tests/monitor.test.mjs` | **19/19 passed** |
| Infrastructure shell syntax | Existing script syntax checks with Git Bash | **4 passed** |

API/browser PostgreSQL used a fresh disposable local cluster; the test cluster
was stopped and removed. The browser flow used headless Chrome and loopback
HTTP. No Gemini key, live provider, public cloud, or production database was
used.

## Native browser evidence

The runner requires an explicit disposable loopback PostgreSQL database. The
paired command shape was:

```powershell
$env:GIGA_NATIVE_BROWSER_SMOKE = '1'
$env:TEST_DATABASE_URL = '<loopback disposable PostgreSQL test database>'
$env:CHROME_BIN = '<installed Chrome executable>'
node infra/docker/tests/native-browser.mjs --cloud-demo
```

After repairing stale selectors and instructions-input targeting, the fixture
profile passed its registered browser scenarios. Coverage included account
registration/login, protected deep links, HttpOnly session cookie, new and
multi-turn conversations, incremental SSE, model/reasoning controls, Stop,
Retry, Regenerate, refresh/history persistence, fixture provider error recovery,
rename/search/delete, Skill create/toggle, personalization persistence, BYOK
create/preference/validation/delete, mobile navigation/theme/session recovery,
Cloud Demo Agent gating, account settings and logout. No third-party provider
request was made.

The Chat-disabled profile passed in an earlier two-profile
`--cloud-demo` invocation. That same invocation then failed in the deterministic
profile because the browser test targeted stale selectors; the test harness
was corrected, and the deterministic profile was rerun separately with
`--fixture-only`. On 2026-11-30, a fresh disposable PostgreSQL 18 cluster was
used for a paired `--cloud-demo` invocation that exited 0. Both Chat-disabled
and deterministic-provider profiles passed. The cluster was stopped and its
temporary directory removed. This was local Chrome over loopback HTTP; no
Gemini request or provider spend occurred.

## Current-candidate gaps

| Check | Status | Reason |
| --- | --- | --- |
| Exact-SHA GitHub Actions CI | PASS | All four workflows passed on `2758946`; see run links below |
| Docker Compose build/start and HTTP/HTTPS smoke | PASS in CI; NOT RUN locally | Isolated GitHub Actions runner; Docker and Podman executables remain unavailable on this workstation |
| Candidate backup and disposable restore | PASS in Docker CI | Isolated disposable database; independent D16 startup/restore rehearsal remains pending |
| Public HTTPS browser acceptance | NOT RUN | No authorized deployment environment used |
| Real Gemini/provider response | NOT RUN | Fixture provider only |
| Real Agent sandbox, output artifact and isolation | NOT RUN | Agent execution is disabled and no sandbox was provisioned |
| Independent peer review / cross-training D16 | PENDING | No reviewer sign-off or D16 drill evidence |

## Historical CI evidence — not current-candidate evidence

PR #49's implementation SHA `01c21d242614120dfcf9ec90b12429817fbdd2a7` had
GitHub Actions evidence recorded in
[`docs/evidence/17T-92-local-iaas.md`](../evidence/17T-92-local-iaas.md):

- Backend CI: 652 tests passed with PostgreSQL and no skips.
- Docker Compose smoke: 6 configuration checks, 17 HTTP/container checks and
  5 HTTPS checks passed.
- Git workflow validation passed.
- The sanitized artifact expired on 2026-11-23. Public HTTPS, live provider and
  cloud recovery were not covered.

PR #49 remains Draft; its source is included in the release candidate, but independent review and D16 remain pending. PR #53 remains a separate, diverged Draft. The release candidate contains newer operations/readiness code and smoke coverage in its own history; broader 17T-87 audit and live Agent cost-reconciliation scope remains open.

## Exact-revision GitHub Actions

PR #55 was open as Draft at the exact checked source checkpoint `275894658225bc01a31454bc8a783d3307a00a34`.
The smoke assertion fix was introduced in `5d3b4f0`; the exact checked source checkpoint passed Backend CI, Frontend CI, Git workflow validation and Docker Compose smoke:

- [Backend CI #121](https://github.com/17thedevv/Giga/actions/runs/46302485767)
- [Frontend CI #95](https://github.com/17thedevv/Giga/actions/runs/46302485845)
- [Git workflow validation #285](https://github.com/17thedevv/Giga/actions/runs/46302485843)
- [Docker Compose smoke #27 and its redacted artifact](https://github.com/17thedevv/Giga/actions/runs/46302485842) — artifact ID `15326741040`, expires 2026-12-13.

Docker CI passed the fresh-database and upgrade-from-016 startup checks through
migration 019; PostgreSQL role and denied-write checks; restart persistence;
backup/restore; deterministic browser and SSE checks; operations checks; and
HTTPS, Secure/HttpOnly/SameSite cookies, CSRF and logout checks. The smoke test
had expected migration 017 as the final schema version; it now asserts the
latest defined migration. The isolated fixtures made no live provider calls.
