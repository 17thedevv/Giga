# Giga Key backend closure

## Rollout gate for the academic demo

The running December 3 revision enables Chat and sets `CHAT_MAX_OUTPUT_TOKENS=1024`. Its total provider-attempt and cumulative token controls have not been verified. A daily limit on admitted Chat generations cannot enforce the academic-demo ceiling. Among other differences, one generation can make several provider attempts and the UTC window can reset during the demo.

PR 60 now implements that separate fail-closed path in migration 022 and at the outbound platform Gemini boundary. It reserves each actual platform attempt and its maximum allowed output before dispatch, including retries and pool failovers. The shared non-resetting budget rejects a 21st attempt, any request above 1,024 output tokens, or reservation beyond 20,480 combined. It survives restart and never refunds a reservation after timeout, cancellation or ambiguous failure. The production migration deliberately leaves the budget row empty: the owner must first reconcile prior provider use and insert the reviewed starting allowance. Keep the candidate deployed with `CHAT_ENABLED=false` until that reconciliation and initialization are complete. A missing, paused, exhausted or unreachable ledger fails closed. A billing alert is not a hard cap. Keep authorization, model/provider restrictions, and budget limits separate from GitHub and user request quotas.

Confirm the enforcement path's behavior with deterministic fixtures and record the approved provider project and private credentials through the owner's process. A provider billing alert is not a hard cap. Signed rollout approval and authenticated live acceptance remain separate. Never use an existing user's key or rotate platform keys to work around the call ceiling.

## Compatibility and recovery

Migrations 020, 021 and 022 are additive. Older API versions do not enforce the provider budget; migration 022's database trigger also prevents an older API from moving a generation into streaming. Keep Chat paused during application rollback and never roll back the live database to replace application code. Reconcile the daily generation window and the separate provider budget before restoring Gemini access.

The December 3 baseline restore authenticated the encrypted archive from the workstation, loaded a disposable database, verified migration 19 and checked PostgreSQL grants. Review the operator evidence before any deployment of 020 or 021. The approved hosting cutoff is December 7 at 07:00 Bangkok time.

## December 3 operator evidence

- Restored SSH access on the existing firewall using the current operator IPv4 /32. Readback showed all SSH source rules restricted to /32. Host inspection showed the API image tag at f9f81cc8dfd4d83b201a05303b97be5e596bfb13. API, Nginx and PostgreSQL were healthy. The migration container exited 0. A redacted 60-line API/Nginx sample contained zero counted fatal or error events.
- The encrypted off-host archive taken at 13:08 Bangkok was 224,604 bytes. SHA-256 5c8cd273db39734a2ff014e9c35700e8f4cedee3e993e84e0996a3b2f78a090e. Authenticated decryption, a disposable restore and the role assertions passed. A separate network-isolated PostgreSQL 16 restore verified schema version 19, four synthetic demo accounts, two owned demo conversations, four linked demo generations and zero orphan messages.
- The scheduled task referenced a removed versioned PowerShell executable and a later run reported the file-not-found code. The December 1 execution log was unavailable. Restored the daily job with a stable launcher. Running it through Task Scheduler produced a new authenticated encrypted archive and exit 0. An isolated failure simulation produced a redacted failure record and exit 1.
- Aligned the local deadline to December 7 at 07:00 Bangkok. The scheduled deadline check verifies recovery and records that the operator must handle authorized teardown. Demo data and its volume remain under the existing recovery and retention rules.

## Review and regression evidence

Reviewed admission, provider-attempt fencing, credential selection and replacement, interruption handling, owner metadata, and the additive upgrade from existing chat data. The replica-drift regression uses independent PostgreSQL connections, one matching process configuration, and one conflicting process configuration. The matching instance can admit only up to the stored limit. The conflicting instance returns a safe 503, records no charge and performs no provider work.

Node 22 and PostgreSQL 16 passed all 97 focused tests, with zero skips, failures or cancellations. Typecheck, build and whitespace checks passed. PostgreSQL operations passed in that Linux run. The native Windows operations timeout previously occurred in the filesystem-backed database-size probe. The earlier backend CI failure came from an unchanged Agent reconciliation test requiring its first database accounting write within 25 ms. That exact GitHub attempt passed on retry, and four isolated runs passed on baseline main. The test and production timeout settings were preserved.

## Final PR 60 head: December 3

- Reviewed and verified SHA `2067fabc70a6607bef70c8e63eeb278eaf7b6e60`. All four required GitHub workflows passed: Backend CI (Node 22.23.5/PostgreSQL 16.16), Frontend CI, Docker Compose smoke and Git workflow validation.
- Backend CI passed all 688 tests with zero failures, cancellations or skips. Added PostgreSQL regressions cover two independent API pools competing for the last provider call, rejection before dispatch, every key-pool failover, durable reservation after interruption/restart, unavailable/paused ledger failure, migration preservation, runtime ACLs, no production seed and old-API rollback fencing.
- Local Windows API and frontend checks passed typecheck/build; the frontend suite passed 424 tests. The API memory-only suite is not a substitute for PostgreSQL: it reproduces 18 baseline Agent SQL-function fixture failures and one baseline pg-mem migration-index fixture failure. The exact final-head PostgreSQL CI is green.
- No candidate migration was applied to production. The deployed SHA remains `f9f81cc8dfd4d83b201a05303b97be5e596bfb13`, with Chat disabled pending historical-use reconciliation and reviewed initialization of the provider budget row.

## December 3 final-sprint checkpoint

- The live deployment remains on `f9f81cc8dfd4d83b201a05303b97be5e596bfb13`. API, Nginx and PostgreSQL containers are healthy; public `/` and `/health` returned 200. SSH authenticated over the existing firewall, whose SSH sources remain operator `/32` entries only. No firewall-wide SSH rule was added.
- The deployed revision predates durable Gemini acceptance-budget accounting. `CHAT_ENABLED` was set to `false` and only the API container was recreated; the live database and its volumes were not modified. The safe API logs showed the server listening. Do not re-enable Chat until the reviewed gate is released and historical provider use is reconciled.
- Migration 022 is an additive candidate and deliberately inserts no production budget row. It requires a documented reconciliation reference and exact fixed ceilings; absence, pause, exhaustion or database failure prevents platform dispatch. The new application also rejects unmetered platform Gemini calls through the Agent bootstrap path. Rollback to an older API remains gated by Chat being paused; the database is not rolled back.
- The December 3 authenticated encrypted backup and isolated restore evidence above remains current. The restored schema was migration 19. The Task Scheduler reports exit 0 for its December 3 run; the next scheduled execution is December 4 at 03:00 Bangkok and is still pending. The failure was traced to a removed versioned PowerShell executable referenced by the scheduled action; the stable launcher has been restored. No December 4 success is claimed.
- Hosting stays on the existing Droplet. DigitalOcean showed `$0.00` month-to-date balance/usage in the snapshot at `2026-12-03T06:40:45Z`; the Droplet continues at `$0.03571/hour` (`$24/month`). The December 7 07:00 Bangkok teardown task remains aligned with the earlier approved deadline. No additional paid resource was provisioned.
- PR 60 review candidate adds migration 022, atomic shared reservations for up to 20 platform attempts and 20,480 reserved output tokens, maximum 1,024 output tokens per attempt, plus safe usage metadata. The budget counts provider attempts separately from the admitted-generation quota. Historical provider usage must be reconciled before activation; this branch has not been deployed.
