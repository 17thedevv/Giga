import type pg from 'pg';
import { RUNTIME_CRUD_TABLES } from './migrate.js';

export async function findMissingRuntimeTablePrivilege(db: Pick<pg.PoolClient, 'query'>) {
  const result = await db.query<{ table_name: string; privilege: string }>(
    `SELECT t.table_name, p.privilege
     FROM unnest($1::text[]) AS t(table_name)
     CROSS JOIN (VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) AS p(privilege)
     WHERE has_table_privilege(current_user, to_regclass(format('public.%I', t.table_name)), p.privilege)
           IS DISTINCT FROM TRUE
     UNION ALL
     SELECT 'agent_run_cancellations', p.privilege
     FROM (VALUES ('SELECT'), ('INSERT')) AS p(privilege)
     WHERE has_table_privilege(current_user, to_regclass('public.agent_run_cancellations'), p.privilege)
           IS DISTINCT FROM TRUE
     UNION ALL
     SELECT 'memory_settings', p.privilege
     FROM (VALUES ('SELECT'), ('INSERT')) AS p(privilege)
     WHERE has_table_privilege(current_user, to_regclass('public.memory_settings'), p.privilege)
           IS DISTINCT FROM TRUE
     UNION ALL
     SELECT 'memory_settings', 'UPDATE consent'
     WHERE EXISTS (
       SELECT 1 FROM unnest(ARRAY['enabled', 'capture_mode', 'use_in_chat', 'revision', 'updated_at']) AS c(column_name)
       WHERE has_column_privilege(current_user, to_regclass('public.memory_settings'), c.column_name, 'UPDATE') IS DISTINCT FROM TRUE
     )
        OR has_table_privilege(current_user, to_regclass('public.memory_settings'), 'UPDATE') IS TRUE
        OR has_table_privilege(current_user, to_regclass('public.memory_settings'), 'DELETE') IS TRUE
     UNION ALL
     SELECT 'memory_items', 'read, insert or delete'
     WHERE has_table_privilege(current_user, to_regclass('public.memory_items'), 'SELECT') IS DISTINCT FROM TRUE
        OR has_table_privilege(current_user, to_regclass('public.memory_items'), 'INSERT') IS DISTINCT FROM TRUE
        OR has_table_privilege(current_user, to_regclass('public.memory_items'), 'DELETE') IS DISTINCT FROM TRUE
     UNION ALL
     SELECT 'memory_items', 'update content columns only'
     WHERE EXISTS (
       SELECT 1 FROM unnest(ARRAY['content', 'content_fingerprint', 'category', 'revision', 'updated_at']) AS c(column_name)
       WHERE has_column_privilege(current_user, to_regclass('public.memory_items'), c.column_name, 'UPDATE') IS DISTINCT FROM TRUE
     )
        OR EXISTS (
       SELECT 1 FROM unnest(ARRAY['id', 'user_id', 'origin', 'scope', 'status', 'index_status', 'created_at']) AS c(column_name)
       WHERE has_column_privilege(current_user, to_regclass('public.memory_items'), c.column_name, 'UPDATE') IS TRUE
     )
        OR has_table_privilege(current_user, to_regclass('public.memory_items'), 'UPDATE') IS TRUE
     UNION ALL
     SELECT 'memory_suppressions', 'select and insert only'
     WHERE has_table_privilege(current_user, to_regclass('public.memory_suppressions'), 'SELECT') IS DISTINCT FROM TRUE
        OR has_table_privilege(current_user, to_regclass('public.memory_suppressions'), 'INSERT') IS DISTINCT FROM TRUE
        OR has_table_privilege(current_user, to_regclass('public.memory_suppressions'), 'UPDATE') IS TRUE
        OR has_table_privilege(current_user, to_regclass('public.memory_suppressions'), 'DELETE') IS TRUE
     UNION ALL
     SELECT 'memory_create_idempotency', 'select and insert only'
     WHERE has_table_privilege(current_user, to_regclass('public.memory_create_idempotency'), 'SELECT') IS DISTINCT FROM TRUE
        OR has_table_privilege(current_user, to_regclass('public.memory_create_idempotency'), 'INSERT') IS DISTINCT FROM TRUE
        OR has_table_privilege(current_user, to_regclass('public.memory_create_idempotency'), 'UPDATE') IS TRUE
        OR has_table_privilege(current_user, to_regclass('public.memory_create_idempotency'), 'DELETE') IS TRUE
     UNION ALL
     SELECT 'chat_generation_usage', p.privilege
     FROM (VALUES ('SELECT'), ('INSERT'), ('UPDATE')) AS p(privilege)
     WHERE has_table_privilege(current_user, to_regclass('public.chat_generation_usage'), p.privilege)
           IS DISTINCT FROM TRUE
     UNION ALL
     SELECT 'chat_platform_quota_policy', 'SELECT'
     WHERE has_table_privilege(current_user, to_regclass('public.chat_platform_quota_policy'), 'SELECT')
           IS DISTINCT FROM TRUE
     UNION ALL
     SELECT 'chat_gemini_acceptance_budget', 'SELECT'
     WHERE has_table_privilege(current_user, to_regclass('public.chat_gemini_acceptance_budget'), 'SELECT')
           IS DISTINCT FROM TRUE
     UNION ALL
     SELECT 'chat_gemini_acceptance_attempts', 'SELECT'
     WHERE has_table_privilege(current_user, to_regclass('public.chat_gemini_acceptance_attempts'), 'SELECT')
           IS DISTINCT FROM TRUE
     UNION ALL
     SELECT 'chat_gemini_acceptance_attempts', 'INSERT'
     WHERE has_table_privilege(current_user, to_regclass('public.chat_gemini_acceptance_attempts'), 'INSERT')
           IS DISTINCT FROM TRUE
     UNION ALL
     SELECT 'chat_gemini_acceptance_budget', 'UPDATE counters'
     WHERE has_column_privilege(current_user, 'public.chat_gemini_acceptance_budget', 'consumed_provider_calls', 'UPDATE') IS DISTINCT FROM TRUE
        OR has_column_privilege(current_user, 'public.chat_gemini_acceptance_budget', 'reserved_output_tokens', 'UPDATE') IS DISTINCT FROM TRUE
        OR has_table_privilege(current_user, 'public.chat_gemini_acceptance_budget', 'UPDATE') IS TRUE
     LIMIT 1`,
    [RUNTIME_CRUD_TABLES],
  );
  return result.rows[0];
}
