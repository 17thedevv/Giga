# 17T-55 — Show GigaAgent step logs and verified outcome evidence UI

**Status:** Draft frontend MVP; independent review pending.\
**Branch:** `feat/17t-55-agent-verification-panel`\
**Base:** `origin/main` at `efd9cfd7bfa82bbd7539f8a0ae986a90075ac4f7`.\
**Code commit:** `7d3ba356092f202927a268e0ee509142b240172d`.\
**Owner:** Thư (`thuac`) · **Backend/DTO Reviewer:** Trà.

## Scope and architecture

This change adds a trustworthy **Verification Evidence & Step Logs** panel for GigaAgent runs (`apps/web`) without inventing backend endpoints, modifying `apps/api/**` or `packages/contracts/**`, or adding cloud/terminal capabilities:

1. **Authoritative verification evidence (`GET /api/v1/agent/runs/:id`):**
   - Renders authoritative `run.status`, `run.result.verifiedChecks` (`passed`, `failed`, `not_run`), and `run.error` with clear verdict badges (`Verified checks passed`, `Partial verification`, `Verification failed`, `Interrupted (cancelled)`, `No verification evidence`, `In progress`, `Unknown status`).
   - Explicitly separates historical SSE events from the authoritative `GET /runs/:id` terminal state. Conflicting historical events (`run.completed` vs authoritative `failed`) raise a visible reconciliation alert and defer to authoritative run state.
   - **Never marks a run verified from `"exit 0"` log text alone:** If tool output contains `"exit 0"` / pass-like wording without backend-confirmed `verifiedChecks`, the verdict stays **`No verification evidence`** and displays an explicit warning both at the panel header and inside the step detail drawer.
2. **Observed step list and accessible detail drawer:**
   - Derives step items from supported `17T-50` SSE replay events (`tool.started`, `tool.completed`, `tool.failed`, `plan.updated`, `run.status`, `run.completed`, `run.failed`, and additive `unsupported` events) in Real mode, and from Demo fixtures in Mock mode (clearly badged `Demo Simulation`).
   - Supports keyboard navigation across steps (`ArrowUp`, `ArrowDown`, `Home`, `End`, `aria-pressed`) and closes the detail drawer on `Escape` or `Close` while restoring focus to the selected step button.
   - Marks started steps lacking completion/failure records before termination or stream interruption as **`Interrupted`**.
3. **Feature-gated `GET /runs/:id/steps` pagination:**
   - `GET /api/v1/agent/runs/:id/steps` remains a DRAFT proposal (`17T-77` not implemented on backend). In Real mode, the panel displays an explicit **`Paginated step-history API pending (Draft / 17T-77)`** gate with a disabled `Load older steps (Pending API)` control, never calls `/steps`, and never falls back silently to Mock data.
4. **Redaction, sanitization, and client rendering caps:**
   - Redacts API keys/credentials, JWT/Bearer tokens, DB URLs, lease/worker tokens (`lease_token`, `worker_id`, `lease_*`), private reasoning (`<thinking>`, `chain_of_thought`, `private_reasoning`, `reasoning_trace`), server/host paths (Unix `/var`, `/home`, `/etc`, `/root`, `/tmp`, `/opt`, `/proc`; Windows drive & UNC paths), and ANSI/control sequences while preserving safe workspace-relative paths.
   - Caps rendered steps (`100`), verified checks (`100`), summaries (`500` chars), and detail logs (`4,000` chars / `80` lines) with visible truncation notices, and renders all text inertly in React (zero HTML interpretation).

## Threat model and controls

| Surface | Threat / failure mode | Control implemented | Validation |
| --- | --- | --- | --- |
| Verification authority | Claiming verified success from `"exit 0"` tool text or stale `run.completed` SSE event | Verdict computed strictly from authoritative `GET /runs/:id` (`run.status` + `run.result.verifiedChecks`); explicit conflict and exit-0 warnings | `agent-verification-panel.test.tsx` (exit-0 without checks; conflicting historical `run.completed` vs authoritative `failed`) |
| Tool stdout / logs | Credential, lease token, private reasoning, server path, ANSI escape, or HTML/script injection | `redactAgentLogText()` strips ANSI/controls, redacts credentials/leases/reasoning/host paths; React renders plain text only | `agent-verification-panel.test.tsx` (redaction suite + `<script>` DOM check) |
| Resource / memory abuse | Excessive steps, long outputs, oversized check arrays | Hard caps: `MAX_VERIFICATION_STEPS = 100`, `MAX_VERIFIED_CHECKS = 100`, `MAX_STEP_DETAIL_CHARS = 4000`, `MAX_STEP_DETAIL_LINES = 80` with explicit truncation UI | `agent-verification-panel.test.tsx` (120 lines & 125 steps capping tests) |
| Unimplemented Draft API | Calling unimplemented `GET /runs/:id/steps` or silently falling back to Mock in Real mode | Explicit `draft_pending_backend` feature gate with disabled pagination button; zero fetch calls to `/steps`; Real/Demo strictly isolated | `agent-verification-panel.test.tsx` (Real mode integration + `401`/`404` tests) |
| Partial / unknown runtime states | Crashing on unknown status/event or hiding incomplete execution | Unknown statuses -> `unknown_status` warning; unknown SSE events -> safe `unknown` item; unmatched `tool.started` on terminal/interrupted run -> `interrupted` | `agent-verification-panel.test.tsx` (cancelled partial run, `unsupported` event, unknown status) |
| Accessibility & responsive layout | Inaccessible step drawer, keyboard traps, mobile overflow | Native `<button aria-pressed>` step rows with `Arrow`/`Home`/`End` navigation, `Escape` close with focus return, responsive single-column mobile layout (`>= 44px` targets) | `agent-verification-panel.test.tsx` + Desktop (`1280x800`) & Mobile (`390x844`) browser QA |

## Implementation and test mapping

- `apps/web/src/features/agent/agent-verification-model.ts`: pure redaction, capping, step derivation (`deriveStepsFromEvents`, `deriveStepsFromDemoTimeline`), and authoritative verdict/reconciliation model (`buildVerificationEvidenceModel`).
- `apps/web/src/features/agent/AgentVerificationPanel.tsx`: accessible step list, detail drawer, authoritative checks list, reconciliation/exit-0 warnings, and feature-gated `GET /steps` banner.
- `apps/web/src/features/agent/AgentRunTimeline.tsx`: additive optional `onEventsSnapshot` observer callback passing validated `17T-50` SSE events and observation phase to sibling verification UI without altering timeline behavior.
- `apps/web/src/features/agent/AgentRealViews.tsx`: mounts `AgentVerificationPanel` in `AgentRealRunView` fed by authoritative `GET /runs/:id` and `AgentRunTimeline` snapshot (reset per `runId`).
- `apps/web/src/features/agent/AgentRunView.tsx`: replaces Demo verification tab inline block with `AgentVerificationPanel` while preserving existing Demo selectors.
- `apps/web/src/styles/workspace.css`: theme-tokenized responsive `.g-agent-verify*` styles.
- `apps/web/tests/agent-verification-panel.test.tsx`: 9 comprehensive test suites covering redaction, capping, passing/failed/partial/missing checks, exit-0 non-verification, historical conflict, partial/cancelled/unknown states, keyboard navigation, HTML safety, Real-mode SSE integration, `GET /steps` gate, and `401`/`404`.

## Local verification evidence

Environment: Windows, Node/npm in `D:\duan\Giga-17T55`. Verified on exact code commit `7d3ba356092f202927a268e0ee509142b240172d`.

| Command | Result |
| --- | --- |
| `npm ci --prefix apps/web` | PASS (148 packages) |
| `git diff --check` & `git diff --cached --check` | PASS |
| `npm run typecheck --prefix apps/web` | PASS (`tsc --noEmit`, 0 errors) |
| `npm test --prefix apps/web -- tests/agent-verification-panel.test.tsx` | PASS (1 file, 9/9 tests) |
| `npm test --prefix apps/web -- tests/agent-verification-panel.test.tsx tests/agent-run-timeline.test.tsx tests/agent-real-views.test.tsx tests/agent-workspace-ux.test.tsx tests/agent-change-review.test.tsx` | PASS (5 files, 117/117 tests) |
| `npm test --prefix apps/web -- --reporter=dot` | PASS (28 files, 493/493 tests, 0 failed) |
| `npm run build --prefix apps/web` | PASS (87 modules; JS 392.26 kB / 111.95 kB gzip; CSS 49.49 kB / 9.23 kB gzip) |
| `npm run test:production-security --prefix apps/web` | PASS (1 JavaScript asset scanned) |
| `npm audit --prefix apps/web --omit=dev` | PASS (0 production vulnerabilities) |
| `node --test .agents/scripts/validate-git-workflow.test.mjs` | PASS (6/6) |
| `node .agents/scripts/validate-skills.mjs` | PASS |
| Frontend lint | Not configured in `apps/web/package.json` |

## Live browser QA evidence (Desktop & Mobile)

Executed against local Vite dev server (`http://127.0.0.1:5181/agent/runs/run-golden-react`) serving commit `7d3ba356092f202927a268e0ee509142b240172d` (server stopped immediately after QA):

- **Desktop `1280x800` (Warm Light & Warm Dark):**
  - Verified `Demo Simulation` badge, `Verified (Demo fixture)` verdict, authoritative status bar (`completed`, `3 passed · 0 failed · 0 not run`), 3 checks (`TypeScript Typecheck`, `Production Build`, `Unit Tests`), 9 observed steps, and interactive step detail drawer (`Step 6: Run sandbox command`, `1.42 s`; `Step 7: Run tests`, `2.15 s`).
  - Verified keyboard `ArrowDown` navigation and `Escape` close restoring empty drawer prompt, clear Light & Dark contrast, and `0px` horizontal overflow.
- **Mobile `390x844`:**
  - Verified single-column stacking (detail drawer cleanly below step list), step touch target height `86px` (`>= 44px`), and `0px` horizontal overflow.
- **Console / Network:** `0` console errors, `0` failed network requests (`50/50` OK).

## Limitations and handoff

- Real-mode `GET /api/v1/agent/runs/:id/steps` pagination remains intentionally gated pending backend `17T-77` and contract review; no unapproved endpoint is called.
- Live deployed Cloud sandbox execution is not operational or claimed.
- Keep PR **Draft** until Trà completes independent Frontend/DTO/Security review. Do not merge or deploy.


## December 5 master continuation and redaction remediation

Resumed existing head `8d207a3`; retained the verification panel, SSE observation, authoritative GET run interpretation and disabled draft step-pagination path. No backend/DTO or cloud gate was changed. Codex performed this continuation under the user's master execution request; recorded owner and intended human reviewer remain as above, with no approval claimed.

A new regression initially FAILED: serialized JSON with quoted `lease_token`, `worker_id`, `api_key` and `private_reasoning` fields preserved their synthetic private values in displayed logs. Existing unquoted key=value tests did not cover this shape. A bounded-purpose quoted-field redactor now consumes escaped quoted values and truncated quoted fields before existing sanitization; Windows drive paths using forward slashes are redacted as well. Safe output remains inert text. This does not replace server-side redaction or authorize sending secrets to clients.

Fresh Windows Node 24.20.0/npm 11.19.0 checks:

- Clean `npm ci --prefix apps/web`, typecheck and build: PASS; lockfile unchanged.
- Focused Agent UI suite: PASS, 5 files and 118 tests after remediation (117 baseline tests plus the new quoted-metadata regression).
- Full `npm test --prefix apps/web -- --reporter=dot`: PASS, 28 files and 494 tests, zero failures.
- Production-bundle security check: PASS, one JavaScript asset. Existing React act warnings were not suppressed. npm install reported the pre-existing development-only ws advisory; no unrelated dependency upgrade bundled.
- `git diff --check`: PASS.

New PR CI is pending publication. No fresh browser/deployed acceptance, actual Cloud sandbox, provider call or terminal capability was exercised. Historical desktop/mobile fixture evidence above remains historical. Keep Draft for independent review; step-history pagination and live isolation still require their separate backend/security gates.
