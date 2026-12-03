# 17T-54 — Agent code change review and read-only diff panels

**Status:** Draft frontend MVP; independent review pending.\
**Branch:** `feat/17t-54-agent-change-review`\
**Base:** `main` at `7cacaaaa61cb7ee2542ad2d12b6a275a0f8d811c` (merged PR #52 / 17T-53).
**Code commit:** `f37c53c3585d179a64e91f0dd68c765fe7a801f8`.

## Threat model and trust boundaries

This change renders change summaries and structured diff samples in the Agent run UI. Paths, counts, revision labels, structured hunks, and line text are treated as untrusted input at the projection boundary. React renders source as text. No source is interpreted as HTML, executed, applied, committed, pushed, approved, or deployed. Copy is an explicit user action and is limited to projected sample data.

Demo examples are deterministic frontend fixtures and are labeled as synthetic. Only the known `run-golden-react` fixture is available through an own-key `Map` lookup. The legacy abbreviated `diffPreview` string is not accepted as a patch source. Run summary metadata and fixture patch data must agree on path and status before any file is projected.

Real mode has no reviewed file-diff API route in the current contract. Its panel states that the feature is unavailable and never uses Demo fixtures, regardless of capability metadata. Backend-authoritative file-change review remains dependent on 17T-74 and its reviewed DTO/authorization contract. This PR adds no API route, contract, database, or cloud behavior.

## Attack surface and controls

| Surface | Attack / failure | Control | Validation |
| --- | --- | --- | --- |
| File paths and summary metadata | Traversal, absolute/drive/UNC paths, credential-like names, duplicate paths, file-parent collision, invalid status/count | Reuse workspace-relative path validation; reject conflicting/unsafe records as a whole; project allowlisted fields | `agent-diff-model.test.ts`: credential-shaped paths; duplicate identities, parent collisions, summary mismatch; invalid hunk/count cases |
| Structured line text | HTML/script-looking source, ANSI/control sequences, embedded line breaks, credential-shaped text | Sanitize untrusted text; remove terminal controls; reject embedded line separators; render as React text | `agent-diff-model.test.ts`: sanitizes credentials/terminal controls; rejects mixed line endings; `agent-diff-viewer.test.tsx`: renders HTML-like source inertly |
| Patch structure | Contradictory ranges/counts, unsorted hunks, false complete totals, malformed no-newline markers | Validate hunk ordering and old/new counts; complete samples must match computed counts and status | `agent-diff-model.test.ts`: malformed hunk counts/order and contradictory complete totals |
| Resource use | Many files, long lines, newline-dense patches, excessive hunks/rows, oversized clipboard text | Bound files (100), per-file diff text (64 KiB), aggregate text (256 KiB), hunks (80), lines/rows (2,000), line length (8,192 chars), expanded context (200), copy (32 KiB) | `agent-diff-model.test.ts`: newline-dense rows, line lengths, byte/file limits, oversized copy |
| Copy action | Partial excerpt mistaken for an applicable full patch; clipboard denial falsely reported as success | Label partial copies as excerpts; label provenance and revisions; disable unavailable/binary/oversized copy; report failure | `agent-diff-viewer.test.tsx`: labeled excerpt, provenance copy, unavailable copy, clipboard denial/fallback |
| Mode and fixture selection | Real run accidentally displays synthetic patch or inherited fixture registry property | Distinct Real unsupported component; only Demo route obtains known fixture via `Map`; no diff endpoint call | `agent-change-review.test.tsx` and `agent-real-views.test.tsx`: Real/Demo isolation and capability metadata cannot enable an unreviewed route |
| UI interaction | Keyboard-only user cannot choose files, toggle layout, fold context, or copy; narrow viewport overflows | Native buttons, focus-visible states, explicit labels/live announcements, responsive single-column layout | Viewer/component tests cover keyboard-operable buttons and selection; responsive CSS reviewed. No browser visual test was available. |

Summary totals include only files with both known counts; incomplete metadata is visibly reported as unavailable rather than coerced to zero. Same-basename files remain separate because identity uses the full path. Deleted-file state explicitly says the path is not current.

## Implementation and regression-test mapping

- `apps/web/src/features/agent/agent-diff-model.ts`: bounded validation/projection, hunk line-number derivation, count reconciliation, complete/partial distinction, safe copy serialization, and linear split-row alignment.
- `apps/web/src/features/agent/agent-diff-fixtures.ts`: deterministic synthetic examples for created, modified, deleted, same-basename, Unicode/space paths, partial patches, binary, and oversized content.
- `AgentDiffFileList.tsx`, `AgentDiffViewer.tsx`, and `AgentChangeReview.tsx`: accessible file chooser, unified/side-by-side presentation, foldable context, safe explicit copy, status/empty/unavailable states, and Real-mode unsupported panel.
- `AgentRunView.tsx`, `AgentRealViews.tsx`, and `workspace-fixtures.ts`: Demo integration and Real unsupported state; no use of a guessed Real diff endpoint.
- `apps/web/tests/agent-diff-model.test.ts`: path and DTO validation, counts/ranges, malformed structures, partial vs complete, sanitization, bounded data, serialization, unknown fields, and row alignment.
- `apps/web/tests/agent-diff-viewer.test.tsx`: rendering, Unicode/whitespace, split/unified, folding, keyboard access, clipboard outcomes, and unavailable states.
- `apps/web/tests/agent-change-review.test.tsx`: mult-file selection, statuses, route/run reset, summary consistency, fixture own-key lookup, and Real/Demo isolation.
- `apps/web/tests/agent-real-views.test.tsx`: Real API remains unavailable even if `sandboxFiles` metadata says available without a reviewed diff route.
- `apps/web/tests/agent-workspace-ux.test.tsx`: updates existing golden-flow selectors for the semantic file buttons.

## Verification evidence

Environment: Windows PowerShell, Node/npm from the repository environment. Commands below were run on the implementation source at code commit `f37c53c3585d179a64e91f0dd68c765fe7a801f8`. The documentation-only commit and final GitHub Actions results are recorded in the PR/final handoff after push.

| Command | Result |
| --- | --- |
| `npm ci --prefix apps/web` | PASS; lockfile install, 0 vulnerabilities (one upstream deprecation warning) |
| `npm run typecheck --prefix apps/web` | PASS |
| `npm test --prefix apps/web -- --reporter=dot` | PASS; 26 files, 466 tests |
| `npm run build --prefix apps/web` | PASS; 84 modules; JS 481.94 kB / 130.39 kB gzip; CSS 39.09 kB |
| `npm run test:production-security --prefix apps/web` | PASS; scanned 1 JavaScript asset |
| `npm audit --prefix apps/web --audit-level=moderate` | PASS; 0 vulnerabilities |
| `node --test .agents/scripts/validate-git-workflow.test.mjs` | PASS; 6 tests |
| `node .agents/scripts/validate-skills.mjs` | PASS |
| `git diff --check` and `git diff --cached --check` | PASS before implementation commit |
| Frontend lint | Not configured in `apps/web/package.json` |
| Browser/E2E and screenshots | Not run: this checkout has no configured browser runner or browser automation connection. Responsive CSS and interaction behavior have component-level coverage only. |
| Deployed Real API | Not tested or claimed; the Real diff route is not implemented. |
| GitHub Validate Git Workflow | PASS on `09ebe92d95e5695f2b3222448bbdfe3d28c1d33e`; [run #276](https://github.com/17thedevv/Giga/actions/runs/42981846015) |
| GitHub Frontend CI | PASS on `09ebe92d95e5695f2b3222448bbdfe3d28c1d33e`; [run #88](https://github.com/17thedevv/Giga/actions/runs/42981846166) |

The suite emits existing React `act()` warnings in unrelated Chat/BYOK tests; all 466 tests passed. No production deployment was performed.

## Review and delivery

Draft PR #54 is open at https://github.com/17thedevv/Giga/pull/54. The two GitHub Actions runs above passed on the PR head when this evidence update was prepared. A following documentation-only commit will trigger CI again; verify that exact final head before handoff. Intended independent reviewer: Trà. Keep the PR Draft until review. Do not merge or deploy. Linear 17T-54 should remain In Review after the Draft PR and evidence are linked.

## Limitations and follow-up

- The current UI demonstrates safe presentation using clearly marked Demo samples. It does not prove that an Agent backend persisted, authorized, or returned these patches.
- Real-mode change review requires 17T-74 to define and implement an authenticated, workspace/run-scoped DTO and endpoint, then frontend integration and backend authorization review.
- Browser screenshots, mobile visual QA, and authenticated Real API tests were not available in this session.
- Independent API/DTO and UX review remain open.

## Review remediation — 5856366350

**Finding review:** [PR review #5856366350](https://github.com/17thedevv/Giga/pull/54#pullrequestreview-5856366350) · **Implementation commit / reviewed code HEAD:** `1bdd74ab9f819a5b2f04d3b598e303b8ce1736ef`.

### DIFF-STATE-01 — Created/deleted side contradictions

The prior projector rejected additions in deleted files and deletions in created files, but still allowed context rows or nonempty hunks on a side the status said did not exist. This let the viewer claim a created file had no before revision while showing old-side content, including in a partial preview.

`parsePreview()` now enforces status invariants for both complete and partial samples at the projection boundary:

- `created` requires the canonical empty old range (`oldStart: 0`, `oldCount: 0`) and accepts only additions plus a no-final-newline marker for the `after` side.
- `deleted` requires the canonical empty new range (`newStart: 0`, `newCount: 0`) and accepts only deletions plus a no-final-newline marker for the `before` side.
- Contradictory context/addition/deletion rows, noncanonical absent-side ranges, and markers naming a missing side reject the entire change set. Invalid patches do not reach the viewer or clipboard; they are not silently converted to partial content.
- Modified files continue to accept context, additions, deletions, multiple hunks, and valid before/after/both no-newline markers.

### DIFF-HUNK-02 — Complete multi-hunk gap consistency

Previously only hunk start ordering was checked, so a complete patch could omit a change between hunks and still be called complete and copied as a patch.

The parser normalizes nonempty one-based ranges and zero-count boundary ranges, rejects overlapping/decreasing ranges, and for each adjacent pair of `complete` hunks requires the omitted unchanged-line span to match on the old and new sides. Starts and counts are bounded to 10 million before boundary/gap arithmetic. This permits line shifts accounted for by represented additions/deletions, and permits unchanged source outside the hunks. `partial` excerpts still allow unequal omitted spans but remain explicitly partial and copy only as a labeled excerpt. A rejected complete patch is rejected atomically and has no copyable projection.

### DIFF-STATUS-03 — Strict status validation

The summary status check previously used `String(item.status)`, which accepted arrays such as `['created']`, then projected the original array through a type cast. The projector now uses an exact runtime type guard: only the strings `created`, `modified`, and `deleted` are accepted. No unchecked cast or coercive status conversion remains. Arrays, objects, `null`, `undefined`, numbers, booleans, case variants, and whitespace variants reject before rendering or copy.

### Regression coverage

`apps/web/tests/agent-diff-model.test.ts` adds deterministic cases for created/deleted context and opposite-side content, nonzero absent-side ranges, partial contradictions, no-newline markers on missing sides, valid created/deleted/modified patches, exact status acceptance/rejection, equal and unequal complete gaps, insertion/deletion line shifts, zero-count hunk boundaries, overlap/decreasing ranges, partial unequal gaps, and complete-vs-excerpt copy labels.

`apps/web/tests/agent-diff-viewer.test.tsx` verifies that created/deleted unified and split rows render only on existing sides, and that shifted multi-hunk line numbers agree in both layouts. `apps/web/tests/agent-change-review.test.tsx` verifies malformed status and contradictory partial patches show an invalid-state message without source content or copy controls. The prior 466 tests remain; the full suite now has 476 passing tests.

### Verification for the fix commit

| Command | Result |
| --- | --- |
| `npm ci --prefix apps/web` | PASS; 0 vulnerabilities; upstream `whatwg-encoding` deprecation warning |
| `npm run typecheck --prefix apps/web` | PASS |
| Focused diff tests (`agent-diff-model`, `agent-diff-viewer`, `agent-change-review`) | PASS; 3 files, 54 tests |
| `npm test --prefix apps/web -- --reporter=dot` | PASS; 26 files, 476 tests |
| `npm run build --prefix apps/web` | PASS; 84 modules; JS 482.37 kB / 130.51 kB gzip; CSS 39.09 kB |
| `npm run test:production-security --prefix apps/web` | PASS; scanned 1 JavaScript asset |
| `npm audit --prefix apps/web --audit-level=moderate` | PASS; 0 vulnerabilities |
| `node --test .agents/scripts/validate-git-workflow.test.mjs` | PASS; 6 tests |
| `node .agents/scripts/validate-skills.mjs` | PASS |
| `node .agents/scripts/validate-git-workflow.mjs` | PASS for branch, PR title/body, base `7cacaaaa61cb7ee2542ad2d12b6a275a0f8d811c`, and implementation HEAD above |
| `git diff --check` | PASS |
| GitHub Frontend CI | PASS on implementation commit above; [run #90](https://github.com/17thedevv/Giga/actions/runs/42997282511) |
| GitHub Validate Git Workflow | PASS on implementation commit above; [run #279](https://github.com/17thedevv/Giga/actions/runs/42997282548) |

The full suite continues to emit unrelated React `act()` warnings from Chat/Auth/BYOK tests; all tests pass. Browser/mobile screenshots remain unavailable because this environment has no browser runner/executable. No deployed Real API integration is claimed. Real diff support remains dependent on 17T-74.

The evidence-only follow-up commit changes no application code; its exact PR head and GitHub checks are verified in the PR and delivery handoff. PR #54 remains Draft and Linear 17T-54 remains In Review. No backend, contract, database, deployment, or merge change was made.

## Review remediation — 5857044887

**Finding review:** [PR review #5857044887](https://github.com/17thedevv/Giga/pull/54#pullrequestreview-5857044887) · **Implementation commit:** `94267288acf58e879e605bf42c559331642377ab`.

### DIFF-LEADING-04 — Leading omitted-span validation at hunk 0

In `parsePreview()` (`apps/web/src/features/agent/agent-diff-model.ts`), boundary tracking previously initialized `priorOldEndBoundary` and `priorNewEndBoundary` to `-1` and enforced equal omitted spans only when `hunkIndex > 0`. As a result, a `complete` patch could silently omit edits before its first hunk — including a `modified` hunk with unequal leading offsets (e.g. `oldStart: 5, newStart: 8`), a `created` file starting past line 1 (`newStart > 1`), a `deleted` file starting past line 1 (`oldStart > 1`), or misaligned zero-count boundary coordinates at hunk 0.

`parsePreview()` now initializes both prior end boundaries to `0` (representing the start-of-file boundary before line 1) and checks `omittedOldLines === omittedNewLines` for every hunk in `complete` patches, including hunk 0:

- `modified` `complete` patches with equal leading offsets (such as `@@ -5,1 +5,2 @@`) and canonical zero-count start/mid-file boundaries (`@@ -0,0 +1,1 @@`, `@@ -4,0 +5,1 @@`, `@@ -1,1 +0,0 @@`, `@@ -5,1 +4,0 @@`) continue to pass without requiring unchanged leading source lines inside the hunk.
- `modified` `complete` patches with unequal leading spans or misaligned zero-count boundary starts are rejected atomically and produce no renderable diff or copyable patch.
- `created` `complete` patches must start at `newStart: 1` (because the empty old-side boundary is `0`), and `deleted` `complete` patches must start at `oldStart: 1` (because the empty new-side boundary is `0`).
- `partial` excerpts continue to allow unequal leading spans and non-initial starts, remaining explicitly labeled as partial and copyable only as excerpts.

### Regression coverage

- `apps/web/tests/agent-diff-model.test.ts`: adds deterministic positive and negative coverage for unequal leading offsets (both directions), valid equal leading context with `modified`, `created` with `newStart > 1`, `deleted` with `oldStart > 1`, valid and invalid zero-count BOF/mid-file boundaries, multi-hunk `created`/`deleted` gaps, and `partial` leading-offset excerpts remaining excerpt-only on copy.
- `apps/web/tests/agent-diff-viewer.test.tsx`: verifies valid `modified` complete patches with equal leading offsets render accurate line numbers in both unified and side-by-side layouts.
- `apps/web/tests/agent-change-review.test.tsx`: verifies invalid leading-gap `modified` and late-start `created` complete patches fail atomically with `invalid-changes-message` and expose neither diff content nor copy controls.

### Verification for the DIFF-LEADING-04 fix commit

| Command | Result |
| --- | --- |
| `git diff --check` | PASS |
| `npm run typecheck --prefix apps/web` | PASS |
| Focused diff tests (`agent-diff-model`, `agent-diff-viewer`, `agent-change-review`) | PASS; 3 files, 57 tests |
| `npm test --prefix apps/web -- --reporter=dot` | PASS; 26 files, 479 tests |
| `npm run build --prefix apps/web` | PASS; 84 modules; JS 482.36 kB / 130.51 kB gzip; CSS 39.09 kB |
| `npm run test:production-security --prefix apps/web` | PASS; scanned 1 JavaScript asset |
| `npm audit --prefix apps/web --omit=dev --audit-level=moderate` | PASS; 0 production vulnerabilities |
| `npm audit --prefix apps/web --audit-level=moderate` | FAIL (exit 1): 1 pre-existing devDependency advisory (`ws` 8.22.0, `GHSA-37g9-w4hg-h9qr`, `dev: true` only; lockfile untouched by PR #54) |
| `node --test .agents/scripts/validate-git-workflow.test.mjs` | PASS; 6 tests |
| `node .agents/scripts/validate-skills.mjs` | PASS |
| Frontend lint | Not configured in `apps/web/package.json` |
| Post-sync with `origin/main` (`f9f81cc`, merge commit `dc0d1811fc48611891411b04d04bc8decefbb828`) | PASS: `typecheck`, focused diff tests (3 files, 57 tests), full web suite (27 files, 482 tests), `build` (85 modules; JS 392.17 kB / 111.92 kB gzip; CSS 42.87 kB), `test:production-security`, `validate-git-workflow`, `validate-skills`; PR diff vs `main` stays exact 15 files |
| GitHub Actions on updated PR head | Verified on GitHub after push (`Frontend CI`, `Validate Git Workflow`, and `Local Docker Compose smoke`) |

The full web suite continues to emit pre-existing unrelated React `act()` warnings in Chat/Auth/BYOK tests; all 482 tests passed after syncing with `main` (479 on pre-sync base `7cacaaa`). Syncing `main` into `feat/17t-54-agent-change-review` via a forward merge commit (no rebase or force-push) brought in the repository's `docker-smoke.yml` harness from `main` without altering the PR's 15-file diff scope. No backend, API contract, lockfile, database, deployment, or merge change was made.

## Browser acceptance QA (Desktop & Mobile) and self-review remediation

**Final verified code SHA:** `367bfdd730181826885bf0b098acaca11f258d66` (builds on `DIFF-LEADING-04` fix `94267288acf58e879e605bf42c559331642377ab`, forward sync with `main` `dc0d1811fc48611891411b04d04bc8decefbb828`, and theme-contrast fix `88dfbc116e2f3b45bf7d0d43a479f552532f527b`).

### Additional confirmed findings from self-review & browser QA

| Finding | Root cause | Resolution | Regression test |
| --- | --- | --- | --- |
| Light-theme diff contrast (`workspace.css`) | `.g-agent-diff-hunk__rows` hardcoded `background: #070D18` while diff rows inherited `color: var(--giga-text)` (`#302e29` in default Light theme), making source text nearly invisible. | Changed `.g-agent-diff-hunk__rows` to `background: var(--giga-bg, #0B1220)` matching `.g-agent-source-code` and `.g-markdown-code-block`. | Verified live in browser across Desktop (`1280×800`, Light & Dark) and Mobile (`390×844`, Light). |
| Contradictory header count on rejected change sets (`AgentChangeReview.tsx`) | When `!projection.ok` (`invalid-change-set` or `too-many-files`), the header still rendered `0 files changed in this Demo summary · Reported +0 / −0 lines` above the alert. | Render `Demo change summary unavailable` in the header whenever `!projection.ok`. | `agent-change-review.test.tsx`: asserts `Demo change summary unavailable` and absence of `0 files changed` for invalid/oversized sets. |
| Stale copy/fold state on prop change (`AgentDiffViewer.tsx`) | `copyState` and `expandedContextKey` only reset when callers changed React `key`, leaving stale status if `AgentDiffViewer` rerendered directly with a new `file`. | Added `useEffect` resetting `copyState` and `expandedContextKey` on `file.key` change. | `agent-diff-viewer.test.tsx`: verifies `copy-diff-status` clears and copy disables when rerendering to a binary file. |
| Demo context-folding coverage (`agent-diff-fixtures.ts`) | None of the `run-golden-react` fixtures had a context block exceeding 6 lines, so large-diff folding could not be exercised interactively in Demo mode. | Expanded `src/utils/index.ts` hunk 2 to 8 unchanged context lines (`@@ -10,8 +11,8 @@`, preserving `+2 / −1`, `complete`, and `\ No newline at end of file`). | `agent-change-review.test.tsx` (`fold-context-1-0`) + live Desktop/Mobile browser QA. |

### Complete Phase 5 verification (at code SHA `367bfdd730181826885bf0b098acaca11f258d66`)

| Command | Result |
| --- | --- |
| `git diff --check` | PASS |
| `npm ci --prefix apps/web` | PASS (148 packages installed; upstream `whatwg-encoding@3.1.1` deprecation warning) |
| `npm run typecheck --prefix apps/web` | PASS (`tsc --noEmit`, exit 0) |
| Focused Agent diff tests (`agent-diff-model.test.ts`, `agent-diff-viewer.test.tsx`, `agent-change-review.test.tsx`) | PASS; 3 files, **59 tests** |
| Agent real & workspace tests (`agent-real-views.test.tsx`, `agent-workspace-ux.test.tsx`) | PASS; 2 files, **86 tests** |
| `npm test --prefix apps/web -- --reporter=dot` | PASS; **27 files, 484 tests** (pre-existing unrelated React `act()` warnings in Chat/Auth/BYOK tests) |
| `npm run build --prefix apps/web` | PASS; 85 modules; JS `392.26 kB` / `111.95 kB` gzip; CSS `42.88 kB` |
| `npm run test:production-security --prefix apps/web` | PASS; scanned 1 JavaScript asset |
| `npm audit --prefix apps/web --omit=dev` | PASS; 0 production vulnerabilities |
| `npm audit --prefix apps/web` | FAIL (exit 1): 1 pre-existing devDependency advisory (`ws@8.22.0`, `GHSA-37g9-w4hg-h9qr`, `dev: true`; lockfile untouched by PR #54) |
| `node --test .agents/scripts/validate-git-workflow.test.mjs` | PASS; 6 tests |
| `node .agents/scripts/validate-skills.mjs` | PASS |
| `node .agents/scripts/validate-git-workflow.mjs` | PASS on `origin/main` (`f9f81cc`) .. final PR HEAD |
| Frontend lint | Not configured in `apps/web/package.json` |

### Complete Phase 6 browser acceptance evidence (Desktop & Mobile)

Executed against local Vite dev server (`http://127.0.0.1:5179/agent/runs/run-golden-react`, built-in webview browser; no Playwright config exists in the repository):

- **File change summary & explicit Demo labeling:** Verified `Sandbox File Changes Summary`, `11 files changed in this Demo summary · Known totals +211 / −5 across 9 of 11 files; counts unavailable for 2`, `Demo sample data`, `Demo sample · read-only`, and read-only disclaimer footer.
- **Unified & Side-by-side viewers (`1280×800`, Light & Dark themes):** Verified `src/utils/index.ts` (`Complete sample +2 / −1`), clean Before/After column alignment, legible high-contrast text in both Light and Dark themes, and 0px horizontal overflow.
- **Multi-file navigation, Created, Deleted, Unicode, Binary, Too-large & Unavailable:** Verified switching across `src/App.tsx` (partial excerpt), `src/components/index.ts` vs `src/utils/index.ts` (same basename), `docs/Release notes à lire.md` (created + Unicode `Bonjour, Giga Agent 👋`), `docs/old setup guide.md` (deleted + explicit non-existent after-file banner), `assets/logo.png` (binary, copy disabled), `src/large-preview.ts` (too-large, copy disabled), and `src/without-patch.ts` (unavailable, copy disabled).
- **Large-diff folding (live UI):** Verified `[data-testid="fold-context-1-0"]` starts collapsed (`aria-expanded="false"`, `Show 2 hidden unchanged lines`, `const seconds` hidden), expands on click (`aria-expanded="true"`, `Collapse unchanged context`, `const seconds` visible), and collapses back cleanly on second click.
- **Copy patch behavior (live UI):** Verified clicking `Copy patch` on `src/utils/index.ts` announces `Copied the validated Demo patch snippet.` in `[data-testid="copy-diff-status"]`, switching to `src/App.tsx` resets the live status and updates the button to `Copy excerpt`, and unavailable/binary/too-large files disable copy.
- **Keyboard navigation:** Verified `Tab` + `Enter` selects `src/utils/index.ts` from `agent-diff-file-list` and `Tab` + `Space` toggles `Unified` → `Side by side`.
- **Mobile (`390×844`, Light theme):** Verified single-column stacking of file list above diff viewer, vertical `BEFORE`/`AFTER` split stacking with expanded context folding, readable `>= 42px` controls, legible Light-theme diff lines, and 0px horizontal overflow.
- **Real mode fail-closed check:** Toggling to `REAL` mode redirected `/agent` and `/agent/runs/run-golden-react` fail-closed to `/login` with zero Demo diff viewer/fixture rendering (`[data-testid="file-diff-viewer"]` count = 0). No local authenticated Real backend server was running (`GET /api/v1/auth/me` returned expected failure); full authenticated Real-mode panel isolation (`AgentRealChangeReviewPanel`) is covered by `agent-real-views.test.tsx`.
- **Console errors:** `0` JavaScript console errors across all Demo acceptance flows.

### Remaining limitations

- Real-mode code change review remains intentionally fail-closed until `17T-74` defines and implements an authenticated, workspace/run-scoped diff API and DTO contract.
- Authenticated Real-mode run rendering in a live browser requires a running authenticated backend + PostgreSQL stack (covered in CI by `Local Docker Compose smoke` and in frontend tests by `agent-real-views.test.tsx`).
- `npm audit --prefix apps/web` (with devDependencies) reports 1 pre-existing advisory on `ws@8.22.0` (`GHSA-37g9-w4hg-h9qr`, `dev: true` only); lockfile upgrades are tracked outside PR #54.
- PR #54 stays **Draft** and Linear `17T-54` stays **In Review** pending Trà's independent review and approval; no merge or deployment has been performed.
