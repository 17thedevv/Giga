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
     SELECT snapshot.table_name, p.privilege
     FROM unnest(ARRAY['agent_workspace_snapshots','agent_snapshot_blobs','agent_workspace_snapshot_files']::text[]) AS snapshot(table_name)
     CROSS JOIN (VALUES ('SELECT'), ('INSERT')) AS p(privilege)
     WHERE has_table_privilege(current_user, to_regclass(format('public.%I', snapshot.table_name)), p.privilege)
           IS DISTINCT FROM TRUE
     UNION ALL
     SELECT snapshot.table_name, p.privilege
     FROM unnest(ARRAY['agent_workspace_snapshots','agent_snapshot_blobs','agent_workspace_snapshot_files']::text[]) AS snapshot(table_name)
     CROSS JOIN (VALUES ('UPDATE'), ('DELETE'), ('TRUNCATE')) AS p(privilege)
     WHERE has_table_privilege(current_user, to_regclass(format('public.%I', snapshot.table_name)), p.privilege)
           IS TRUE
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
