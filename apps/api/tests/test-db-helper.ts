import crypto from 'node:crypto';
import type pg from 'pg';
import { newDb, DataType } from 'pg-mem';
import { createDatabasePool, redactDatabaseUrl } from '../src/db/client.js';
import { MIGRATIONS, runMigrations, type Migration } from '../src/db/migrate.js';

export interface TestDbInstance {
  readonly pool: pg.Pool;
  readonly cleanup: () => Promise<void>;
  readonly isMemory: boolean;
}

export function migrationsSupportedByTestDatabase(
  isMemory: boolean,
  migrations: readonly Migration[] = MIGRATIONS
): readonly Migration[] {
  // pg-mem cannot model PostgreSQL roles, column privileges, SECURITY DEFINER
  // procedures or the DO blocks in migration 015. Migration 016's fencing
  // constraints are exercised in memory with its role grants stripped below.
  // Migration 017 also requires real PostgreSQL for ACL changes.
  if (!isMemory) return migrations;
  return migrations.filter((migration) => ![15, 17].includes(migration.version)).map((migration) => migration.version === 23
    ? { ...migration, sql: `ALTER TABLE agent_run_steps ADD COLUMN attempt_number INTEGER;
ALTER TABLE agent_run_steps ADD COLUMN workspace_revision INTEGER;
ALTER TABLE agent_runs ADD COLUMN verification_attempt INTEGER;
ALTER TABLE agent_runs ADD COLUMN verification_workspace_revision INTEGER;
ALTER TABLE agent_runs ADD COLUMN verification_step_number INTEGER;` }
    : migration.version === 24 ? { ...migration, sql: migration.sql.split('DO $$')[0]! }
    : migration.version === 25 ? { ...migration, sql: migration.sql.split('CREATE OR REPLACE FUNCTION guard_agent_workspace_snapshot_pointer()')[0]!
      .replace(' CHECK (revision > 0 AND revision = based_on_revision + 1)', ' CHECK (revision > 0)')
      .replaceAll(" CHECK (manifest_sha256 ~ '^[0-9a-f]{64}$')", '')
      .replaceAll(" CHECK (sha256 ~ '^[0-9a-f]{64}$')", '')
      .replace(/,\r?\n\s*FOREIGN KEY \(owner_id, workspace_id, parent_snapshot_id\)\r?\n\s*REFERENCES agent_workspace_snapshots\(owner_id, workspace_id, id\)/, '')
      .replace(/,\r?\n\s*CHECK \(path !~ .*?\r?\n\);/s, '\n);') }
    : migration.version !== 22
    ? migration
    : {
      ...migration,
      // pg-mem does not implement PostgreSQL trigger functions or column ACLs.
      // Production DDL and rollback-gate behavior are covered by real PostgreSQL tests.
      sql: `ALTER TABLE chat_generations ADD COLUMN provider_budget_gate_version SMALLINT NOT NULL DEFAULT 0;
CREATE TABLE chat_gemini_acceptance_budget (
  singleton BOOLEAN PRIMARY KEY DEFAULT TRUE,
  budget_id UUID NOT NULL UNIQUE,
  state VARCHAR(20) NOT NULL,
  provider_call_limit INTEGER NOT NULL,
  output_token_limit INTEGER NOT NULL,
  max_output_tokens_per_attempt INTEGER NOT NULL,
  reconciled_provider_calls BIGINT NOT NULL,
  reconciled_output_tokens BIGINT NOT NULL,
  consumed_provider_calls BIGINT NOT NULL DEFAULT 0,
  reserved_output_tokens BIGINT NOT NULL DEFAULT 0,
  reconciliation_ref TEXT NOT NULL,
  reconciled_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE chat_gemini_acceptance_attempts (
  attempt_id UUID PRIMARY KEY,
  generation_id UUID NOT NULL,
  max_output_tokens INTEGER NOT NULL,
  reserved_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
    });
}

export interface TestDbSafetyCheckResult {
  readonly safe: boolean;
  readonly reason?: string;
}

const FORBIDDEN_KEYWORDS = ['prod', 'production', 'live', 'staging', 'stage', 'main'];

/**
 * Validates that a database URL points to an isolated, dedicated test database.
 * Safeguards:
 * 1. NODE_ENV must be explicitly set to 'test'.
 * 2. Database name must contain 'test'.
 * 3. Neither database name nor host may contain production-like keywords (prod, live, main, etc.).
 */
export function validateTestDatabaseSafety(
  rawUrl: string,
  env: { NODE_ENV?: string } = process.env
): TestDbSafetyCheckResult {
  if (env.NODE_ENV !== 'test') {
    return {
      safe: false,
      reason: `Test database operations require NODE_ENV === 'test' (currently '${env.NODE_ENV ?? '<unset>'}')`,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { safe: false, reason: 'Invalid database URL format' };
  }

  const dbName = parsed.pathname.replace(/^\//, '').toLowerCase();
  if (!dbName) {
    return { safe: false, reason: 'Database name is missing from connection URL' };
  }

  for (const keyword of FORBIDDEN_KEYWORDS) {
    if (dbName.includes(keyword)) {
      return {
        safe: false,
        reason: `Target database name '${dbName}' contains forbidden keyword '${keyword}'`,
      };
    }
  }

  if (!dbName.includes('test')) {
    return {
      safe: false,
      reason: `Target database name '${dbName}' must explicitly contain 'test'`,
    };
  }

  const host = parsed.hostname.toLowerCase();
  for (const keyword of FORBIDDEN_KEYWORDS) {
    if (host.includes(keyword)) {
      return {
        safe: false,
        reason: `Target database host '${host}' contains forbidden keyword '${keyword}'`,
      };
    }
  }

  return { safe: true };
}

/**
 * Creates an isolated test database for integration testing.
 *
 * Safety rules:
 * - Uses ONLY the dedicated TEST_DATABASE_URL environment variable.
 * - Ordinary DATABASE_URL alone NEVER authorizes test cleanup or test execution.
 * - If TEST_DATABASE_URL is provided, fails fast if safeguards fail or connection cannot be established (NO silent fallback to pg-mem).
 * - If TEST_DATABASE_URL is not set, explicitly uses memory-isolated pg-mem for unit tests.
 */
export async function createTestDatabase(migrations?: readonly Migration[]): Promise<TestDbInstance> {
  const testDatabaseUrl = process.env.TEST_DATABASE_URL?.trim();

  // Guard: ordinary DATABASE_URL must NEVER implicitly authorize real DB cleanup in tests
  if (testDatabaseUrl) {
    const safetyCheck = validateTestDatabaseSafety(testDatabaseUrl, process.env);
    if (!safetyCheck.safe) {
      throw new Error(`[test-db-safety] Refusing to use database: ${safetyCheck.reason}`);
    }

    let pool: pg.Pool;
    try {
      pool = createDatabasePool({
        connectionString: testDatabaseUrl,
        connectionTimeoutMillis: 3000,
      });

      // Verify connected database identity directly from the active connection
      const identityRes = await pool.query<{ current_database: string }>('SELECT current_database();');
      const actualDb = identityRes.rows[0]?.current_database?.toLowerCase() ?? '';

      for (const keyword of FORBIDDEN_KEYWORDS) {
        if (actualDb.includes(keyword)) {
          await pool.end();
          throw new Error(`Active database '${actualDb}' contains forbidden keyword '${keyword}'`);
        }
      }

      if (!actualDb.includes('test')) {
        await pool.end();
        throw new Error(`Active database '${actualDb}' does not contain 'test'`);
      }

      await runMigrations(pool, migrations);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      // Redact credentials in error message
      const sanitized = message.replace(testDatabaseUrl, redactDatabaseUrl(testDatabaseUrl));
      throw new Error(`Real PostgreSQL test database initialization failed: ${sanitized}`);
    }

    // A synthetic allowance exists only inside the dedicated isolated test DB.
    // Production migration 022 intentionally leaves this table empty until real
    // provider usage has been reconciled by an operator.
    if (migrations?.some((migration) => migration.version === 22) ?? MIGRATIONS.some((migration) => migration.version === 22)) {
      await pool.query(`INSERT INTO chat_gemini_acceptance_budget
        (singleton, budget_id, state, provider_call_limit, output_token_limit, max_output_tokens_per_attempt,
         reconciled_provider_calls, reconciled_output_tokens, reconciliation_ref, reconciled_at)
        VALUES (TRUE, $1, 'active', 20, 20480, 1024, 0, 0, 'isolated synthetic test fixture', NOW())
        ON CONFLICT (singleton) DO NOTHING`, [crypto.randomUUID()]);
    }

    return { pool, cleanup: async () => {
      const check = validateTestDatabaseSafety(testDatabaseUrl, process.env);
      if (!check.safe) throw new Error(`[test-db-safety] Refusing cleanup: ${check.reason}`);
      await pool.query('TRUNCATE users, sessions, user_preferences, skill_installations, skill_versions, skill_definitions, conversations, messages CASCADE;');
      await pool.query('DELETE FROM chat_gemini_acceptance_attempts;');
      await pool.query(`UPDATE chat_gemini_acceptance_budget SET state='active', reconciled_provider_calls=0,
        reconciled_output_tokens=0, consumed_provider_calls=0, reserved_output_tokens=0,
        reconciliation_ref='isolated synthetic test fixture', reconciled_at=NOW()`);
    }, isMemory: false };
  }

  // Explicit in-memory fallback when no TEST_DATABASE_URL is provided
  const db = newDb({ noAstCoverageCheck: true });
  let activeTxBackup: ReturnType<typeof db.backup> | null = null;

  db.public.interceptQueries((sql) => {
    if (sql.includes('to_char(created_at') && sql.includes('cursor_created_at')) {
      return db.public.many(sql.replace(/to_char\(created_at AT TIME ZONE 'UTC', '[^']+'\) AS cursor_created_at/g, 'NULL AS cursor_created_at'));
    }
    // pg-mem has millisecond precision only and no AT TIME ZONE formatting.
    if (sql.includes('to_char(updated_at')) {
      return db.public.many(sql.replace(/to_char\(updated_at AT TIME ZONE 'UTC', '[^']+'\) AS cursor_updated_at/g, 'NULL AS cursor_updated_at'));
    }
    // PostgreSQL derives quota wall time from clock_timestamp() - started_at; pg-mem
    // cannot subtract timestamptz values, so memory tests retain the persisted counter.
    const elapsedProjectionStart = sql.indexOf('CASE WHEN started_at IS NULL THEN actual_wall_clock_ms ELSE');
    const elapsedProjectionEnd = sql.indexOf('END AS wall_clock_ms', elapsedProjectionStart);
    if (elapsedProjectionStart >= 0 && elapsedProjectionEnd >= 0) {
      const elapsedProjectionLength = 'END AS wall_clock_ms'.length;
      const rewritten = sql.slice(0, elapsedProjectionStart) + 'actual_wall_clock_ms AS wall_clock_ms' +
        sql.slice(elapsedProjectionEnd + elapsedProjectionLength);
      return db.public.many(rewritten);
    }
    // Match the names PostgreSQL generates for migration 005's anonymous CHECKs.
    sql = sql.replace("status VARCHAR(20) NOT NULL CHECK", "status VARCHAR(20) NOT NULL CONSTRAINT chat_generations_status_check CHECK")
      .replace("finish_reason VARCHAR(20) CHECK", "finish_reason VARCHAR(20) CONSTRAINT chat_generations_finish_reason_check CHECK")
      .replace("operation VARCHAR(10) NOT NULL CHECK", "operation VARCHAR(10) NOT NULL CONSTRAINT chat_operation_keys_operation_check CHECK");
    // pg-mem incorrectly uses a partial index for queries without its predicate,
    // hiding terminal rows. Real PostgreSQL tests prove this DB guard.
    if (sql.includes('CREATE UNIQUE INDEX IF NOT EXISTS uq_chat_active_conversation')) {
      return db.public.many(sql.replace(/CREATE UNIQUE INDEX IF NOT EXISTS uq_chat_active_conversation[\s\S]*?;/g, ''));
    }
    // Emulate PostgreSQL transaction isolation and rollback in pg-mem
    if (/^\s*BEGIN\b/i.test(sql)) {
      activeTxBackup = db.backup();
      return [];
    }
    if (/^\s*COMMIT\b/i.test(sql)) {
      activeTxBackup = null;
      return [];
    }
    if (/^\s*ROLLBACK\b/i.test(sql)) {
      if (activeTxBackup) {
        try {
          activeTxBackup.restore();
        } catch {
          // pg-mem cannot restore schema-changing migrations from a backup.
          // Preserve the original migration error so tests report the real incompatibility.
        }
        activeTxBackup = null;
      }
      return [];
    }

    // Intercept and strip PostgreSQL triggers/plpgsql DDL that pg-mem does not support
    if (
      sql.includes('prevent_skill_versions_update') ||
      sql.includes('CREATE TRIGGER') ||
      sql.includes('CREATE OR REPLACE FUNCTION') ||
      sql.includes('DO $$') ||
      sql.includes('DO $lifecycle_') ||
      sql.includes('GRANT SELECT ON chat_platform_quota_policy')
    ) {
      const stripped = sql
        .replace(/DO \$(?:lifecycle_functions|lifecycle_privileges|[^$]*)\$[\s\S]*?\$(?:lifecycle_functions|lifecycle_privileges|[^$]*)\$;/gi, '')
        .replace(/DO \$\$[\s\S]*?\$\$;/gi, '')
        .replace(/CREATE OR REPLACE FUNCTION[\s\S]*?LANGUAGE plpgsql;/gi, '')
        .replace(/ALTER (?:TABLE|FUNCTION)[\s\S]*?OWNER TO [^;]+;/gi, '')
        .replace(/DROP TRIGGER[\s\S]*?;/gi, '')
        .replace(/CREATE TRIGGER[\s\S]*?;/gi, '')
        .replace(/(?:GRANT|REVOKE)[\s\S]*?;/gi, '');
      if (!stripped.trim()) return [];
      return db.public.many(stripped);
    }
    if (sql.includes('FOR UPDATE OF s SKIP LOCKED')) {
      const rewritten = sql.replace(/FOR UPDATE OF s SKIP LOCKED/gi, 'FOR UPDATE SKIP LOCKED');
      return db.public.many(rewritten);
    }
    // pg-mem cannot parse PostgreSQL's qualified multi-table row-lock clause.
    // Lock behavior is exercised only in isolated real PostgreSQL tests.
    if (sql.includes('FOR UPDATE OF generation, usage')) {
      return db.public.many(sql.replace('FOR UPDATE OF generation, usage', ''));
    }
    // Intercept to_char with AT TIME ZONE in pg-mem which does not implement the AT TIME ZONE operator
    if (sql.includes('to_char(d.created_at')) {
      const rewritten = sql.replace(
        /to_char\([^)]+?\)\s+AS\s+exact_created_at,/gi,
        "'' AS exact_created_at,"
      );
      return db.public.many(rewritten);
    }
    // Emulate PostgreSQL trigger immutability enforcement on direct UPDATE in pg-mem
    if (/UPDATE\s+skill_versions/i.test(sql)) {
      throw new Error('skill_versions rows are strictly immutable and cannot be updated');
    }
    return null;
  });

  db.public.registerFunction({
    name: 'gen_random_uuid',
    returns: DataType.uuid,
    impure: true,
    implementation: () => crypto.randomUUID(),
  });

  db.public.registerFunction({
    name: 'clock_timestamp',
    returns: DataType.timestamptz,
    impure: true,
    implementation: () => new Date(),
  });

  // The in-memory fallback does not model advisory locking. Race tests use real PostgreSQL.
  db.public.registerFunction({
    name: 'pg_advisory_xact_lock',
    args: [DataType.integer, DataType.integer],
    returns: DataType.text,
    impure: true,
    implementation: () => '',
  });

  db.public.registerFunction({
    name: 'length',
    args: [DataType.text],
    returns: DataType.integer,
    implementation: (str: string) => (str ? str.length : 0),
  });

  db.public.registerFunction({
    name: 'char_length',
    args: [DataType.text],
    returns: DataType.integer,
    implementation: (str: string) => (str ? str.length : 0),
  });

  db.public.registerFunction({
    name: 'octet_length',
    args: [DataType.text],
    returns: DataType.integer,
    implementation: (str: string) => (str ? Buffer.byteLength(String(str), 'utf8') : 0),
  });

  const adapter = db.adapters.createPg();
  const pool = new adapter.Pool() as unknown as pg.Pool;

  const memoryMigrations = migrationsSupportedByTestDatabase(true, migrations ?? MIGRATIONS);
  await runMigrations(pool, memoryMigrations);
  if (memoryMigrations.some((migration) => migration.version === 22)) {
    await pool.query(`INSERT INTO chat_gemini_acceptance_budget
      (singleton, budget_id, state, provider_call_limit, output_token_limit, max_output_tokens_per_attempt,
       reconciled_provider_calls, reconciled_output_tokens, reconciliation_ref, reconciled_at)
      VALUES (TRUE, $1, 'active', 20, 20480, 1024, 0, 0, 'isolated synthetic pg-mem fixture', NOW())`, [crypto.randomUUID()]);
  }

  const cleanup = async (): Promise<void> => {
    try {
      await pool.query('DELETE FROM agent_workspace_snapshot_files;');
      await pool.query('DELETE FROM agent_snapshot_blobs;');
      const snapshots = await pool.query<{ id: string }>('SELECT id FROM agent_workspace_snapshots ORDER BY revision DESC;');
      for (const snapshot of snapshots.rows) await pool.query('DELETE FROM agent_workspace_snapshots WHERE id=$1;', [snapshot.id]);
    } catch { /* Snapshot migration not applied in older fixtures. */ }
    try {
      await pool.query('DELETE FROM agent_sandbox_lifecycle_operations;');
      await pool.query('DELETE FROM agent_sandbox_sessions;');
      await pool.query('DELETE FROM agent_sandbox_attempt_fences;');
    } catch { /* Older migration fixtures do not contain sandbox lifecycle tables. */ }
    try {
      await pool.query('DELETE FROM agent_execution_usage_events;');
      await pool.query('DELETE FROM agent_execution_reservations;');
      await pool.query('DELETE FROM agent_messages;');
      await pool.query('DELETE FROM agent_run_steps;');
      await pool.query('DELETE FROM agent_run_events;');
      await pool.query('DELETE FROM agent_runs;');
      await pool.query('DELETE FROM agent_workspaces;');
    } catch { /* Older migration fixtures do not contain Agent tables. */ }
    try {
      // pg-mem cannot order account cascades across the composite credential FK.
      await pool.query('DELETE FROM chat_credential_preferences;');
      await pool.query('DELETE FROM user_provider_credentials;');
    } catch { /* Older migration fixtures do not contain BYOK tables. */ }
    try {
      await pool.query('DELETE FROM chat_turn_selections;');
      await pool.query('DELETE FROM chat_operation_keys;');
      await pool.query('DELETE FROM chat_generations;');
      await pool.query('DELETE FROM messages;');
      await pool.query('DELETE FROM conversations;');
    } catch {
      // Ignore if tables do not exist yet in test
    }
    try { await pool.query('DELETE FROM chat_generation_usage;'); } catch { /* Pre-quota migration fixtures. */ }
    try { await pool.query('DELETE FROM chat_gemini_acceptance_attempts;'); } catch { /* Pre-demo-budget migration fixtures. */ }
    try { await pool.query(`UPDATE chat_gemini_acceptance_budget SET state='active', reconciled_provider_calls=0,
      reconciled_output_tokens=0, consumed_provider_calls=0, reserved_output_tokens=0,
      reconciliation_ref='isolated synthetic pg-mem fixture', reconciled_at=NOW()`); } catch { /* Pre-demo-budget migration fixtures. */ }
    await pool.query('DELETE FROM skill_installations;');
    await pool.query('DELETE FROM skill_versions;');
    await pool.query('DELETE FROM skill_definitions;');
    await pool.query('DELETE FROM user_preferences;');
    await pool.query('DELETE FROM sessions;');
    await pool.query('DELETE FROM users;');
  };

  return { pool, cleanup, isMemory: true };
}
