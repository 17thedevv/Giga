# 17T-51 — V1 Chat pagination stabilization

Scope: repair existing conversation pagination and clarify loaded-item search under the owner's V1 feature freeze. No new module, dependency, endpoint, DTO, auth or storage behavior.

Base: `7c636de7d70d48b1b589a5b2356b3b62f48b98ba`; branch `fix/17t-51-chat-pagination`. Recorded frontend owner: Thư; intended peer reviewer: Trà. Review remains absent.

## Changes

- Deduplicate both previously displayed IDs and repeated IDs within an appended page.
- Synchronously lock a page request, fence stale page errors, and prevent an old request's cleanup from unlocking its replacement. Invalidate pending list/page work on unmount and reset paging state when refreshing the first page.
- Label search as filtering loaded conversations only; retain opaque backend cursors and existing pagination API.

## Validation

- Focused `npm --prefix apps/web test -- --reporter=dot tests/chat-pagination.test.tsx`: 3/3 pass. Covers three pages, opaque cursors, duplicate IDs, local-only search, stale rejection after route change and old request completion while its replacement is pending.
- `npm --prefix apps/web run typecheck`: pass.
- Full web tests: 505/505 pass across 30 files; production build: pass (88 modules); production bundle security: pass (1 JavaScript asset); diff check: pass.
- `npm --prefix apps/web audit --json`: one high development dependency finding in transitive `ws`; existing routing PR #72 includes the reviewed-candidate lockfile remediation. This branch does not duplicate that patch. Release integration must rerun the audit on the combined tree.

## Remaining acceptance

Desktop/mobile browser, keyboard journey, deletion during pagination, auth failure scenarios and final combined release verification remain required. This milestone is partial 17T-51 acceptance; keep the issue open and PR Draft. Existing Chat generation/Stop/Retry/Regenerate behavior is retained. No provider call, deployment, real user data or cloud resource was used.
