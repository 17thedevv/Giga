# 17T-57 — Agent artifact gallery evidence

**Status:** Partial implementation; issue remains open and PR remains Draft pending independent review and remaining acceptance evidence.

**Verified:** 2026-12-07, Asia/Bangkok

**Branch:** `feat/17t-57-agent-artifact-gallery`
**Base at start:** `7c636de7d70d48b1b589a5b2356b3b62f48b98ba` (`origin/main`)

## Delivered in this milestone

- Replaced the inline Demo artifact block with a semantic artifact gallery showing name, type, size, media type, status and a visible Demo label.
- Added bounded plain-text/Markdown Demo previews. React renders the content as text; active HTML is not rendered. Preview text is limited to 8,192 characters and fixture validation rejects unsupported MIME/status combinations.
- Added explicit pending, failed and expired Demo states. Download controls remain disabled and no artifact URL or fetch is introduced.
- Real run results now state that artifact listing, preview and download are unavailable until the reviewed backend capability exists. Reported IDs remain references only; no Demo fixture is displayed in Real mode.

## Validation performed

Commands run from the T57 worktree:

- `npm --prefix apps/web test -- --reporter=dot tests/agent-artifacts-panel.test.tsx tests/agent-workspace-ux.test.tsx` — **PASS**, 2 files / 49 tests.
- `npm --prefix apps/web test -- --reporter=dot` — **PASS**, 30 files / 508 tests. Existing React `act(...)` warnings were emitted by unrelated Chat/Auth tests.
- `npm --prefix apps/web run typecheck` — **PASS**.
- `npm --prefix apps/web run build` — **PASS**, Vite transformed 89 modules.
- `npm --prefix apps/web run test:production-security` — **PASS**, 1 JavaScript asset checked.
- `git diff --check` — **PASS** before staging.

## Security and contract boundaries

- No public API, DTO, event, auth, persistence or storage contract changed. The current Agent API and artifact capability remain DRAFT/unavailable.
- No endpoint, credentials, object-storage URL, external network request, upload, public share, export or code execution was added.
- Real artifact ownership, signed URL/streaming download, checksum/size validation, filename/content-disposition handling, revoke/expiry responses and cross-owner 404 remain backend-gated by 17T-75 and review of the DRAFT contract.
- Image payload preview is intentionally unavailable because this UI milestone has no verified image payload source. Unsafe/binary formats show an explicit unavailable message.

## Acceptance still open

- Manual desktop/mobile browser screenshots and visual checks were **not performed**: the available CUA browser providers were unavailable and the existing Chrome window could not be activated. No screenshot is claimed as evidence.
- Download failure/revocation/expiry, owner-scoped 404, checksum/size and malicious response filename/content-type tests require the reviewed backend download capability; they are not simulated here.
- Independent human peer review is required. Keep the PR Draft and the Linear issue open until review and remaining acceptance evidence exist.
