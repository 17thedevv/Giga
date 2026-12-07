# 17T-95 responsive audit — local API fixture

Scope: UI remediation over `f25e7a4` plus this commit's Composer/Skills patch. This is a loopback-only browser audit of the built application using real Hono/auth routes, an explicitly isolated pg-mem database and the existing deterministic provider. No production database, provider call, cloud sandbox or external write was used. It is not production/PostgreSQL/TLS acceptance.

## Findings and remediation

| ID | Route / viewport | Finding | Change | Actual verification |
|---|---|---|---|---|
| UI-95-01 / P1 | Chat / 320x568 | Absolute-positioned model/reasoning controls overlapped the Skills row | Put input/actions, model controls and Skills into separate grid rows; keep Send at least 44px high | Actual before/after screenshots; nine Light viewport measurements show separated rows; final Dark DOM measurement: Send 44px, controls bottom 455.2, Skills top 461.2 |
| UI-95-02 / P2 | Populated Skills / 320x568 | Grid's fixed 320px minimum overflowed its ~250px content area; the root document alone hid this nested overflow | Clamp the grid minimum to the available width | Before: grid client/scroll 250/320 and view 314/352; after: 250/250 and 314/314. Before/after screenshots captured |

Screenshots were captured and inspected during remediation: [Chat before](17T-95/chat-light-320x568-before.jpg), [Chat after](17T-95/chat-light-320x568-after.jpg), [final Dark Chat](17T-95/chat-dark-320x568.jpg), [Skills before](17T-95/skills-light-320x568-before.jpg), [Skills after](17T-95/skills-light-320x568-after.jpg), [Dark Skills](17T-95/skills-dark-320x568.jpg), [Settings](17T-95/settings-light-320x568.jpg), [Agent](17T-95/agent-light-320x568.jpg). Only synthetic local content is shown. The first Chat after image precedes the final 44px touch-target refinement; the Dark image and final geometry confirm that refinement.

## Executed checks and limits

[Measurement data](17T-95/layout-measurements.json) includes baseline checks and the final 45 Light (`light-final`) plus 45 Dark checks for Chat, Agent, Settings, populated Skills and Personalization. Sizes: 320x568, 375x812, 390x844, 430x932, 768x1024, 1024x768, 1280x800, 1440x900, 1920x1080. Final checks found no document or inspected main/section/grid horizontal overflow and no source selector. This is not an assertion that every possible interactive state, dialog, vertical clipping, pairwise overlap, long transcript, loading/error state or keyboard path passed.

Real local registration/login and creation of a custom Skill were exercised through HTTP/browser UI; the Skill was returned by the server. Agent showed backend-disabled Ask/Plan/Execute/runtime states without simulated results. Existing synthetic fixtures stayed outside the production bundle.

Browser zoom 125/150/200: NOT VERIFIED. IAB Ctrl-plus left CSS viewport/DPR unchanged; no simulated CSS scale is reported as browser zoom. Full deployed multi-account/session/CSRF/provider acceptance remains open. The Settings usage screen correctly rejected malformed pg-mem aggregate counts (`used` was an array), displaying an error; no valid-usage or PostgreSQL PASS is claimed from this local fixture. Real PostgreSQL/Compose verification is separate.

Local validation: focused Chat/Skills generation tests 63/63; frontend build/typecheck and production bundle scan passed; browser harness syntax/diff checks passed. Earlier full suite 509/509 precedes the layout patch; exact-head CI must verify the patch. React act warnings in existing generation tests remain non-failing warnings.

## Reproduction

Build API and web using their checked-in npm scripts, then run from the repository root:

```powershell
$env:GIGA_LOCAL_UI_AUDIT='1'
apps/api/node_modules/.bin/tsx.cmd infra/docker/tests/local-ui-audit.mts
```

The test-only server binds only `127.0.0.1:4181`, refuses any configured `TEST_DATABASE_URL` and explicitly asserts pg-mem. Its seed identity/credential are public synthetic fixture values; no real credential is required. Browser visits `http://127.0.0.1:4181/login`. Stop the process after the audit. Production images do not include this server. The previous ad-hoc runner was verified, then the tracked runner was started successfully; no production migration is involved.

## Compose remediation

Head `4551f10` passed Frontend/Git CI but failed Compose because the browser harness expected the retired stored source selector and blanket-hidden Agent UI. Head `f25e7a4` retained those corrections but failed with artifact detail `test is not defined` in the newly added assertion; fixed to use the existing query helper. New Compose assertions preserve auth/session/provider checks, require disabled Cloud Execute/runtime capabilities, and detect Composer overlap/44px action targets and nested Skills overflow. No security guard is removed. The next exact-head Compose run is required; neither failed run is counted as PASS.

### Linux Compose follow-up — 2026-12-07

Head 7c37818 passed Frontend CI 47739766397 and Git workflow 47739766353. Compose 47739766416 progressed past real browser auth/deep-link/logout and then failed the newly added populated Skills 320px assertion. Local IAB geometry had passed with its different scrollbar/font metrics; do not generalize that to Linux Chrome. Added wrapping to card badges/status/actions and the Skills tab row, min-width zero and safe wrapping for long unbroken metadata; retained the grid clamp. The CI assertion now reports safe numeric container geometry if it fails. Local Skills tests 13/13, build/bundle scan/diff passed. Exact-head Linux Compose must be rerun; its result is still pending, not PASS.
