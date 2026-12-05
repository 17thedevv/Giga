# Runtime dependency remediation — 2026-12-05

Issue: [17T-94](https://linear.app/17thedev/issue/17T-94/patch-giga-api-runtime-dependency-advisories). Existing PR: [#61](https://github.com/17thedevv/Giga/pull/61). Implementation by Codex under the user's master execution request; recorded Linear owner 17thedev, intended peer reviewer Thư. No human approval claimed.

## Findings and minimal changes

Baseline head: `4990e5e66f042a001488c3fe02d5cce30bddd42a`. Fresh `npm audit --omit=dev --json` and `npm audit --json` both exited 1 with two findings (one high, one low). This supersedes the historical clean-audit claim without invalidating the old CI runs.

- [GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f): cross-spawn Windows command-injection bypass affects 7.x before 7.1.1, including the previously pinned 7.1.0. Set the existing cross-env override to 7.1.1. Reachable chain: argon2 0.45.1 → cross-env 10.1.0 → cross-spawn.
- [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w): minimatch cache poisoning affects 11.0.6–11.0.9; fixed in 11.0.10. Pin E2B's transitive minimatch to 11.0.10. Chain: E2B 2.66.0 → glob 14.0.6 → minimatch.

Only those two lockfile package entries changed. E2B 2.66.0 and tar 8.0.2 remain unchanged. No routes, DTOs, database migrations, feature gates or production settings changed. API remains DRAFT. The execution ledger was moved to separate [bootstrap PR #63](https://github.com/17thedevv/Giga/pull/63) to keep this security patch scoped.

## Local checks

Environment: Windows, Node 24.20.0, npm 11.19.0. Commands run in this branch's `apps/api` directory, after the patch:

| Command/check | Outcome |
|---|---|
| `npm install --package-lock-only --ignore-scripts` | PASS; two package entries updated, zero audit findings |
| `npm ci` | PASS; clean install, 91 packages added, zero findings |
| `npm audit --omit=dev` | PASS; zero vulnerabilities |
| `npm audit` | PASS; zero vulnerabilities including development dependencies |
| `npm run typecheck` | PASS, exit 0 |
| `npm run build` | PASS, exit 0 |
| `node --import tsx --test tests/agent/agent-e2b-provider.test.ts tests/agent/agent-sandbox.test.ts` | PASS, 85 tests, zero failures/skips; deterministic/mocked provider only |
| E2B SDK import, literal cross-spawn process argument, minimatch cache-isolation probe | PASS, exit 0 |
| `git diff --check` | PASS |

The minimatch probe calls the matcher with a parsed own `__proto__` option then checks that an unrelated default-options call remains case-sensitive. The process-argument probe starts Node with the literal argument `literal & value` and verifies it arrives unchanged; it is a compatibility smoke check, not exhaustive Windows shell exploit coverage. No real E2B or LLM request was made.

Lockfile SHA-256 after clean install and checks: `8de46754917c9920fa5fb692d40e7ad787ece55c870166905a8ee8f357947a08`. The install did not introduce any further lockfile changes beyond the reviewed two-entry patch. npm emitted install-script policy notices for argon2 and esbuild; installation and the listed checks completed successfully. Linux CI must still exercise native authentication/build compatibility.

## CI and gates

Baseline-only CI (not evidence for the refreshed dependency head): [backend/PostgreSQL](https://github.com/17thedevv/Giga/actions/runs/47049690002), [Compose](https://github.com/17thedevv/Giga/actions/runs/47049690001). Both were directly verified successful on the baseline SHA.

Refreshed code head `5e15da439298aacc8154486491fa6aef9e1ad100` passed [Node 22/PostgreSQL backend CI](https://github.com/17thedevv/Giga/actions/runs/47492706278), [Compose CI](https://github.com/17thedevv/Giga/actions/runs/47492706402), and Git workflow checks. The subsequent documentation-only commit moves the ledger to its separate PR; those linked checks attest the dependency code revision, not an untested later code change.

Docker is not available in this Windows session, so local Compose was not run. Full database suite was not rerun against pg-mem as a substitute for PostgreSQL. No live provider isolation, production audit, migration, budget initialization or deployment was attempted. Human peer review and explicit merge/release authorization remain required.
