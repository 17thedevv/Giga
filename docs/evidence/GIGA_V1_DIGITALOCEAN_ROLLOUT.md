# Giga V1 DigitalOcean rollout and approval packet

Status: OWNER GO RECEIVED, conditional on verification and the valid academic-demo window below. Ordinary deployment was already authorized by [owner directive](../engineering/GIGA_V1_DEPLOYMENT_AUTHORIZATION.md). This is the single consolidated approval packet, not a deployment receipt. Owner-reviewed source: PR #80 `8f935e90e74781a4a7eaa8ebbfe3cacd726f98ff`; any later documentation-only head requires delta inspection and exact-head CI. No migration SQL, registry, budget policy or rollback scope changed in the remediation.

## Consolidated owner decision — 2026-12-07

The product owner/repository administrator supplied **GIGA V1.0 — CONSOLIDATED OWNER APPROVAL PACKAGE** in the execution chat after reviewing source `8f935e90e74781a4a7eaa8ebbfe3cacd726f98ff`. Record this as an **owner-authorized exception, not independent human approval**. The owner accepts AI-assisted technical review, automated verification and owner acceptance for this release, and explicitly invokes the documented emergency exception in Git Workflow section 1. No review is forged and no GitHub protection may be bypassed. The owner states the P1 source re-review resolves the identified cause; no second developer participation is required under this exception.

Approved actions, preserving the unchanged hashes and scopes in this packet:

- Conditional squash merge of PR #80 after Backend/PostgreSQL, Frontend, Compose/browser and Git CI; if HEAD changes, inspect the delta and run corresponding CI. Do not merge constituent PRs or deferred features.
- Temporary maintenance and pause of ALL public writes; fresh encrypted off-host backup, integrity/decryption and disposable restore verification.
- Forward migrations **020–024 only** and retained-copy rollback as written below. Preserve the original production database. No overwrite/drop, no 025+, no applied migration change and no bypass of migration022's budget trigger.
- Deploy the exact verified integrated revision on the existing Droplet, verify actual image SHA/HTTPS/auth/persistence/Settings/Skills/capability restrictions/desktop/mobile, reopen only after acceptance, otherwise perform the approved rollback.
- Attempt read-only provider usage reconciliation if access exists. Incomplete reconciliation means **Platform Key dispatch unavailable, NO seed/reset/live paid smoke**. Do not use lower bounds as totals or silently fall back to Mock. Preserve independently safe BYOK capability; do not perform live BYOK acceptance calls without separate authorization.
- Limited deployment with platform-funded Gemini unavailable is allowed; do not claim live AI acceptance or full GigaChat release success without verified generation. No new resources, feature expansion, live Cloud Execute or credentials change. Complete release and academic documentation after actual deployment.

Governance verification: GitHub API on 2026-12-07 reports `main.protected=false`, `/rules/branches/main` returns `[]`. No settings were changed. ADR-011 ratification PR #59 is merged at `f9f81cc8dfd4d83b201a05303b97be5e596bfb13`; independent reviewer `Edtc235200732-create` submitted APPROVED on 2026-11-30T06:58:28Z. This historical ratification is not an independent approval of PR #80.

**Owner-approved ADR-011 extension:** 2026-12-07 **05:00 UTC / 12:00 ICT** through 2026-12-14 **05:00 UTC / 12:00 ICT**, exactly seven days. Retain encrypted backups through 2027-01-31 **16:59 UTC / 23:59 ICT**. The owner explicitly preserves previous migration/recovery/merge/deploy approvals, synthetic-only data, no customer production, the same existing Droplet, no new billable resources and **USD20 inclusive total including prior consumption, Gemini USD5 maximum**, without resetting any spending/usage. Prepare the cutover now and do not reopen the academic demo before its approved start. Stop serving at the approved end and follow verified archive/resource-retirement safeguards, with no automatic renewal or retention violation. The self-managed PostgreSQL boundary is not INV-05-compliant customer production; no storage invariant is waived.

Provider reconciliation access check: no connected Google Cloud billing/usage tool, no local `gcloud`, credential store or application-default credential. Existing generation metadata cannot establish deleted/prior attempts. Keep the platform budget uninitialized/paused; never infer zero prior use. No paid acceptance calls are authorized by this decision.

## Verified target and retained rollback artifacts

Existing Droplet 624799043 / gigachat-academic-sgp1 / sgp1 / 68.183.187.12. Public origin: https://gigachat.44b7bb0c.sslip.io/ . Stack project `giga-local`, archive checkout `/opt/giga`, hostname override `/etc/giga/compose.hostname.yaml`. SSH works after an exact verified operator /32 allowlist repair; no SSH/world or PostgreSQL/public exposure added.

Observed previous API image `giga-api:f9f81cc8dfd4d83b201a05303b97be5e596bfb13`, image ID `sha256:505b6efca3eaff6b276df3642766c17479a8b00a2ea756a91b3db6da24dc0047`. Tag is observed revision evidence, not independently proven Git source provenance. Retain that image and the original Compose, Nginx and runtime configuration. Never print or archive secrets into the source artifact.

Production schema is 001–019, all eight retained generations terminal. Fresh encrypted off-host backup `giga-cloud-20261206T233040Z-96cff38e59fe440ba1b3bcc1a295ebae.dump.age`, SHA-256 `d7479a5e4d03409e7125b76e689e8e7121f215abe841681c80b5c63490183d7b`, 224604 bytes. Authenticated decryption, disposable restore, role checks and restored migration count 19 passed. Refresh backup AFTER pausing all public writes at actual cutover; this earlier rehearsal is not permission to overwrite production data.

## Exact requested forward migrations

Only these versions are included. No 025+ snapshot/approval/Memory migrations or Agent runtime expansion.

| Migration | SHA-256 of SQL file | Impact |
|---|---|---|
| 020_chat_generation_usage | 8165f10851615014dc486d8d9d355c6e3c0d641148dffae0fa0fdbc4ce15972a | Durable usage table/indexes and sync trigger; charges survive conversation deletion, owner detaches on account deletion; no historical reconciliation backfill |
| 021_chat_platform_quota_policy | 2d2fb9074687247f1201632a04db48551027bcb8d60e9c0b78d12270190fe579 | New operator-owned policy; seeds per-user daily 20 and shared daily 200; runtime read-only |
| 022_chat_gemini_acceptance_budget | 99d7e96ad57593505b074a4f182bd041e0e8c99211509f1b1b679485ad205afa | Budget/attempt ledger, gate-version column and streaming trigger; NO budget row is seeded by DDL. Missing/paused budget fails closed |
| 023_agent_step_provenance | 3c890c1457d64a994f8e176c15a55f3706d6b91588de3d2a2be0221099ad1b9f | Nullable legacy provenance plus active-attempt stamping/immutability triggers; old checks remain unknown |
| 024_agent_run_cancellation | 6da15e5a8560e48d298ff19a4d17935527c1911b80731fd5d813ec246b935bc7 | Additive owner/run-scoped cancellation identity table and limited runtime grants |

These hashes match the integration candidate's SQL files. The compiled migration registry also requires review; migration execution uses the registry, not arbitrary SQL pasted into a shell. The migrator serializes with an advisory lock and commits each version separately; all five are NOT one atomic transaction. A failure can leave a committed prefix. Stop and inspect the registry; do not reset history, blindly rerun SQL or apply down-migrations.

DDL can briefly take exclusive locks, including the new column/check/trigger work. Pause all Chat writers and public mutating requests before the final backup and keep them paused through verification. Recheck no pending/streaming generations immediately before migrations.

## Budget reconciliation and live-call gate

Read-only production metadata at this checkpoint: 8 retained Gemini generations, all started; 7 completed and 1 stopped; recorded input 357 tokens and output 2036 tokens; one started generation has no output-usage count. Schema 019 lacks durable attempt accounting and deleted-generation history. These are LOWER BOUNDS, not provider-billing totals. No zero-usage assumption or exact historical provider-call count is inferred.

Owner must supply/attest reconciled historical provider calls, output tokens (including missing usage conservatively), and a dated reconciliation reference. Before any budget seed, obtain explicit budget GO and verify the existing singleton is absent; never reset an existing budget. The proposed lifetime envelope remains 20 provider calls, 20480 output tokens and 1024 maximum output tokens per attempt, inclusive of approved prior-use charges. Exhausted/uncertain history leaves the budget paused/uninitialized. No paid/live call has been made in this work.

Live provider acceptance requires an explicit bounded call authorization after reconciliation (proposed: one prompt, max 1024 output tokens, within the remaining approved envelope). Budget GO is separate from migration GO and ordinary deployment. Keep public Cloud Execute disabled regardless.

## Concrete cutover sequence — execute only after separate gates

1. Complete actual review and exact-head Backend/PostgreSQL, Frontend, Compose, dependency and bundle checks; verify clean source and record the final reviewed SHA. Do not use another branch's CI as final proof.
2. Export a Git archive of that exact SHA without local ignored files; build/tag the existing Dockerfile as `giga-api:<reviewed-sha>` with OCI revision label. Verify image ID, available disk/RAM and exclusion of test-only server/fixtures and secrets. No new cloud resource or credentials change.
3. Preserve existing image/configuration. Enable a temporary maintenance restriction that pauses ALL public writes, with operator-only verification access, and confirm there are no active writers. Do not create a new public access route or disable security controls.
4. Run the existing encrypted backup workflow, verify complete status/off-host SHA/authenticated decryption and disposable restore again. Record the exact cutover archive; do not commit its contents.
5. AFTER migration GO, use the qualified candidate Compose and the existing secret env file to run only the dedicated `migrate` service against `DB_NAME=giga`. The service command is `node infra/docker/migrate.mjs`; it uses the migration login. The application service runs externally migrated mode and must not be started to trigger an unapproved Compose migration dependency.
6. Verify applied registry through 024 and runtime grants, expected policy 20/200, no unexpected pending migrations. Budget remains empty/paused unless its separate reconciliation and GO were received. Do not execute any seed automatically.
7. Start ONLY API (`up -d --no-deps api`) on the reviewed image and existing project/network; wait for private readiness. Verify actual image ID and revision label, not just the image tag. Test Nginx config and reload it to refresh upstream resolution if necessary; preserve TLS/origins.
8. Verify public HTTPS, login/logout/session invalidation/A-B ownership, history/refresh, Settings/providers/usage, Skills/Personalization, Agent disabled capabilities, logs and desktop/mobile. Live AI smoke only within explicit call GO. Reopen public writes only after acceptance; otherwise keep maintenance and perform the approved rollback path.

The final deploy log must record exact commands and files actually used, new source/image/timestamp, old source/image, backup, migration state, acceptance and rollback. This sequence is not an execution receipt.

## Rollback is different before and after migration 022

Before migrations, rollback is an API-image/config revert and Nginx reload on unchanged schema 019.

After 022, simply launching the old image against the upgraded database is NOT a functional Chat rollback: the streaming trigger requires `provider_budget_gate_version=1`, while the old image cannot supply it. Do not remove the trigger or bypass the budget gate to force the old image to work.

Proposed separately approved recovery: while ALL public writes remain paused, restore the fresh pre-migration backup into a NEW generated database using the existing non-overwriting `restore-disposable.sh` mechanism; validate restored schema 019 and old application-role grants. Retain this restored copy (the ordinary rehearsal wrapper deletes its own test database, so that wrapper is not the retained-copy rollback command). Retain the upgraded original database for diagnosis; do not overwrite/drop it. Use a temporary Compose override setting ONLY API `image` to the retained old image and `DB_NAME` to the validated generated restore database; use `up -d --no-deps api`, with no migration service. Keep the same existing login secrets, origins and TLS. Verify old application/auth/history, then reopen public access only when stable. No credential rotation or destructive database restore is included.

This restores a pre-cutover snapshot, so public writes must stay paused from the fresh backup through acceptance/rollback to avoid losing accepted writes or resurrecting revoked sessions. If public writes were reopened or changed meanwhile, STOP: retain both databases and require a reconciliation/recovery decision. Do not silently revert real user data.

This retained-copy production cutover still requires explicit owner migration/recovery approval. Existing rehearsal proves archive restore/roles, not that this full production switch was performed. No database, role or application configuration was changed by writing this plan.

## Operator checkpoint — 2026-12-07 05:07 UTC

The approved window has opened. The local source migration SQL hashes and names 020–024 match the table above. An SSH attempt with batch mode and strict host-key checking, using the previously recorded host key for the Droplet IP, reached the host but returned Permission denied (publickey): all seven SSH identities configured in this operator environment are absent, and no agent key is loaded. The hostname itself is not recorded in known_hosts; strict checking was kept on by matching the previously stored IP host key. No remote shell command executed. No maintenance restriction, backup, migration, API/image change, database write, or credential change has occurred. Resume only after the existing owner-approved private key is restored to this operator environment; do not send a private key in chat or install a new key without separate authorization.

## Open approval inputs

- Independent review of the exact remediated candidate. Review [6215538983](https://github.com/17thedevv/Giga/pull/80#pullrequestreview-6215538983) is AI-assisted technical feedback by the PR author, explicitly not independent approval. Re-review is required after the P1 fix and exact-head CI.
- GO for forward migrations 020–024 with the hashes/impact above, maintenance window and retained-copy rollback scope.
- Reconciled Gemini prior-use totals/reference, budget initialization GO and bounded live-call GO, or an explicit decision to keep Gemini unavailable.
- Final browser zoom and deployed acceptance evidence. Broader Full-Agent acceptance remains deferred; no live sandbox approval exists.
