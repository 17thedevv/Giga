# Giga final completion plan

The release candidate starts from the fetched Cloud Demo v1 commit
`af97db6a92d427962b483a7b113c9b60dbf2803e`. It contains current
`origin/main` commit `7cacaaaa61cb7ee2542ad2d12b6a275a0f8d811c` and
the full [PR #49](https://github.com/17thedevv/Giga/pull/49) head
`35321bcd8291b7d234e7a406add7d6fe08135de2`. The integration branch is
`build/17t-12-final-release`, tracked under [17T-12](https://linear.app/17thedev/issue/17T-12).
The sprint combines several issue scopes on that branch for integrated release
validation. Each independent change still requires review.

| Scope | Baseline | Release work |
| --- | --- | --- |
| Auth and account | Session cookie, login, registration, logout and guarded routes | Explicit account actions and session recovery. Verify live browser behavior. |
| Chat | Persisted SSE, Stop, Retry, Regenerate and model capabilities | Owner-scoped rename, pageable history, safe Markdown, unavailable-model and quota UX, and stream resilience. |
| Skills and BYOK | Skills and personalization settings, Gemini credentials and preference endpoints | Verify real request composition, masked settings and browser persistence. |
| Deployment | Co-hosted web and API behind Nginx, PostgreSQL 16, migration 017, backup and disposable restore scripts | Integrate operations readiness, verify role grants and persistence, and rehearse recovery. |
| Agent | Control-plane, UI, and migrations are present | Gate the Cloud Demo UI and keep execution disabled. |

[PR #53](https://github.com/17thedevv/Giga/pull/53) adds private readiness, redacted
logging and monitoring. Its exact head `d3711fb58775bd726650907c0573e69be465b111`
passes its own CI against #49. Recheck the combined candidate. Draft
[PR #54](https://github.com/17thedevv/Giga/pull/54) is Agent-only and remains
outside the Chat release. All three PRs still need independent review.

## Priorities and time budget

- **P0.** Close release-path defects, keep security boundaries intact, and verify account, conversation, Chat, Skills, BYOK and Cloud Demo gating.
- **P0.** Verify real PostgreSQL, Docker HTTP and HTTPS, migration 017, restart persistence, and backup and disposable restore with recorded evidence.
- **P0.** Obtain independent review and exact-candidate CI. Use an authorized cloud environment and bounded Gemini test for deployment acceptance.
- **P1.** Improve account and accessibility within supported operations. Defer advanced items that threaten the verification window.
- **P2.** Preserve Agent code and schema. Defer real execution, Memory, RAG and Plugins while P0 gates remain open.

The brief allocates about ten hours. Target 60 minutes for baseline integration,
120 for frontend, 90 for backend, 60 each for security, operations, system QA and
cloud rehearsal, and 45 each for documentation and the final gate. Independent
checks run in parallel so that release validation keeps its allotted time.

## Release acceptance

The [acceptance checklist](GIGA_ACCEPTANCE_CHECKLIST.md) requires end-to-end
GigaChat behavior on an exact candidate, verified account and tenant boundaries,
rehearsed recovery, and independent review. Docker, local fixture, real Gemini,
CI, and public cloud evidence each apply to the environment that produced them.
