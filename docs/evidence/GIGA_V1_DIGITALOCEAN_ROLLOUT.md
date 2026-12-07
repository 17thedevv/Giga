# Giga V1 DigitalOcean rollout and approval packet

Status: **DEPLOYED — LIMITED PUBLIC ACADEMIC DEMO**, new API healthy at2026-12-07T04:46:10Z, public reopened **2026-12-07T05:00:04Z /12:00:04ICT**. This remains the single approval packet and actual cutover receipt. Owner-reviewed P1 source `8f935e90e74781a4a7eaa8ebbfe3cacd726f98ff`, final reviewed documentation head `85e82038f9eee64ba22470e1d59008e9475dadeb`, squash-merged PR #80 at **`da900072fa84ecf977ecbaa6acaa9fe805551203`**. No migration SQL, registry, budget policy or retained-copy scope changed. Platform-funded Gemini remains unavailable and live AI acceptance is not claimed.

## Actual cutover receipt — 2026-12-07

- Final main tree `b1b86197f801abf5f32e0ef7e3eb4536d5e8a664` matches the pre-merge integration tree. Final main push CI SUCCESS: [Backend47750808135](https://github.com/17thedevv/Giga/actions/runs/47750808135), [Frontend47750807974](https://github.com/17thedevv/Giga/actions/runs/47750807974), [Compose47750807972](https://github.com/17thedevv/Giga/actions/runs/47750807972). Final PR head CI also passed all four workflows, including Git47750275820/47750534175. No constituent PR merge.
- Source exported from a clean detached final-SHA worktree with Git archive; SHA256 `2a6da78f8c0b7d546439ec56a47cbf9f113aefeb37db0fea2c10876a31437e5c`, verified again on host. No tracked `.env`, private key or credential file. Exact image `giga-api:da900072fa84ecf977ecbaa6acaa9fe805551203`, ID **`sha256:064e9e32d18af037ba4eb22d8a67266f64cd48dfab7e9e759329cc414da830d6`**, OCI revision matches final SHA.
- Operator-only Nginx maintenance installed at04:38Z after backing up old image/config/secret env in a root-only cutover directory. Existing edge connections drained by restarting only Nginx. Non-operatorHTTPS503/operator200 with verified TLS;0 pending/streaming generations before backup/migration.
- Fresh off-host encrypted archive `giga-cloud-20261207T043844Z-6abac61039504044958c7becc6c93235.dump.age`, **224604bytes**, SHA256 **`cef97f9e54f7e89ac3dc4b12bb640e707cef7e79dded232ab7bd6498f5ab3baa`**. Authenticated decryption and disposable restore/roles PASS, restored19 migrations. Separate retained-copy API rehearsal below also PASS before production migrations.
- Dedicated migration-only container applied exactly020–024 at04:45:49Z; registry count/max24, no025+. Original database retained. Budget rows0, attempt rows0; no seed/reset/provider call. Policy20/user/day,200/shared/day. All8 retained historical generations remain present.
- New API started using explicit prebuilt image and `up -d --no-deps --no-build --wait api`; no PostgreSQL or migration dependency recreated. Private readiness200, actual image/revision verified, Nginx syntax/reload PASS. New API health healthy. Existing secret values/origins/TLS preserved; CHAT_ENABLED=true retains independently safe BYOK while missing platform budget blocks funded dispatch. Live Execute remains false.
- Public-origin operator smoke: HTTPS/security headers/deep links, missing/foreign-Origin rejection, register/login/Secure+HttpOnly+SameSite cookies, account A/B isolation/logout and disabled Cloud capability PASS. Live Chat deliberately SKIPPED; no live AI acceptance claim.
- Real native Chrome browser against deployed origin: UI login, persisted conversation, Settings unavailable-budget/independent BYOK configuration, Skill creation/reload, saved Personalization, all five disabled Agent capabilities, API restart preserving session/conversation, browser logout PASS.11 actual screenshots, desktop1440x900/mobile390x844, measured no horizontal page overflow,0 uncaught browser runtime errors. No provider calls. Earlier harness runs failed because asynchronous CDP expressions lacked an async wrapper; corrected operator harness, no product code changes.
- Logs after restart, before the deliberate negative budget requests:0 structured error events; image ID/revision/health unchanged. Negative platform gate acceptance correctly returns HTTP200 SSE `message.started`, `stream.error`/`message.failed` with `DEMO_PROVIDER_BUDGET_UNAVAILABLE`, no delta/completion. Initial probe incorrectly expectedHTTP503 and was corrected to the actual streaming contract. Budget/attempt rows remain0 after both requests; no paid dispatch.
- Post-deploy encrypted off-host archive `giga-cloud-20261207T045746Z-2f96eb8bf3674b4d91693bd50b367185.dump.age`,247081bytes, SHA256`f47af1e8f234ad4a27aa0cc22ef74901350434af97e1f94d926d457dae2ec2dc`; authenticated decryption/disposable restore/roles24 PASS at04:57:53Z. Keep both pre-cutover and post-deploy archives through approved retention.
- Maintenance removed only after the05:00Z approved start and fresh image/health/schema/unseeded-budget/zero-attempt checks. Non-operator HTTPS health200 at05:00:04Z; independent fresh in-app-browser public Login visibly loaded. General web-fetch tool could not access the sslip.io host; that tool error is not treated as app failure or HTTP evidence. Actual browser/SSH/TLS probes provide the verification.
- Expiry controls: host `giga-academic-expiry.timer` active for2026-12-14T05:00Z, stopping onlyAPI/Nginx and preservingDB/backups. Operator deadline task updated to12:00ICT; it stops services, invokes the existing exact-resource retirement helper only after fresh encrypted off-host backup/disposable restore succeeds, and never deletes encrypted backups. Workstation must be online for off-host retirement; host service cutoff does not depend on it. Backup task next run2026-12-08 03:00ICT. No automatic renewal or new paid resources.
- Evidence: [browser report](17T-67/v1-deployment/browser-report.json), [cloud smoke](17T-67/v1-deployment/public-cloud-smoke.json), [negative budget gate](17T-67/v1-deployment/negative-budget-gate.json), and11 actual PNGs in that directory. Screenshot identities/data are synthetic. DigitalOcean dashboard browser session was unauthenticated; account metadata comes from the read-only connected API, not a fabricated dashboard screenshot.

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

Owner-approved recovery: while ALL public writes remain paused, restore the fresh pre-migration backup into a NEW server-generated `giga_restore_test_<32hex>` database with the non-overwriting `restore-disposable.sh`; validate schema019/role grants and retain the upgraded original unchanged. The ordinary rehearsal wrapper deletes its own test DB, so it is NOT the retained-copy recovery command.

**Evaluated command correction before migrations:** the old Docker bootstrap rejects any `DB_NAME` except `giga` and hardcodes its connection URL. The earlier DB_NAME-only override was ineffective. Derive an operator-only compatibility bootstrap from the exact retained old image with exactly two target substitutions: replace the DB-name equality check with `^giga_restore_test_[a-f0-9]{32}$`, then interpolate that validated name in the fixed `giga_runtime@postgres:5432` URL. Keep every other original guard, startup/shutdown and role check unchanged. SHA256 of the rehearsed bootstrap is **`6c7a8b5ac8f14bc279f7bb4cf2d3c2e52bc88a1476d0245e830d12def44fdf28`**. It is root-managed and read-only mounted at `/app/infra/docker/start.mjs` ONLY for the old-image recovery container; API-only Compose override supplies the retained image, validated generated DB, `CHAT_ENABLED=false` and this mount. Use `up -d --no-deps --no-build api`, never the migration service. Preserve login secrets/origins/TLS. This corrects the target plumbing within the approved retained-copy scope; no original DB overwrite/drop/rename, credential change, provider dispatch or budget-trigger bypass.

Actual pre-migration rehearsal used a newly restored retained copy on the existing private data network, no host ports. Guard tests rejected original/foreign/arbitrary DB names and admin credentials. Old image API readiness, auth, synthetic conversation write/read/delete and logout all PASS on restored019, zero provider calls. Only the owned rehearsal container was removed; restored copy and original DB remain retained. This is functional recovery rehearsal evidence, not an actual production rollback. For actual rollback create/validate a fresh generated copy from the cutover archive; do not blindly reuse the synthetic rehearsal account database.

This restores a pre-cutover snapshot, so public writes must stay paused from the fresh backup through acceptance/rollback to avoid losing accepted writes or resurrecting revoked sessions. If public writes were reopened or changed meanwhile, STOP: retain both databases and require a reconciliation/recovery decision. Do not silently revert real user data.

Owner migration/recovery GO is recorded above; the target-only command correction was evaluated and functionally rehearsed before forward migrations. The full production rollback switch has not been performed. Public writes must remain paused if rollback is needed before reopening.

## Remaining release limitations

- Owner-authorized emergency review exception is satisfied as recorded; no independent human approval is claimed or still requested for this release.
- Migrations020–024/recovery GO received and applied as recorded. Public reopening must be at/after approved start and after acceptance.
- Gemini historical billing/attempt totals remain unreconciled. Owner decision is platform unavailable, no budget seed/reset or paid/live BYOK acceptance. No full GigaChat/live-AI release success claim.
- True browser125/150/200% zoom remains unverified; desktop/mobile layouts were measured on the actual deploy. Broader Full-Agent acceptance deferred; no live sandbox approval.
