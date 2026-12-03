# Giga Key backend closure

## Rollout gate for the academic demo

The running December 3 revision enables Chat and sets `CHAT_MAX_OUTPUT_TOKENS=1024`. Its total provider-attempt and cumulative token controls have not been verified. A daily limit on admitted Chat generations cannot enforce the academic-demo ceiling. Among other differences, one generation can make several provider attempts and the UTC window can reset during the demo.

Start the reviewed release candidate with `CHAT_ENABLED=false` and keep it disabled until the operator proves a dedicated, fail-closed enforcement path for the approved credential and demo window. At the only outbound Gemini boundary, reserve each actual platform attempt and its maximum allowed output before dispatch, including retries and all pool failovers. A durable shared window must reject a 21st attempt, any request above 1,024 output tokens, or exposure above 20,480 combined. An unavailable ledger or unknown provider-side enforcement leaves Chat disabled. Reservation must survive restart. A provider timeout or cancellation does not release a potentially spent reservation. Keep authorization, model and provider restrictions, and budget limits separate from GitHub and user request quotas.

Confirm the enforcement path's behavior with deterministic fixtures and record the approved provider project and private credentials through the owner's process. A provider billing alert is not a hard cap. Signed rollout approval and authenticated live acceptance remain separate. Never use an existing user's key or rotate platform keys to work around the call ceiling.

## Compatibility and recovery

Migrations 020 and 021 are additive. Older API versions do not enforce the ledger or database policy, so an application rollback keeps both migrations and requires Chat to be paused during the change. Reconcile the quota window and the separate provider budget before restoring Gemini access. Never roll back the live database to replace application code.

The December 3 baseline restore authenticated the encrypted archive from the workstation, loaded a disposable database, verified migration 19 and checked PostgreSQL grants. Review the operator evidence before any deployment of 020 or 021. The approved hosting cutoff is December 7 at 07:00 Bangkok time.

## December 3 operator evidence

- Restored SSH access on the existing firewall using the current operator IPv4 /32. Readback showed all SSH source rules restricted to /32. Host inspection showed the API image tag at f9f81cc8dfd4d83b201a05303b97be5e596bfb13. API, Nginx and PostgreSQL were healthy. The migration container exited 0. A redacted 60-line API/Nginx sample contained zero counted fatal or error events.
- The encrypted off-host archive taken at 13:08 Bangkok was 224,604 bytes. SHA-256 5c8cd273db39734a2ff014e9c35700e8f4cedee3e993e84e0996a3b2f78a090e. Authenticated decryption, a disposable restore and the role assertions passed. A separate network-isolated PostgreSQL 16 restore verified schema version 19, four synthetic demo accounts, two owned demo conversations, four linked demo generations and zero orphan messages.
- The scheduled task referenced a removed versioned PowerShell executable and a later run reported the file-not-found code. The December 1 execution log was unavailable. Restored the daily job with a stable launcher. Running it through Task Scheduler produced a new authenticated encrypted archive and exit 0. An isolated failure simulation produced a redacted failure record and exit 1.
- Aligned the local deadline to December 7 at 07:00 Bangkok. The scheduled deadline check verifies recovery and records that the operator must handle authorized teardown. Demo data and its volume remain under the existing recovery and retention rules.

## Review and regression evidence

Reviewed admission, provider-attempt fencing, credential selection and replacement, interruption handling, owner metadata, and the additive upgrade from existing chat data. The replica-drift regression uses independent PostgreSQL connections, one matching process configuration, and one conflicting process configuration. The matching instance can admit only up to the stored limit. The conflicting instance returns a safe 503, records no charge and performs no provider work.

Node 22 and PostgreSQL 16 passed all 97 focused tests, with zero skips, failures or cancellations. Typecheck, build and whitespace checks passed. PostgreSQL operations passed in that Linux run. The native Windows operations timeout previously occurred in the filesystem-backed database-size probe. The earlier backend CI failure came from an unchanged Agent reconciliation test requiring its first database accounting write within 25 ms. That exact GitHub attempt passed on retry, and four isolated runs passed on baseline main. The test and production timeout settings were preserved.
