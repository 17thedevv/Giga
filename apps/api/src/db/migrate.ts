import type pg from 'pg';
import { logSystemEvent } from '../app/observability.js';

export interface Migration {
  readonly version: number;
  readonly name: string;
  readonly sql: string;
}

export const RUNTIME_ACL_MIGRATION_VERSION = 17;
export const CHAT_SCHEMA_MIGRATION_VERSION = 18;
export const CHAT_USAGE_COUNTERS_MIGRATION_VERSION = 19;
export const CHAT_GENERATION_USAGE_MIGRATION_VERSION = 20;
export const CHAT_PLATFORM_QUOTA_POLICY_MIGRATION_VERSION = 21;
export const CHAT_GEMINI_ACCEPTANCE_BUDGET_MIGRATION_VERSION = 22;
export const AGENT_STEP_PROVENANCE_MIGRATION_VERSION = 23;
export const AGENT_CANCELLATION_MIGRATION_VERSION = 24;
export const AGENT_BOUNDED_APPROVALS_MIGRATION_VERSION = 26;
export const REQUIRED_RUNTIME_MIGRATION_VERSIONS = [
  RUNTIME_ACL_MIGRATION_VERSION, CHAT_SCHEMA_MIGRATION_VERSION, CHAT_USAGE_COUNTERS_MIGRATION_VERSION, CHAT_GENERATION_USAGE_MIGRATION_VERSION,
  CHAT_PLATFORM_QUOTA_POLICY_MIGRATION_VERSION, CHAT_GEMINI_ACCEPTANCE_BUDGET_MIGRATION_VERSION, AGENT_STEP_PROVENANCE_MIGRATION_VERSION,
  AGENT_CANCELLATION_MIGRATION_VERSION, AGENT_BOUNDED_APPROVALS_MIGRATION_VERSION,
] as const;
export const RUNTIME_CRUD_TABLES = [
  'users',
  'sessions',
  'conversations',
  'messages',
  'user_preferences',
  'skill_definitions',
  'skill_versions',
  'skill_installations',
  'chat_generations',
  'chat_operation_keys',
  'chat_turn_selections',
  'user_provider_credentials',
  'chat_credential_preferences',
  'agent_workspaces',
  'agent_runs',
  'agent_run_events',
  'agent_run_steps',
  'agent_messages',
] as const;

export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    name: '001_initial_users_and_sessions',
    sql: `
      CREATE TABLE IF NOT EXISTS users (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          email VARCHAR(255) NOT NULL,
          display_name VARCHAR(100) NOT NULL,
          password_hash VARCHAR(255) NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users (LOWER(email));

      CREATE TABLE IF NOT EXISTS sessions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          token_hash VARCHAR(64) NOT NULL,
          expires_at TIMESTAMPTZ NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          revoked_at TIMESTAMPTZ
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions (token_hash);
      CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions (user_id);
      CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at);
    `,
  },
  {
    version: 2,
    name: '002_conversations_and_messages',
    sql: `
      CREATE TABLE IF NOT EXISTS conversations (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          title VARCHAR(255) NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_conversations_user_id ON conversations (user_id);
      CREATE INDEX IF NOT EXISTS idx_conversations_user_updated ON conversations (user_id, updated_at DESC, id DESC);

      CREATE TABLE IF NOT EXISTS messages (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
          role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'assistant')),
          content TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages (conversation_id);
      CREATE INDEX IF NOT EXISTS idx_messages_conversation_created ON messages (conversation_id, created_at ASC, id ASC);
    `,
  },
  {
    version: 3,
    name: '003_skills_and_preferences',
    sql: `
      CREATE TABLE IF NOT EXISTS user_preferences (
          user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
          revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
          preferred_language VARCHAR(50),
          response_length VARCHAR(20) CHECK (response_length IN ('concise', 'balanced', 'detailed')),
          response_style VARCHAR(20) CHECK (response_style IN ('professional', 'casual', 'technical')),
          custom_instructions VARCHAR(2000) NOT NULL DEFAULT '',
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS skill_definitions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          owner_id UUID REFERENCES users(id) ON DELETE CASCADE,
          slug VARCHAR(64) NOT NULL,
          title VARCHAR(100) NOT NULL,
          description VARCHAR(500) NOT NULL,
          visibility VARCHAR(20) NOT NULL CHECK (visibility IN ('built_in', 'private')),
          supported_products TEXT[] NOT NULL DEFAULT ARRAY['chat', 'agent'],
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          CONSTRAINT chk_skill_visibility_owner CHECK (
              (visibility = 'built_in' AND owner_id IS NULL) OR
              (visibility = 'private' AND owner_id IS NOT NULL)
          )
      );

      CREATE INDEX IF NOT EXISTS idx_skill_definitions_owner_id ON skill_definitions (owner_id);
      CREATE INDEX IF NOT EXISTS idx_skill_definitions_slug ON skill_definitions (slug);
      CREATE UNIQUE INDEX IF NOT EXISTS uq_skill_definitions_owner_slug ON skill_definitions (owner_id, slug) WHERE owner_id IS NOT NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS uq_skill_definitions_builtin_slug ON skill_definitions (slug) WHERE visibility = 'built_in';

      -- 3. Skill Versions: immutable versioned instructions with content hash
      -- Deletion policy: ON DELETE CASCADE from skill_definitions allows complete removal when an owner
      -- deletes a skill definition or account. The trigger below strictly prevents any in-place UPDATE.
      CREATE TABLE IF NOT EXISTS skill_versions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          skill_id UUID NOT NULL REFERENCES skill_definitions(id) ON DELETE CASCADE,
          version_number INTEGER NOT NULL CHECK (version_number >= 1),
          content_hash VARCHAR(64) NOT NULL,
          instructions TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          CONSTRAINT uq_skill_versions_skill_version UNIQUE (skill_id, version_number),
          CONSTRAINT uq_skill_versions_skill_id_id UNIQUE (skill_id, id)
      );

      CREATE INDEX IF NOT EXISTS idx_skill_versions_skill_id ON skill_versions (skill_id);

      CREATE TABLE IF NOT EXISTS skill_installations (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          skill_id UUID NOT NULL REFERENCES skill_definitions(id) ON DELETE CASCADE,
          selected_version_id UUID NOT NULL,
          enabled BOOLEAN NOT NULL DEFAULT true,
          installed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          CONSTRAINT uq_skill_installations_user_skill UNIQUE (user_id, skill_id),
          CONSTRAINT fk_installation_skill_version FOREIGN KEY (skill_id, selected_version_id)
              REFERENCES skill_versions (skill_id, id) ON DELETE RESTRICT
      );

      CREATE INDEX IF NOT EXISTS idx_skill_installations_user_id ON skill_installations (user_id);
      CREATE INDEX IF NOT EXISTS idx_skill_installations_skill_id ON skill_installations (skill_id);

      CREATE OR REPLACE FUNCTION prevent_skill_versions_update()
      RETURNS TRIGGER AS $$
      BEGIN
          RAISE EXCEPTION 'skill_versions rows are strictly immutable and cannot be updated';
      END;
      $$ LANGUAGE plpgsql;

      DROP TRIGGER IF EXISTS trg_prevent_skill_versions_update ON skill_versions;

      CREATE TRIGGER trg_prevent_skill_versions_update
      BEFORE UPDATE ON skill_versions
      FOR EACH ROW
      EXECUTE FUNCTION prevent_skill_versions_update();
    `,
  },
  {
    version: 4,
    name: '004_skill_definitions_revision',
    sql: `
      ALTER TABLE skill_definitions ADD COLUMN IF NOT EXISTS revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1);
    `,
  },
  {
    version: 5,
    name: '005_chat_generations',
    sql: `
CREATE TABLE IF NOT EXISTS chat_generations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    user_message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    assistant_message_id UUID REFERENCES messages(id) ON DELETE CASCADE,
    model_alias VARCHAR(64) NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'streaming', 'completed', 'failed', 'interrupted')),
    partial_content TEXT NOT NULL DEFAULT '' CHECK (octet_length(partial_content) <= 65536),
    idempotency_key VARCHAR(128) NOT NULL,
    request_fingerprint VARCHAR(64) NOT NULL,
    finish_reason VARCHAR(20) CHECK (finish_reason IS NULL OR finish_reason IN ('stop', 'length', 'other')),
    error_code VARCHAR(40),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    started_at TIMESTAMPTZ,
    finished_at TIMESTAMPTZ,
    CONSTRAINT uq_chat_owner_key UNIQUE (owner_id, idempotency_key),
    CONSTRAINT chk_chat_completion CHECK (status <> 'completed' OR (assistant_message_id IS NOT NULL AND finished_at IS NOT NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_chat_active_conversation
    ON chat_generations (conversation_id) WHERE status IN ('pending', 'streaming');
`,
  },
  {
    version: 6,
    name: '006_chat_generation_cancel',
    sql: `
-- PostgreSQL's generated names from the unchanged migration 005.
ALTER TABLE chat_generations DROP CONSTRAINT IF EXISTS chat_generations_status_check;
ALTER TABLE chat_generations DROP CONSTRAINT IF EXISTS chat_generations_finish_reason_check;
ALTER TABLE chat_generations DROP CONSTRAINT IF EXISTS chk_chat_status;
ALTER TABLE chat_generations DROP CONSTRAINT IF EXISTS chk_chat_finish_reason;
ALTER TABLE chat_generations DROP CONSTRAINT IF EXISTS chk_chat_stopped;
ALTER TABLE chat_generations ADD COLUMN IF NOT EXISTS cancel_requested_at TIMESTAMPTZ;
ALTER TABLE chat_generations ADD CONSTRAINT chk_chat_status
    CHECK (status IN ('pending', 'streaming', 'completed', 'failed', 'interrupted', 'stopped'));
ALTER TABLE chat_generations ADD CONSTRAINT chk_chat_finish_reason
    CHECK (finish_reason IS NULL OR finish_reason IN ('stop', 'length', 'other', 'cancelled'));
ALTER TABLE chat_generations ADD CONSTRAINT chk_chat_stopped
    CHECK (status <> 'stopped' OR (finished_at IS NOT NULL AND cancel_requested_at IS NOT NULL
        AND assistant_message_id IS NULL AND finish_reason IS NOT NULL AND finish_reason = 'cancelled'));

-- Shared key namespace binds every accepted prompt/cancel key to its first operation.
-- Keep identity tombstones after conversation deletion; no prompt/output data is stored here.
CREATE TABLE IF NOT EXISTS chat_operation_keys (
    owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    idempotency_key VARCHAR(128) NOT NULL,
    generation_id UUID NOT NULL,
    operation VARCHAR(10) NOT NULL CHECK (operation IN ('prompt', 'cancel')),
    PRIMARY KEY (owner_id, idempotency_key)
);
INSERT INTO chat_operation_keys (owner_id, idempotency_key, generation_id, operation)
    SELECT owner_id, idempotency_key, id, 'prompt' FROM chat_generations
    ON CONFLICT (owner_id, idempotency_key) DO NOTHING;

CREATE OR REPLACE FUNCTION prevent_chat_terminal_transition()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.status IN ('completed', 'failed', 'interrupted', 'stopped') AND NEW.status <> OLD.status THEN
        RAISE EXCEPTION 'Terminal chat generation status cannot change';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_chat_terminal_transition ON chat_generations;
CREATE TRIGGER trg_chat_terminal_transition BEFORE UPDATE ON chat_generations
    FOR EACH ROW EXECUTE FUNCTION prevent_chat_terminal_transition();
`,
  },
  {
    version: 7,
    name: '007_chat_turn_variants',
    sql: `
ALTER TABLE chat_generations ADD COLUMN action VARCHAR(12) NOT NULL DEFAULT 'new_prompt'
    CHECK (action IN ('new_prompt', 'retry', 'regenerate'));
ALTER TABLE chat_operation_keys DROP CONSTRAINT chat_operation_keys_operation_check;
ALTER TABLE chat_operation_keys ALTER COLUMN operation TYPE VARCHAR(12);
ALTER TABLE chat_operation_keys ADD CONSTRAINT chat_operation_keys_operation_check
    CHECK (operation IN ('prompt', 'cancel', 'retry', 'regenerate'));

-- Composite keys prove the selected attempt's scope and completed status, including
-- against direct writes. A selected row cannot later lose its completed status.
ALTER TABLE conversations ADD CONSTRAINT uq_conversation_owner UNIQUE (id, user_id);
ALTER TABLE messages ADD CONSTRAINT uq_message_turn_scope UNIQUE (id, conversation_id, role);
ALTER TABLE chat_generations ADD CONSTRAINT uq_generation_selection_scope
    UNIQUE (id, owner_id, conversation_id, user_message_id, status);
CREATE TABLE chat_turn_selections (
    user_message_id UUID PRIMARY KEY,
    owner_id UUID NOT NULL,
    conversation_id UUID NOT NULL,
    user_role VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (user_role = 'user'),
    selected_generation_id UUID NOT NULL,
    selected_status VARCHAR(20) NOT NULL DEFAULT 'completed' CHECK (selected_status = 'completed'),
    FOREIGN KEY (conversation_id, owner_id) REFERENCES conversations(id, user_id) ON DELETE CASCADE,
    FOREIGN KEY (user_message_id, conversation_id, user_role)
        REFERENCES messages(id, conversation_id, role) ON DELETE CASCADE,
    FOREIGN KEY (selected_generation_id, owner_id, conversation_id, user_message_id, selected_status)
        REFERENCES chat_generations(id, owner_id, conversation_id, user_message_id, status) ON DELETE CASCADE
);
INSERT INTO chat_turn_selections (owner_id, conversation_id, user_message_id, selected_generation_id)
    SELECT owner_id, conversation_id, user_message_id, id FROM chat_generations
    WHERE status = 'completed';

CREATE INDEX idx_chat_turn_attempts ON chat_generations (conversation_id, user_message_id, created_at, id);
`,
  },
  {
    version: 8,
    name: '008_chat_resolved_model',
    sql: `
ALTER TABLE chat_generations ADD COLUMN resolved_provider_id VARCHAR(128);
ALTER TABLE chat_generations ADD COLUMN resolved_model_id VARCHAR(128);
ALTER TABLE chat_generations ADD CONSTRAINT chk_chat_resolved_model_pair CHECK (
    (resolved_provider_id IS NULL AND resolved_model_id IS NULL) OR
    (resolved_provider_id IS NOT NULL AND resolved_model_id IS NOT NULL
        AND octet_length(resolved_provider_id) > 0 AND octet_length(resolved_model_id) > 0)
);
-- Historical identity cannot be reconstructed truthfully: leave existing rows null.
CREATE OR REPLACE FUNCTION prevent_chat_resolved_model_rewrite()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.resolved_provider_id IS DISTINCT FROM NEW.resolved_provider_id
        OR OLD.resolved_model_id IS DISTINCT FROM NEW.resolved_model_id THEN
        IF OLD.resolved_provider_id IS NOT NULL OR OLD.status <> 'streaming'
            OR NEW.status <> 'streaming' OR NEW.resolved_provider_id IS NULL
            OR NEW.resolved_model_id IS NULL THEN
            RAISE EXCEPTION 'Resolved chat model identity is write-once at streaming start';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_chat_resolved_model_rewrite BEFORE UPDATE ON chat_generations
    FOR EACH ROW EXECUTE FUNCTION prevent_chat_resolved_model_rewrite();
`,
  },
  { version: 9, name: '009_chat_byok_credentials', sql: `
CREATE TABLE user_provider_credentials (
    id UUID PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider_id VARCHAR(20) NOT NULL CHECK (provider_id = 'gemini'),
    ciphertext TEXT NOT NULL,
    nonce VARCHAR(24) NOT NULL,
    auth_tag VARCHAR(24) NOT NULL,
    key_version INTEGER NOT NULL CHECK (key_version >= 1),
    display_hint VARCHAR(8) NOT NULL,
    status VARCHAR(12) NOT NULL DEFAULT 'unverified' CHECK (status IN ('unverified', 'valid', 'invalid')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_validated_at TIMESTAMPTZ,
    last_used_at TIMESTAMPTZ,
    UNIQUE (owner_id, provider_id),
    UNIQUE (owner_id, id)
);

-- A null selection in BYOK mode is intentional: deletion never enables platform billing.
-- Composite FK prevents selecting another owner's key, even through direct SQL.
CREATE TABLE chat_credential_preferences (
    owner_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    mode VARCHAR(10) NOT NULL CHECK (mode IN ('platform', 'byok')),
    credential_id UUID,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (mode = 'byok' OR credential_id IS NULL),
    FOREIGN KEY (owner_id, credential_id) REFERENCES user_provider_credentials(owner_id, id)
);
` },
  {
    version: 10,
    name: '010_chat_reasoning_effort',
    sql: `
ALTER TABLE chat_generations ADD COLUMN reasoning_effort VARCHAR(10);
ALTER TABLE chat_generations ADD CONSTRAINT chk_chat_reasoning_effort CHECK (
    reasoning_effort IS NULL OR reasoning_effort IN ('low', 'medium', 'high')
);
-- Historical generations remain null; requested effort is immutable once admitted.
CREATE OR REPLACE FUNCTION prevent_chat_reasoning_effort_rewrite()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.reasoning_effort IS DISTINCT FROM NEW.reasoning_effort THEN
        RAISE EXCEPTION 'Chat generation reasoning_effort is immutable once admitted';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_chat_reasoning_effort_rewrite BEFORE UPDATE ON chat_generations
    FOR EACH ROW EXECUTE FUNCTION prevent_chat_reasoning_effort_rewrite();
`,
  },
  { version: 11, name: '011_agent_control_plane', sql: `
CREATE TABLE agent_workspaces (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL CHECK (char_length(name) > 0 AND octet_length(name) <= 255),
    source_kind VARCHAR(10) NOT NULL DEFAULT 'blank' CHECK (source_kind = 'blank'),
    revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (owner_id, id),
    CHECK (updated_at >= created_at)
);
CREATE INDEX idx_agent_workspace_history ON agent_workspaces (owner_id, created_at DESC, id DESC);

CREATE TABLE agent_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    workspace_id UUID NOT NULL,
    task TEXT NOT NULL CHECK (char_length(task) > 0 AND octet_length(task) <= 16384),
    mode VARCHAR(10) NOT NULL CHECK (mode IN ('ask', 'plan', 'execute')),
    runtime VARCHAR(10) NOT NULL CHECK (runtime = 'cloud'),
    model_alias VARCHAR(128) NOT NULL CHECK (char_length(model_alias) > 0),
    status VARCHAR(20) NOT NULL CHECK (status IN ('queued', 'running', 'awaiting_approval', 'applying', 'completed', 'failed', 'cancelled')),
    last_event_id INTEGER NOT NULL DEFAULT 0 CHECK (last_event_id >= 0),
    idempotency_key VARCHAR(128) NOT NULL,
    request_fingerprint VARCHAR(64) NOT NULL CHECK (char_length(request_fingerprint) = 64),
    error_code VARCHAR(40) CHECK (error_code IS NULL OR error_code = 'RUNTIME_UNAVAILABLE'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at TIMESTAMPTZ,
    UNIQUE (owner_id, id),
    UNIQUE (owner_id, idempotency_key),
    FOREIGN KEY (owner_id, workspace_id) REFERENCES agent_workspaces(owner_id, id) ON DELETE CASCADE,
    CHECK ((status IN ('completed', 'failed', 'cancelled')) = (finished_at IS NOT NULL)),
    CHECK ((status = 'failed') = (error_code IS NOT NULL)),
    CHECK (updated_at >= created_at AND (finished_at IS NULL OR finished_at >= created_at))
);
CREATE INDEX idx_agent_run_history ON agent_runs (owner_id, created_at DESC, id DESC);
CREATE INDEX idx_agent_workspace_runs ON agent_runs (owner_id, workspace_id, created_at DESC, id DESC);

CREATE TABLE agent_run_events (
    owner_id UUID NOT NULL,
    run_id UUID NOT NULL,
    sequence INTEGER NOT NULL CHECK (sequence > 0),
    event_type VARCHAR(32) NOT NULL CHECK (event_type IN ('run.status', 'run.failed')),
    status VARCHAR(20) NOT NULL CHECK (status IN ('queued', 'running', 'awaiting_approval', 'applying', 'completed', 'failed', 'cancelled')),
    error_code VARCHAR(40) CHECK (error_code IS NULL OR error_code = 'RUNTIME_UNAVAILABLE'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (run_id, sequence),
    FOREIGN KEY (owner_id, run_id) REFERENCES agent_runs(owner_id, id) ON DELETE CASCADE,
    CHECK ((event_type = 'run.failed') = (status = 'failed')),
    CHECK ((status = 'failed') = (error_code IS NOT NULL))
);
CREATE INDEX idx_agent_event_replay ON agent_run_events (owner_id, run_id, sequence);

CREATE OR REPLACE FUNCTION guard_agent_run_update() RETURNS TRIGGER AS $$
BEGIN
    IF OLD.status IN ('completed', 'failed', 'cancelled') AND NEW IS DISTINCT FROM OLD THEN
        RAISE EXCEPTION 'Agent terminal run is immutable';
    END IF;
    IF ROW(NEW.id, NEW.owner_id, NEW.workspace_id, NEW.task, NEW.mode, NEW.runtime, NEW.model_alias,
        NEW.idempotency_key, NEW.request_fingerprint, NEW.created_at)
       IS DISTINCT FROM ROW(OLD.id, OLD.owner_id, OLD.workspace_id, OLD.task, OLD.mode, OLD.runtime, OLD.model_alias,
        OLD.idempotency_key, OLD.request_fingerprint, OLD.created_at) THEN
        RAISE EXCEPTION 'Agent admission identity is immutable';
    END IF;
    IF NEW.status <> OLD.status AND NOT (
        (OLD.status = 'queued' AND NEW.status IN ('running', 'failed', 'cancelled')) OR
        (OLD.status = 'running' AND NEW.status IN ('awaiting_approval', 'completed', 'failed', 'cancelled')) OR
        (OLD.status = 'awaiting_approval' AND NEW.status IN ('running', 'applying', 'failed', 'cancelled')) OR
        (OLD.status = 'applying' AND NEW.status IN ('running', 'completed', 'failed'))
    ) THEN RAISE EXCEPTION 'Invalid Agent status transition'; END IF;
    IF NEW.last_event_id < OLD.last_event_id OR NEW.last_event_id > OLD.last_event_id + 1 THEN
        RAISE EXCEPTION 'Invalid Agent event sequence';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_agent_run_update BEFORE UPDATE ON agent_runs
    FOR EACH ROW EXECUTE FUNCTION guard_agent_run_update();

CREATE OR REPLACE FUNCTION guard_agent_event_insert() RETURNS TRIGGER AS $$
DECLARE current_run agent_runs%ROWTYPE;
previous_sequence INTEGER;
BEGIN
    SELECT * INTO current_run FROM agent_runs WHERE id = NEW.run_id AND owner_id = NEW.owner_id FOR UPDATE;
    SELECT COALESCE(MAX(sequence), 0) INTO previous_sequence FROM agent_run_events WHERE run_id = NEW.run_id AND owner_id = NEW.owner_id;
    IF current_run.id IS NULL OR NEW.sequence <> previous_sequence + 1 OR NEW.sequence <> current_run.last_event_id
        OR NEW.status <> current_run.status OR NEW.error_code IS DISTINCT FROM current_run.error_code THEN
        RAISE EXCEPTION 'Agent event must match allocated sequence and current state';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_agent_event_insert BEFORE INSERT ON agent_run_events
    FOR EACH ROW EXECUTE FUNCTION guard_agent_event_insert();
CREATE OR REPLACE FUNCTION guard_agent_event_update() RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Agent run events are immutable';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_agent_event_update BEFORE UPDATE ON agent_run_events
    FOR EACH ROW EXECUTE FUNCTION guard_agent_event_update();
` },
  { version: 12, name: '012_agent_orchestrator', sql: `ALTER TABLE agent_runs DROP CONSTRAINT IF EXISTS agent_runs_error_code_check;
ALTER TABLE agent_runs DROP CONSTRAINT IF EXISTS agent_runs_constraint_7;
ALTER TABLE agent_runs DROP CONSTRAINT IF EXISTS agent_runs_constraint_8;
ALTER TABLE agent_runs DROP CONSTRAINT IF EXISTS agent_runs_constraint_9;
ALTER TABLE agent_runs DROP CONSTRAINT IF EXISTS chk_agent_runs_error_code;
ALTER TABLE agent_runs ADD CONSTRAINT chk_agent_runs_error_code
    CHECK (error_code IS NULL OR error_code IN (
        'RUNTIME_UNAVAILABLE', 'STEP_LIMIT_EXCEEDED', 'TOOL_ERROR',
        'EXECUTION_FAILED', 'VERIFICATION_FAILED', 'CANCELLED',
        'UNKNOWN_TOOL', 'INVALID_ARGUMENTS', 'POLICY_VIOLATION',
        'INTERNAL_ERROR', 'ABORTED', 'PERMANENT_ERROR'
    ));

ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS worker_id VARCHAR(128);
ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS lease_token VARCHAR(128);
ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS lease_expires_at TIMESTAMPTZ;
ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS attempt_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS verified_checks JSONB;
ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS result_summary TEXT;

CREATE INDEX IF NOT EXISTS idx_agent_runs_queue ON agent_runs (status, lease_expires_at);

ALTER TABLE agent_run_events DROP CONSTRAINT IF EXISTS agent_run_events_event_type_check;
ALTER TABLE agent_run_events DROP CONSTRAINT IF EXISTS agent_run_events_error_code_check;
ALTER TABLE agent_run_events DROP CONSTRAINT IF EXISTS agent_run_events_check;
ALTER TABLE agent_run_events DROP CONSTRAINT IF EXISTS agent_run_events_check1;
ALTER TABLE agent_run_events DROP CONSTRAINT IF EXISTS agent_run_events_constraint_2;
ALTER TABLE agent_run_events DROP CONSTRAINT IF EXISTS agent_run_events_constraint_4;
ALTER TABLE agent_run_events DROP CONSTRAINT IF EXISTS agent_run_events_constraint_5;
ALTER TABLE agent_run_events DROP CONSTRAINT IF EXISTS agent_run_events_constraint_6;
ALTER TABLE agent_run_events DROP CONSTRAINT IF EXISTS chk_agent_run_events_event_type;
ALTER TABLE agent_run_events DROP CONSTRAINT IF EXISTS chk_agent_run_events_error_code;
ALTER TABLE agent_run_events DROP CONSTRAINT IF EXISTS chk_agent_run_events_failed;
ALTER TABLE agent_run_events DROP CONSTRAINT IF EXISTS chk_agent_run_events_error_consistency;

ALTER TABLE agent_run_events ADD COLUMN IF NOT EXISTS payload JSONB;

ALTER TABLE agent_run_events ADD CONSTRAINT chk_agent_run_events_event_type
    CHECK (event_type IN ('run.status', 'plan.updated', 'tool.started', 'tool.completed', 'tool.failed', 'run.completed', 'run.failed'));
ALTER TABLE agent_run_events ADD CONSTRAINT chk_agent_run_events_error_code
    CHECK (error_code IS NULL OR error_code IN (
        'RUNTIME_UNAVAILABLE', 'STEP_LIMIT_EXCEEDED', 'TOOL_ERROR',
        'EXECUTION_FAILED', 'VERIFICATION_FAILED', 'CANCELLED',
        'UNKNOWN_TOOL', 'INVALID_ARGUMENTS', 'POLICY_VIOLATION',
        'INTERNAL_ERROR', 'ABORTED', 'PERMANENT_ERROR'
    ));
ALTER TABLE agent_run_events ADD CONSTRAINT chk_agent_run_events_failed
    CHECK ((event_type = 'run.failed') = (status = 'failed'));
ALTER TABLE agent_run_events ADD CONSTRAINT chk_agent_run_events_error_consistency
    CHECK ((status = 'failed') = (error_code IS NOT NULL));

CREATE TABLE IF NOT EXISTS agent_run_steps (
    id UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    owner_id UUID NOT NULL,
    run_id UUID NOT NULL,
    step_number INTEGER NOT NULL CHECK (step_number > 0),
    status VARCHAR(20) NOT NULL CHECK (status IN ('running', 'completed', 'failed')),
    tool_name VARCHAR(64) NOT NULL,
    tool_call_id VARCHAR(64) NOT NULL,
    tool_risk VARCHAR(20) NOT NULL CHECK (tool_risk IN ('read', 'sandbox_write', 'sandbox_execute')),
    arguments_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    result_json JSONB,
    error_code VARCHAR(40),
    error_message TEXT,
    duration_ms INTEGER CHECK (duration_ms IS NULL OR duration_ms >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    PRIMARY KEY (run_id, step_number),
    UNIQUE (run_id, tool_call_id),
    FOREIGN KEY (owner_id, run_id) REFERENCES agent_runs(owner_id, id) ON DELETE CASCADE,
    CHECK (completed_at IS NULL OR completed_at >= created_at),
    CHECK ((status IN ('completed', 'failed')) = (completed_at IS NOT NULL)),
    CHECK ((status = 'failed') = (error_code IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_agent_run_steps_replay ON agent_run_steps (owner_id, run_id, step_number);

CREATE OR REPLACE FUNCTION guard_agent_event_insert() RETURNS TRIGGER AS $$
DECLARE
    current_run agent_runs%ROWTYPE;
    previous_sequence INTEGER;
BEGIN
    SELECT * INTO current_run FROM agent_runs WHERE id = NEW.run_id AND owner_id = NEW.owner_id FOR UPDATE;
    IF current_run.id IS NULL THEN
        RAISE EXCEPTION 'Agent run does not exist or owner mismatch';
    END IF;
    SELECT COALESCE(MAX(sequence), 0) INTO previous_sequence FROM agent_run_events WHERE run_id = NEW.run_id AND owner_id = NEW.owner_id;
    IF NEW.sequence <> previous_sequence + 1 OR NEW.sequence <> current_run.last_event_id THEN
        RAISE EXCEPTION 'Agent event must match allocated sequence and current state';
    END IF;
    IF NEW.status <> current_run.status THEN
        RAISE EXCEPTION 'Agent event status must match current run status';
    END IF;
    IF NEW.event_type = 'run.failed' AND (current_run.status <> 'failed' OR NEW.error_code IS DISTINCT FROM current_run.error_code) THEN
        RAISE EXCEPTION 'run.failed event must match failed run error_code';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION guard_agent_step_insert() RETURNS TRIGGER AS $$
DECLARE
    current_run agent_runs%ROWTYPE;
    previous_step INTEGER;
BEGIN
    SELECT * INTO current_run FROM agent_runs WHERE id = NEW.run_id AND owner_id = NEW.owner_id FOR UPDATE;
    IF current_run.id IS NULL THEN
        RAISE EXCEPTION 'Agent run does not exist';
    END IF;
    IF current_run.status <> 'running' THEN
        RAISE EXCEPTION 'Cannot add steps to run with status %', current_run.status;
    END IF;
    SELECT COALESCE(MAX(step_number), 0) INTO previous_step FROM agent_run_steps WHERE run_id = NEW.run_id;
    IF NEW.step_number <> previous_step + 1 THEN
        RAISE EXCEPTION 'Agent step number must be monotonic: expected %, got %', previous_step + 1, NEW.step_number;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_agent_step_insert ON agent_run_steps;
CREATE TRIGGER trg_agent_step_insert BEFORE INSERT ON agent_run_steps
    FOR EACH ROW EXECUTE FUNCTION guard_agent_step_insert();

CREATE OR REPLACE FUNCTION guard_agent_step_update() RETURNS TRIGGER AS $$
BEGIN
    IF OLD.status IN ('completed', 'failed') AND NEW IS DISTINCT FROM OLD THEN
        RAISE EXCEPTION 'Agent committed step is immutable';
    END IF;
    IF OLD.status = 'running' AND NEW.status IN ('completed', 'failed') THEN
        IF ROW(NEW.id, NEW.owner_id, NEW.run_id, NEW.step_number, NEW.tool_name, NEW.tool_call_id, NEW.tool_risk, NEW.arguments_json, NEW.created_at)
           IS DISTINCT FROM ROW(OLD.id, OLD.owner_id, OLD.run_id, OLD.step_number, OLD.tool_name, OLD.tool_call_id, OLD.tool_risk, OLD.arguments_json, OLD.created_at) THEN
            RAISE EXCEPTION 'Agent step identity and arguments are immutable';
        END IF;
    ELSE
        RAISE EXCEPTION 'Invalid step transition';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_agent_step_update ON agent_run_steps;
CREATE TRIGGER trg_agent_step_update BEFORE UPDATE ON agent_run_steps
    FOR EACH ROW EXECUTE FUNCTION guard_agent_step_update();

CREATE OR REPLACE FUNCTION guard_agent_step_delete() RETURNS TRIGGER AS $$
BEGIN
    IF pg_trigger_depth() <= 1 THEN
        RAISE EXCEPTION 'Agent steps cannot be deleted directly';
    END IF;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_agent_step_delete ON agent_run_steps;
CREATE TRIGGER trg_agent_step_delete BEFORE DELETE ON agent_run_steps
    FOR EACH ROW EXECUTE FUNCTION guard_agent_step_delete();
` },
  {
    version: 13,
    name: '013_agent_messages',
    sql: `
ALTER TABLE agent_runs DROP CONSTRAINT IF EXISTS uq_agent_runs_owner_workspace_id;
ALTER TABLE agent_runs ADD CONSTRAINT uq_agent_runs_owner_workspace_id UNIQUE (owner_id, workspace_id, id);

CREATE TABLE IF NOT EXISTS agent_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    workspace_id UUID NOT NULL,
    run_id UUID NOT NULL,
    sequence INTEGER NOT NULL CHECK (sequence > 0),
    role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'assistant', 'tool_summary')),
    content TEXT NOT NULL CHECK (char_length(content) > 0 AND octet_length(content) <= 16384),
    idempotency_key VARCHAR(128),
    request_fingerprint VARCHAR(64) CHECK (request_fingerprint IS NULL OR char_length(request_fingerprint) = 64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (run_id, sequence),
    CONSTRAINT uq_agent_messages_idempotency UNIQUE (owner_id, run_id, idempotency_key),
    FOREIGN KEY (owner_id, workspace_id, run_id) REFERENCES agent_runs(owner_id, workspace_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_agent_messages_thread ON agent_messages (owner_id, run_id, sequence ASC);
CREATE INDEX IF NOT EXISTS idx_agent_messages_workspace ON agent_messages (owner_id, workspace_id, created_at ASC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_agent_messages_idempotency ON agent_messages (owner_id, run_id, idempotency_key) WHERE idempotency_key IS NOT NULL;

-- Backfill initial instruction from agent_runs.task for existing runs
INSERT INTO agent_messages (id, owner_id, workspace_id, run_id, sequence, role, content, created_at)
SELECT gen_random_uuid(), owner_id, workspace_id, id, 1, 'user', task, created_at
FROM agent_runs
ON CONFLICT (run_id, sequence) DO NOTHING;

-- Backfill completed assistant summary for existing completed runs
INSERT INTO agent_messages (id, owner_id, workspace_id, run_id, sequence, role, content, created_at)
SELECT gen_random_uuid(), owner_id, workspace_id, id, 2, 'assistant', result_summary, COALESCE(finished_at, updated_at)
FROM agent_runs
WHERE status = 'completed' AND result_summary IS NOT NULL AND char_length(result_summary) > 0
ON CONFLICT (run_id, sequence) DO NOTHING;

CREATE OR REPLACE FUNCTION guard_agent_message_insert() RETURNS TRIGGER AS $$
DECLARE
    current_run agent_runs%ROWTYPE;
    previous_seq INTEGER;
BEGIN
    SELECT * INTO current_run FROM agent_runs WHERE id = NEW.run_id AND owner_id = NEW.owner_id FOR UPDATE;
    IF current_run.id IS NULL THEN
        RAISE EXCEPTION 'Agent run does not exist or owner mismatch';
    END IF;
    IF current_run.workspace_id <> NEW.workspace_id THEN
        RAISE EXCEPTION 'Message workspace does not match run workspace';
    END IF;
    SELECT COALESCE(MAX(sequence), 0) INTO previous_seq FROM agent_messages WHERE run_id = NEW.run_id;
    IF NEW.sequence <> previous_seq + 1 THEN
        RAISE EXCEPTION 'Agent message sequence must be monotonic: expected %, got %', previous_seq + 1, NEW.sequence;
    END IF;
    IF NEW.sequence = 1 THEN
        IF NEW.role <> 'user' THEN
            RAISE EXCEPTION 'Sequence 1 message must have user role';
        END IF;
        IF NEW.content <> current_run.task THEN
            RAISE EXCEPTION 'Sequence 1 message content must match initial run task';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_agent_message_insert ON agent_messages;
CREATE TRIGGER trg_agent_message_insert BEFORE INSERT ON agent_messages
    FOR EACH ROW EXECUTE FUNCTION guard_agent_message_insert();

CREATE OR REPLACE FUNCTION guard_agent_message_update() RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Agent messages are immutable';
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_agent_message_update ON agent_messages;
CREATE TRIGGER trg_agent_message_update BEFORE UPDATE ON agent_messages
    FOR EACH ROW EXECUTE FUNCTION guard_agent_message_update();

CREATE OR REPLACE FUNCTION guard_agent_message_delete() RETURNS TRIGGER AS $$
BEGIN
    IF pg_trigger_depth() <= 1 THEN
        RAISE EXCEPTION 'Agent messages cannot be deleted directly';
    END IF;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_agent_message_delete ON agent_messages;
CREATE TRIGGER trg_agent_message_delete BEFORE DELETE ON agent_messages
    FOR EACH ROW EXECUTE FUNCTION guard_agent_message_delete();
` },
  {
    version: 14,
    name: '014_agent_sandbox_sessions',
    sql: `-- Migration 014: Durable PostgreSQL Sandbox Session Registry & Crash-Safe Cleanup Reconciliation
-- Establishes durable session ownership, attempt fencing, lifecycle states, and cleanup scheduling.

CREATE TABLE IF NOT EXISTS agent_sandbox_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    workspace_id UUID NOT NULL,
    run_id UUID NOT NULL,
    attempt_number INTEGER NOT NULL DEFAULT 1 CHECK (attempt_number > 0),
    mode VARCHAR(10) NOT NULL CHECK (mode IN ('ask', 'plan', 'execute')),
    provider_type VARCHAR(32) NOT NULL,
    provider_session_id VARCHAR(128),
    lifecycle_state VARCHAR(32) NOT NULL CHECK (lifecycle_state IN (
        'allocating', 'active', 'stopping', 'destroying', 'destroyed', 'cleanup_pending', 'failed'
    )),
    allocation_state VARCHAR(32) NOT NULL DEFAULT 'pending' CHECK (allocation_state IN (
        'pending', 'allocated', 'failed', 'timed_out', 'aborted'
    )),
    cleanup_state VARCHAR(32) NOT NULL DEFAULT 'none' CHECK (cleanup_state IN (
        'none', 'pending', 'retry_scheduled', 'in_progress', 'completed', 'failed'
    )),
    worker_id VARCHAR(128) NOT NULL,
    lease_token VARCHAR(128) NOT NULL,
    allocation_intent_id UUID NOT NULL DEFAULT gen_random_uuid(),
    cleanup_attempts INTEGER NOT NULL DEFAULT 0 CHECK (cleanup_attempts >= 0),
    next_cleanup_retry_at TIMESTAMPTZ,
    cleanup_lease_token VARCHAR(128),
    cleanup_lease_expires_at TIMESTAMPTZ,
    cleanup_worker_id VARCHAR(128),
    allocation_expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    destroyed_at TIMESTAMPTZ,
    diagnostics JSONB NOT NULL DEFAULT '{}'::jsonb,
    verified_checks JSONB,
    UNIQUE (owner_id, id),
    UNIQUE (run_id, attempt_number),
    FOREIGN KEY (owner_id, workspace_id, run_id) REFERENCES agent_runs(owner_id, workspace_id, id) ON DELETE CASCADE,
    CHECK (updated_at >= created_at),
    CHECK ((lifecycle_state = 'destroyed') = (destroyed_at IS NOT NULL)),
    CHECK (destroyed_at IS NULL OR destroyed_at >= created_at)
);

-- Fast lookup indexes
CREATE INDEX IF NOT EXISTS idx_agent_sandbox_sessions_run ON agent_sandbox_sessions (owner_id, workspace_id, run_id);
CREATE INDEX IF NOT EXISTS idx_agent_sandbox_sessions_cleanup ON agent_sandbox_sessions (lifecycle_state, cleanup_state, next_cleanup_retry_at);
CREATE INDEX IF NOT EXISTS idx_agent_sandbox_provider_id ON agent_sandbox_sessions (provider_session_id) WHERE provider_session_id IS NOT NULL;

-- Strict Invariant: Exactly one non-terminal session (where a provider sandbox may still exist) per run
CREATE UNIQUE INDEX IF NOT EXISTS uq_agent_sandbox_single_active ON agent_sandbox_sessions (run_id)
    WHERE lifecycle_state IN ('allocating', 'active', 'stopping', 'destroying', 'cleanup_pending');

-- Immutability and State Transition Guard Triggers
CREATE OR REPLACE FUNCTION guard_agent_sandbox_session_update() RETURNS TRIGGER AS $$
BEGIN
    -- Terminal non-revival: once destroyed, lifecycle_state cannot be changed
    IF OLD.lifecycle_state = 'destroyed' AND NEW.lifecycle_state <> 'destroyed' THEN
        RAISE EXCEPTION 'Destroyed sandbox session is terminal and immutable';
    END IF;

    -- If already destroyed, preserve original destroyed_at timestamp
    IF OLD.lifecycle_state = 'destroyed' THEN
        NEW.destroyed_at = OLD.destroyed_at;
    END IF;

    -- Identity columns cannot be altered
    IF ROW(NEW.id, NEW.owner_id, NEW.workspace_id, NEW.run_id, NEW.attempt_number, NEW.allocation_intent_id, NEW.created_at)
       IS DISTINCT FROM ROW(OLD.id, OLD.owner_id, OLD.workspace_id, OLD.run_id, OLD.attempt_number, OLD.allocation_intent_id, OLD.created_at) THEN
        RAISE EXCEPTION 'Sandbox session identity is immutable';
    END IF;

    -- Automatic timestamp update
    NEW.updated_at = GREATEST(NOW(), OLD.updated_at);

    -- Ensure destroyed_at is populated when transitioning to destroyed
    IF NEW.lifecycle_state = 'destroyed' AND NEW.destroyed_at IS NULL THEN
        NEW.destroyed_at = NOW();
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_agent_sandbox_session_update ON agent_sandbox_sessions;
CREATE TRIGGER trg_agent_sandbox_session_update BEFORE UPDATE ON agent_sandbox_sessions
    FOR EACH ROW EXECUTE FUNCTION guard_agent_sandbox_session_update();

-- Guard against direct deletes to preserve durable tombstones and audit trail
CREATE OR REPLACE FUNCTION guard_agent_sandbox_session_delete() RETURNS TRIGGER AS $$
BEGIN
    IF pg_trigger_depth() <= 1 THEN
        RAISE EXCEPTION 'Sandbox sessions cannot be deleted directly (tombstone preservation required)';
    END IF;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_agent_sandbox_session_delete ON agent_sandbox_sessions;
CREATE TRIGGER trg_agent_sandbox_session_delete BEFORE DELETE ON agent_sandbox_sessions
    FOR EACH ROW EXECUTE FUNCTION guard_agent_sandbox_session_delete();
`
  },  {
    version: 15,
    name: '015_agent_execution_quotas',
    sql: `-- Migration 015: durable, owner-scoped Agent execution quota reservations.
-- Version 014 is reserved for the independent sandbox-session lifecycle change.

-- The application login is not an owner of quota tables. Migrations run with a
-- separate privileged MIGRATION_DATABASE_URL; its login becomes a member of the
-- NOLOGIN owner role. Grant giga_api_runtime to the API login and reserve
-- giga_agent_quota_finalizer for the post-fence finalization connection.
DO $$
DECLARE
    migration_login NAME := current_user;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'giga_agent_quota_owner') THEN
        EXECUTE 'CREATE ROLE giga_agent_quota_owner NOLOGIN NOINHERIT';
    ELSIF (SELECT rolcanlogin FROM pg_roles WHERE rolname = 'giga_agent_quota_owner') THEN
        RAISE EXCEPTION 'giga_agent_quota_owner must be a NOLOGIN role';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'giga_api_runtime') THEN
        EXECUTE 'CREATE ROLE giga_api_runtime NOLOGIN NOINHERIT';
    ELSIF (SELECT rolcanlogin FROM pg_roles WHERE rolname = 'giga_api_runtime') THEN
        RAISE EXCEPTION 'giga_api_runtime must be a NOLOGIN role';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'giga_agent_quota_finalizer') THEN
        EXECUTE 'CREATE ROLE giga_agent_quota_finalizer NOLOGIN NOINHERIT';
    ELSIF (SELECT rolcanlogin FROM pg_roles WHERE rolname = 'giga_agent_quota_finalizer') THEN
        RAISE EXCEPTION 'giga_agent_quota_finalizer must be a NOLOGIN role';
    END IF;
    EXECUTE format('GRANT giga_agent_quota_owner TO %I', migration_login);
END;
$$;

ALTER TABLE agent_runs DROP CONSTRAINT IF EXISTS chk_agent_runs_error_code;
ALTER TABLE agent_runs ADD CONSTRAINT chk_agent_runs_error_code CHECK (
    error_code IS NULL OR error_code IN (
        'RUNTIME_UNAVAILABLE', 'STEP_LIMIT_EXCEEDED', 'TOOL_ERROR',
        'EXECUTION_FAILED', 'VERIFICATION_FAILED', 'CANCELLED',
        'UNKNOWN_TOOL', 'INVALID_ARGUMENTS', 'POLICY_VIOLATION',
        'INTERNAL_ERROR', 'ABORTED', 'PERMANENT_ERROR', 'TIMEOUT', 'SECURITY_VIOLATION',
        'RATE_LIMITED', 'LIMIT_EXCEEDED', 'WORKSPACE_BUSY'
    )
);

ALTER TABLE agent_run_events DROP CONSTRAINT IF EXISTS chk_agent_run_events_error_code;
ALTER TABLE agent_run_events ADD CONSTRAINT chk_agent_run_events_error_code CHECK (
    error_code IS NULL OR error_code IN (
        'RUNTIME_UNAVAILABLE', 'STEP_LIMIT_EXCEEDED', 'TOOL_ERROR',
        'EXECUTION_FAILED', 'VERIFICATION_FAILED', 'CANCELLED',
        'UNKNOWN_TOOL', 'INVALID_ARGUMENTS', 'POLICY_VIOLATION',
        'INTERNAL_ERROR', 'ABORTED', 'PERMANENT_ERROR', 'TIMEOUT', 'SECURITY_VIOLATION',
        'RATE_LIMITED', 'LIMIT_EXCEEDED', 'WORKSPACE_BUSY'
    )
);

CREATE TABLE agent_execution_reservations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL,
    workspace_id UUID NOT NULL,
    run_id UUID NOT NULL,
    attempt_number INTEGER NOT NULL CHECK (attempt_number > 0),
    mode VARCHAR(10) NOT NULL CHECK (mode IN ('ask', 'plan', 'execute')),
    state VARCHAR(32) NOT NULL CHECK (state IN (
        'reserved', 'active', 'reconciliation_required', 'committed', 'released'
    )),
    resource_active BOOLEAN NOT NULL DEFAULT FALSE,
    writable BOOLEAN NOT NULL,
    policy_version INTEGER NOT NULL CHECK (policy_version > 0),
    lease_token_hash CHAR(64) NOT NULL CHECK (char_length(lease_token_hash) = 64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    started_at TIMESTAMPTZ,
    finished_at TIMESTAMPTZ,
    reconciliation_event_key VARCHAR(128),

    max_sandbox_runtime_ms BIGINT NOT NULL CHECK (max_sandbox_runtime_ms >= 0),
    max_wall_clock_ms BIGINT NOT NULL CHECK (max_wall_clock_ms > 0),
    max_tool_calls BIGINT NOT NULL CHECK (max_tool_calls >= 0),
    max_provider_requests BIGINT NOT NULL CHECK (max_provider_requests >= 0),
    max_command_output_bytes BIGINT NOT NULL CHECK (max_command_output_bytes >= 0),
    max_artifact_bytes BIGINT NOT NULL CHECK (max_artifact_bytes >= 0),
    max_workspace_disk_bytes BIGINT NOT NULL CHECK (max_workspace_disk_bytes >= 0),
    max_workspace_file_count BIGINT NOT NULL CHECK (max_workspace_file_count >= 0),

    accounted_sandbox_runtime_ms BIGINT NOT NULL CHECK (accounted_sandbox_runtime_ms >= 0),
    accounted_wall_clock_ms BIGINT NOT NULL CHECK (accounted_wall_clock_ms >= 0),
    accounted_tool_calls BIGINT NOT NULL CHECK (accounted_tool_calls >= 0),
    accounted_provider_requests BIGINT NOT NULL CHECK (accounted_provider_requests >= 0),
    accounted_command_output_bytes BIGINT NOT NULL CHECK (accounted_command_output_bytes >= 0),
    accounted_artifact_bytes BIGINT NOT NULL CHECK (accounted_artifact_bytes >= 0),
    accounted_workspace_disk_bytes BIGINT NOT NULL CHECK (accounted_workspace_disk_bytes >= 0),
    accounted_workspace_file_count BIGINT NOT NULL CHECK (accounted_workspace_file_count >= 0),

    actual_sandbox_runtime_ms BIGINT NOT NULL DEFAULT 0 CHECK (actual_sandbox_runtime_ms >= 0),
    actual_wall_clock_ms BIGINT NOT NULL DEFAULT 0 CHECK (actual_wall_clock_ms >= 0),
    actual_tool_calls BIGINT NOT NULL DEFAULT 0 CHECK (actual_tool_calls >= 0),
    actual_provider_requests BIGINT NOT NULL DEFAULT 0 CHECK (actual_provider_requests >= 0),
    actual_command_output_bytes BIGINT NOT NULL DEFAULT 0 CHECK (actual_command_output_bytes >= 0),
    actual_artifact_bytes BIGINT NOT NULL DEFAULT 0 CHECK (actual_artifact_bytes >= 0),
    actual_workspace_disk_bytes BIGINT NOT NULL DEFAULT 0 CHECK (actual_workspace_disk_bytes >= 0),
    actual_workspace_file_count BIGINT NOT NULL DEFAULT 0 CHECK (actual_workspace_file_count >= 0),

    UNIQUE (owner_id, workspace_id, run_id, attempt_number),
    UNIQUE (id, owner_id, workspace_id, run_id, attempt_number),
    FOREIGN KEY (owner_id, workspace_id, run_id)
        REFERENCES agent_runs(owner_id, workspace_id, id) ON DELETE CASCADE,
    CHECK ((mode = 'execute') = writable),
    CHECK (NOT resource_active OR writable),
    CHECK (NOT writable OR state NOT IN ('active', 'reconciliation_required') OR resource_active),
    CHECK (state NOT IN ('active', 'reconciliation_required') OR started_at IS NOT NULL),
    CHECK (started_at IS NULL OR started_at >= created_at),
    CHECK (NOT resource_active OR state = 'reserved' OR started_at IS NOT NULL),
    CHECK (reconciliation_event_key IS NULL OR (
        char_length(reconciliation_event_key) BETWEEN 1 AND 128 AND state = 'committed' AND
        resource_active = FALSE AND finished_at IS NOT NULL
    )),
    CHECK ((state IN ('reserved', 'active', 'reconciliation_required')) = (finished_at IS NULL)),
    CHECK (state <> 'released' OR (resource_active = FALSE AND
        accounted_sandbox_runtime_ms = 0 AND accounted_wall_clock_ms = 0 AND accounted_tool_calls = 0 AND
        accounted_provider_requests = 0 AND accounted_command_output_bytes = 0 AND accounted_artifact_bytes = 0 AND
        accounted_workspace_disk_bytes = 0 AND accounted_workspace_file_count = 0)),
    CHECK (updated_at >= created_at AND (finished_at IS NULL OR finished_at >= created_at))
);

CREATE INDEX idx_agent_quota_owner_active
    ON agent_execution_reservations (owner_id, created_at)
    WHERE resource_active = TRUE AND writable = TRUE;
CREATE INDEX idx_agent_quota_workspace_active
    ON agent_execution_reservations (owner_id, workspace_id, created_at)
    WHERE resource_active = TRUE AND writable = TRUE;
CREATE INDEX idx_agent_quota_owner_window
    ON agent_execution_reservations (owner_id, created_at)
    WHERE state <> 'released';
CREATE INDEX idx_agent_quota_workspace_window
    ON agent_execution_reservations (owner_id, workspace_id, created_at)
    WHERE state <> 'released';

CREATE TABLE agent_execution_usage_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id UUID NOT NULL,
    owner_id UUID NOT NULL,
    workspace_id UUID NOT NULL,
    run_id UUID NOT NULL,
    attempt_number INTEGER NOT NULL CHECK (attempt_number > 0),
    event_key VARCHAR(128) NOT NULL CHECK (char_length(event_key) BETWEEN 1 AND 128),
    event_kind VARCHAR(32) NOT NULL CHECK (event_kind IN (
        'reservation', 'allocation_started', 'provider_request', 'tool_call', 'measurement',
        'outcome_unknown', 'released_before_allocation', 'attempt_committed', 'reconciled'
    )),
    request_fingerprint CHAR(64) NOT NULL CHECK (char_length(request_fingerprint) = 64),
    sandbox_runtime_ms BIGINT NOT NULL DEFAULT 0 CHECK (sandbox_runtime_ms >= 0),
    wall_clock_ms BIGINT NOT NULL DEFAULT 0 CHECK (wall_clock_ms >= 0),
    tool_calls BIGINT NOT NULL DEFAULT 0 CHECK (tool_calls >= 0),
    provider_requests BIGINT NOT NULL DEFAULT 0 CHECK (provider_requests >= 0),
    command_output_bytes BIGINT NOT NULL DEFAULT 0 CHECK (command_output_bytes >= 0),
    artifact_bytes BIGINT NOT NULL DEFAULT 0 CHECK (artifact_bytes >= 0),
    workspace_disk_bytes BIGINT NOT NULL DEFAULT 0 CHECK (workspace_disk_bytes >= 0),
    workspace_file_count BIGINT NOT NULL DEFAULT 0 CHECK (workspace_file_count >= 0),
    limit_exceeded BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (reservation_id, event_key),
    FOREIGN KEY (reservation_id, owner_id, workspace_id, run_id, attempt_number)
        REFERENCES agent_execution_reservations(id, owner_id, workspace_id, run_id, attempt_number)
        ON DELETE CASCADE
);

CREATE INDEX idx_agent_quota_events_owner
    ON agent_execution_usage_events (owner_id, workspace_id, run_id, attempt_number, created_at);

CREATE OR REPLACE FUNCTION guard_agent_execution_usage_event_insert() RETURNS TRIGGER AS $$
DECLARE
    reservation_row agent_execution_reservations%ROWTYPE;
BEGIN
    SELECT * INTO reservation_row
    FROM agent_execution_reservations
    WHERE id = NEW.reservation_id
    FOR UPDATE;
    IF reservation_row.reconciliation_event_key IS NOT NULL THEN
        RAISE EXCEPTION 'Finalized Agent quota reservation cannot accept usage events';
    END IF;
    IF NEW.event_kind = 'reconciled' THEN
        IF current_user <> 'giga_agent_quota_owner' THEN
            RAISE EXCEPTION 'Reconciliation audit events require the controlled finalization operation';
        END IF;
        IF reservation_row.state <> 'committed' OR NOT reservation_row.resource_active OR
           reservation_row.finished_at IS NULL THEN
            RAISE EXCEPTION 'Reconciliation audit event does not match a held committed reservation';
        END IF;
        IF ROW(
            NEW.sandbox_runtime_ms, NEW.wall_clock_ms, NEW.tool_calls, NEW.provider_requests,
            NEW.command_output_bytes, NEW.artifact_bytes, NEW.workspace_disk_bytes, NEW.workspace_file_count
        ) IS DISTINCT FROM ROW(
            reservation_row.actual_sandbox_runtime_ms, reservation_row.actual_wall_clock_ms,
            reservation_row.actual_tool_calls, reservation_row.actual_provider_requests,
            reservation_row.actual_command_output_bytes, reservation_row.actual_artifact_bytes,
            reservation_row.actual_workspace_disk_bytes, reservation_row.actual_workspace_file_count
        ) OR ROW(
            reservation_row.actual_sandbox_runtime_ms, reservation_row.actual_wall_clock_ms,
            reservation_row.actual_tool_calls, reservation_row.actual_provider_requests,
            reservation_row.actual_command_output_bytes, reservation_row.actual_artifact_bytes,
            reservation_row.actual_workspace_disk_bytes, reservation_row.actual_workspace_file_count
        ) IS DISTINCT FROM ROW(
            reservation_row.accounted_sandbox_runtime_ms, reservation_row.accounted_wall_clock_ms,
            reservation_row.accounted_tool_calls, reservation_row.accounted_provider_requests,
            reservation_row.accounted_command_output_bytes, reservation_row.accounted_artifact_bytes,
            reservation_row.accounted_workspace_disk_bytes, reservation_row.accounted_workspace_file_count
        ) THEN
            RAISE EXCEPTION 'Reconciliation audit measurements do not match reservation accounting';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_agent_execution_usage_event_insert
    BEFORE INSERT ON agent_execution_usage_events
    FOR EACH ROW EXECUTE FUNCTION guard_agent_execution_usage_event_insert();

CREATE OR REPLACE FUNCTION guard_agent_execution_reservation_update() RETURNS TRIGGER AS $$
DECLARE
    has_reconciliation_event BOOLEAN;
BEGIN
    IF ROW(NEW.id, NEW.owner_id, NEW.workspace_id, NEW.run_id, NEW.attempt_number, NEW.mode,
        NEW.writable, NEW.policy_version, NEW.lease_token_hash, NEW.created_at,
        NEW.max_sandbox_runtime_ms, NEW.max_wall_clock_ms, NEW.max_tool_calls,
        NEW.max_provider_requests, NEW.max_command_output_bytes, NEW.max_artifact_bytes,
        NEW.max_workspace_disk_bytes, NEW.max_workspace_file_count)
       IS DISTINCT FROM ROW(OLD.id, OLD.owner_id, OLD.workspace_id, OLD.run_id, OLD.attempt_number, OLD.mode,
        OLD.writable, OLD.policy_version, OLD.lease_token_hash, OLD.created_at,
        OLD.max_sandbox_runtime_ms, OLD.max_wall_clock_ms, OLD.max_tool_calls,
        OLD.max_provider_requests, OLD.max_command_output_bytes, OLD.max_artifact_bytes,
        OLD.max_workspace_disk_bytes, OLD.max_workspace_file_count) THEN
        RAISE EXCEPTION 'Agent quota reservation identity and policy are immutable';
    END IF;
    IF OLD.state = 'released' AND NEW IS DISTINCT FROM OLD THEN
        RAISE EXCEPTION 'Released Agent quota reservation is immutable';
    END IF;
    IF OLD.state = 'committed' AND NEW.state NOT IN ('committed') THEN
        RAISE EXCEPTION 'Committed Agent quota reservation cannot be reopened';
    END IF;
    IF OLD.resource_active = FALSE AND NEW.resource_active = TRUE THEN
        RAISE EXCEPTION 'Released Agent quota capacity cannot be reactivated';
    END IF;
    IF OLD.started_at IS NULL AND NEW.started_at IS NOT NULL THEN
        IF OLD.state <> 'reserved' OR NEW.state <> 'active' THEN
            RAISE EXCEPTION 'Agent execution start timestamp may only be set when allocation starts';
        END IF;
        NEW.started_at = clock_timestamp();
    ELSIF OLD.started_at IS NOT NULL AND NEW.started_at IS DISTINCT FROM OLD.started_at THEN
        RAISE EXCEPTION 'Agent execution start timestamp is immutable';
    END IF;
    IF NEW.actual_wall_clock_ms < OLD.actual_wall_clock_ms THEN
        RAISE EXCEPTION 'Agent actual wall-clock usage cannot decrease';
    END IF;
    IF OLD.reconciliation_event_key IS NOT NULL AND ROW(
        NEW.reconciliation_event_key, NEW.state, NEW.resource_active, NEW.finished_at,
        NEW.actual_sandbox_runtime_ms, NEW.actual_wall_clock_ms, NEW.actual_tool_calls,
        NEW.actual_provider_requests, NEW.actual_command_output_bytes, NEW.actual_artifact_bytes,
        NEW.actual_workspace_disk_bytes, NEW.actual_workspace_file_count,
        NEW.accounted_sandbox_runtime_ms, NEW.accounted_wall_clock_ms, NEW.accounted_tool_calls,
        NEW.accounted_provider_requests, NEW.accounted_command_output_bytes, NEW.accounted_artifact_bytes,
        NEW.accounted_workspace_disk_bytes, NEW.accounted_workspace_file_count
    ) IS DISTINCT FROM ROW(
        OLD.reconciliation_event_key, OLD.state, OLD.resource_active, OLD.finished_at,
        OLD.actual_sandbox_runtime_ms, OLD.actual_wall_clock_ms, OLD.actual_tool_calls,
        OLD.actual_provider_requests, OLD.actual_command_output_bytes, OLD.actual_artifact_bytes,
        OLD.actual_workspace_disk_bytes, OLD.actual_workspace_file_count,
        OLD.accounted_sandbox_runtime_ms, OLD.accounted_wall_clock_ms, OLD.accounted_tool_calls,
        OLD.accounted_provider_requests, OLD.accounted_command_output_bytes, OLD.accounted_artifact_bytes,
        OLD.accounted_workspace_disk_bytes, OLD.accounted_workspace_file_count
    ) THEN
        RAISE EXCEPTION 'Finalized Agent quota accounting is immutable';
    END IF;
    IF OLD.resource_active = TRUE AND NEW.resource_active = FALSE AND
       NEW.state = 'committed' AND NEW.reconciliation_event_key IS NULL THEN
        RAISE EXCEPTION 'Committed Agent quota capacity release requires reconciliation finalization';
    END IF;
    IF OLD.reconciliation_event_key IS NULL AND NEW.reconciliation_event_key IS NOT NULL THEN
        IF current_user <> 'giga_agent_quota_owner' THEN
            RAISE EXCEPTION 'Agent quota reconciliation finalization requires the controlled database operation';
        END IF;
        IF NEW.state <> 'committed' OR NEW.resource_active OR NEW.finished_at IS NULL THEN
            RAISE EXCEPTION 'Agent quota reconciliation finalization has an invalid state';
        END IF;
        SELECT EXISTS (
            SELECT 1 FROM agent_execution_usage_events
            WHERE reservation_id = NEW.id AND event_key = NEW.reconciliation_event_key
              AND event_kind = 'reconciled'
              AND sandbox_runtime_ms = NEW.actual_sandbox_runtime_ms
              AND wall_clock_ms = NEW.actual_wall_clock_ms
              AND tool_calls = NEW.actual_tool_calls
              AND provider_requests = NEW.actual_provider_requests
              AND command_output_bytes = NEW.actual_command_output_bytes
              AND artifact_bytes = NEW.actual_artifact_bytes
              AND workspace_disk_bytes = NEW.actual_workspace_disk_bytes
              AND workspace_file_count = NEW.actual_workspace_file_count
              AND ROW(
                  NEW.actual_sandbox_runtime_ms, NEW.actual_wall_clock_ms, NEW.actual_tool_calls,
                  NEW.actual_provider_requests, NEW.actual_command_output_bytes, NEW.actual_artifact_bytes,
                  NEW.actual_workspace_disk_bytes, NEW.actual_workspace_file_count
              ) IS NOT DISTINCT FROM ROW(
                  NEW.accounted_sandbox_runtime_ms, NEW.accounted_wall_clock_ms, NEW.accounted_tool_calls,
                  NEW.accounted_provider_requests, NEW.accounted_command_output_bytes, NEW.accounted_artifact_bytes,
                  NEW.accounted_workspace_disk_bytes, NEW.accounted_workspace_file_count
              )
        ) INTO has_reconciliation_event;
        IF NOT has_reconciliation_event THEN
            RAISE EXCEPTION 'Agent quota reconciliation finalization requires a matching audit event and accounting';
        END IF;
    END IF;
    IF OLD.state = 'reserved' AND NEW.state NOT IN ('reserved', 'active', 'released', 'reconciliation_required', 'committed') THEN
        RAISE EXCEPTION 'Invalid Agent quota reservation transition';
    END IF;
    IF OLD.state = 'active' AND NEW.state NOT IN ('active', 'reconciliation_required', 'committed') THEN
        RAISE EXCEPTION 'Invalid Agent quota reservation transition';
    END IF;
    IF OLD.state = 'reconciliation_required' AND NEW.state NOT IN ('reconciliation_required', 'committed') THEN
        RAISE EXCEPTION 'Invalid Agent quota reservation transition';
    END IF;
    NEW.updated_at = GREATEST(NOW(), OLD.updated_at);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_agent_execution_reservation_update
    BEFORE UPDATE ON agent_execution_reservations
    FOR EACH ROW EXECUTE FUNCTION guard_agent_execution_reservation_update();

CREATE OR REPLACE FUNCTION guard_agent_execution_reservation_delete() RETURNS TRIGGER AS $$
BEGIN
    IF pg_trigger_depth() <= 1 THEN
        RAISE EXCEPTION 'Agent quota reservations cannot be deleted directly';
    END IF;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_agent_execution_reservation_delete
    BEFORE DELETE ON agent_execution_reservations
    FOR EACH ROW EXECUTE FUNCTION guard_agent_execution_reservation_delete();

CREATE OR REPLACE FUNCTION guard_agent_execution_usage_event_update() RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'UPDATE' OR pg_trigger_depth() <= 1 THEN
        RAISE EXCEPTION 'Agent quota usage events are immutable';
    END IF;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_agent_execution_usage_event_update
    BEFORE UPDATE OR DELETE ON agent_execution_usage_events
    FOR EACH ROW EXECUTE FUNCTION guard_agent_execution_usage_event_update();

-- This SECURITY DEFINER operation is the only application path that can create
-- a reconciled event and release committed writable capacity. It stages the
-- final accounting, inserts its matching audit event, and releases the slot in
-- one transaction. The API role cannot write the marker or reconciled events.
DO $finalizer$
DECLARE
    quota_schema TEXT := current_schema();
BEGIN
    EXECUTE format($function$
        CREATE OR REPLACE FUNCTION %I.finalize_agent_execution_reconciliation(
            p_reservation_id UUID,
            p_event_key VARCHAR,
            p_request_fingerprint CHAR(64),
            p_sandbox_runtime_ms BIGINT,
            p_wall_clock_ms BIGINT,
            p_tool_calls BIGINT,
            p_provider_requests BIGINT,
            p_command_output_bytes BIGINT,
            p_artifact_bytes BIGINT,
            p_workspace_disk_bytes BIGINT,
            p_workspace_file_count BIGINT,
            p_limit_exceeded BOOLEAN
        ) RETURNS VOID
        LANGUAGE plpgsql
        SECURITY DEFINER
        SET search_path = pg_catalog, %I
        AS $body$
        DECLARE
            reservation_row agent_execution_reservations%%ROWTYPE;
            existing_event agent_execution_usage_events%%ROWTYPE;
        BEGIN
            IF p_event_key IS NULL OR char_length(p_event_key) NOT BETWEEN 1 AND 128 OR
               p_request_fingerprint IS NULL OR p_request_fingerprint::TEXT !~ '^[0-9a-f]{64}$' THEN
                RAISE EXCEPTION 'Invalid Agent quota reconciliation identity';
            END IF;
            SELECT * INTO reservation_row
            FROM agent_execution_reservations
            WHERE id = p_reservation_id
            FOR UPDATE;
            IF NOT FOUND THEN
                RAISE EXCEPTION 'Agent quota reservation does not exist';
            END IF;

            IF reservation_row.reconciliation_event_key IS NOT NULL THEN
                SELECT * INTO existing_event
                FROM agent_execution_usage_events
                WHERE reservation_id = p_reservation_id
                  AND event_key = reservation_row.reconciliation_event_key;
                IF reservation_row.reconciliation_event_key = p_event_key AND
                   existing_event.event_kind = 'reconciled' AND
                   existing_event.request_fingerprint = p_request_fingerprint AND
                   ROW(
                       existing_event.sandbox_runtime_ms, existing_event.wall_clock_ms,
                       existing_event.tool_calls, existing_event.provider_requests,
                       existing_event.command_output_bytes, existing_event.artifact_bytes,
                       existing_event.workspace_disk_bytes, existing_event.workspace_file_count,
                       existing_event.limit_exceeded
                   ) IS NOT DISTINCT FROM ROW(
                       p_sandbox_runtime_ms, p_wall_clock_ms, p_tool_calls, p_provider_requests,
                       p_command_output_bytes, p_artifact_bytes, p_workspace_disk_bytes,
                       p_workspace_file_count, p_limit_exceeded
                   ) AND ROW(
                       reservation_row.actual_sandbox_runtime_ms, reservation_row.actual_wall_clock_ms,
                       reservation_row.actual_tool_calls, reservation_row.actual_provider_requests,
                       reservation_row.actual_command_output_bytes, reservation_row.actual_artifact_bytes,
                       reservation_row.actual_workspace_disk_bytes, reservation_row.actual_workspace_file_count
                   ) IS NOT DISTINCT FROM ROW(
                       p_sandbox_runtime_ms, p_wall_clock_ms, p_tool_calls, p_provider_requests,
                       p_command_output_bytes, p_artifact_bytes, p_workspace_disk_bytes, p_workspace_file_count
                   ) AND ROW(
                       reservation_row.accounted_sandbox_runtime_ms, reservation_row.accounted_wall_clock_ms,
                       reservation_row.accounted_tool_calls, reservation_row.accounted_provider_requests,
                       reservation_row.accounted_command_output_bytes, reservation_row.accounted_artifact_bytes,
                       reservation_row.accounted_workspace_disk_bytes, reservation_row.accounted_workspace_file_count
                   ) IS NOT DISTINCT FROM ROW(
                       p_sandbox_runtime_ms, p_wall_clock_ms, p_tool_calls, p_provider_requests,
                       p_command_output_bytes, p_artifact_bytes, p_workspace_disk_bytes, p_workspace_file_count
                   ) THEN
                    RETURN;
                END IF;
                RAISE EXCEPTION 'Agent quota reconciliation is already finalized with another request';
            END IF;

            IF reservation_row.state NOT IN ('reconciliation_required', 'committed') OR
               NOT reservation_row.resource_active THEN
                RAISE EXCEPTION 'Agent quota reservation is not held for reconciliation';
            END IF;

            UPDATE agent_execution_reservations SET
                state = 'committed',
                finished_at = COALESCE(finished_at, clock_timestamp()),
                actual_sandbox_runtime_ms = p_sandbox_runtime_ms,
                actual_wall_clock_ms = p_wall_clock_ms,
                actual_tool_calls = p_tool_calls,
                actual_provider_requests = p_provider_requests,
                actual_command_output_bytes = p_command_output_bytes,
                actual_artifact_bytes = p_artifact_bytes,
                actual_workspace_disk_bytes = p_workspace_disk_bytes,
                actual_workspace_file_count = p_workspace_file_count,
                accounted_sandbox_runtime_ms = p_sandbox_runtime_ms,
                accounted_wall_clock_ms = p_wall_clock_ms,
                accounted_tool_calls = p_tool_calls,
                accounted_provider_requests = p_provider_requests,
                accounted_command_output_bytes = p_command_output_bytes,
                accounted_artifact_bytes = p_artifact_bytes,
                accounted_workspace_disk_bytes = p_workspace_disk_bytes,
                accounted_workspace_file_count = p_workspace_file_count
            WHERE id = p_reservation_id;

            INSERT INTO agent_execution_usage_events (
                reservation_id, owner_id, workspace_id, run_id, attempt_number,
                event_key, event_kind, request_fingerprint,
                sandbox_runtime_ms, wall_clock_ms, tool_calls, provider_requests,
                command_output_bytes, artifact_bytes, workspace_disk_bytes, workspace_file_count,
                limit_exceeded
            ) VALUES (
                reservation_row.id, reservation_row.owner_id, reservation_row.workspace_id,
                reservation_row.run_id, reservation_row.attempt_number,
                p_event_key, 'reconciled', p_request_fingerprint,
                p_sandbox_runtime_ms, p_wall_clock_ms, p_tool_calls, p_provider_requests,
                p_command_output_bytes, p_artifact_bytes, p_workspace_disk_bytes, p_workspace_file_count,
                p_limit_exceeded
            );

            UPDATE agent_execution_reservations SET
                resource_active = FALSE,
                reconciliation_event_key = p_event_key
            WHERE id = p_reservation_id;
        END;
        $body$
    $function$, quota_schema, quota_schema);
END;
$finalizer$;

-- Establish the actual privilege boundary. The application group retains the
-- API's pre-existing table access, then receives only the quota columns and
-- operations needed by AgentQuotaService. It cannot insert reconciliation
-- events or update reconciliation_event_key.
DO $quota_privileges$
DECLARE
    quota_schema TEXT := current_schema();
    migration_login NAME := current_user;
BEGIN
    EXECUTE format('GRANT USAGE, CREATE ON SCHEMA %I TO giga_agent_quota_owner', quota_schema);
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO giga_api_runtime', quota_schema);
    EXECUTE format('GRANT SELECT ON %I.agent_runs TO giga_agent_quota_owner', quota_schema);
    EXECUTE format('GRANT UPDATE (updated_at) ON %I.agent_runs TO giga_agent_quota_owner', quota_schema);

    EXECUTE format('ALTER TABLE %I.agent_execution_reservations OWNER TO giga_agent_quota_owner', quota_schema);
    EXECUTE format('ALTER TABLE %I.agent_execution_usage_events OWNER TO giga_agent_quota_owner', quota_schema);
    EXECUTE format('ALTER FUNCTION %I.finalize_agent_execution_reconciliation(uuid, character varying, character, bigint, bigint, bigint, bigint, bigint, bigint, bigint, bigint, boolean) OWNER TO giga_agent_quota_owner', quota_schema);

    EXECUTE format('GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA %I TO giga_api_runtime', quota_schema);
    EXECUTE format('GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA %I TO giga_api_runtime', quota_schema);
    EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I GRANT ALL PRIVILEGES ON TABLES TO giga_api_runtime', migration_login, quota_schema);
    EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I GRANT ALL PRIVILEGES ON SEQUENCES TO giga_api_runtime', migration_login, quota_schema);

    EXECUTE format('REVOKE ALL PRIVILEGES ON %I.agent_execution_reservations FROM giga_api_runtime', quota_schema);
    EXECUTE format('REVOKE ALL PRIVILEGES ON %I.agent_execution_usage_events FROM giga_api_runtime', quota_schema);
    EXECUTE format('GRANT SELECT ON %I.agent_execution_reservations TO giga_api_runtime', quota_schema);
    EXECUTE format('GRANT SELECT ON %I.agent_execution_usage_events TO giga_api_runtime', quota_schema);
    EXECUTE format('GRANT INSERT (owner_id, workspace_id, run_id, attempt_number, mode, state, resource_active, writable, policy_version, lease_token_hash, max_sandbox_runtime_ms, max_wall_clock_ms, max_tool_calls, max_provider_requests, max_command_output_bytes, max_artifact_bytes, max_workspace_disk_bytes, max_workspace_file_count, accounted_sandbox_runtime_ms, accounted_wall_clock_ms, accounted_tool_calls, accounted_provider_requests, accounted_command_output_bytes, accounted_artifact_bytes, accounted_workspace_disk_bytes, accounted_workspace_file_count) ON %I.agent_execution_reservations TO giga_api_runtime', quota_schema);
    EXECUTE format('GRANT UPDATE (state, resource_active, updated_at, started_at, finished_at, actual_sandbox_runtime_ms, actual_wall_clock_ms, actual_tool_calls, actual_provider_requests, actual_command_output_bytes, actual_artifact_bytes, actual_workspace_disk_bytes, actual_workspace_file_count, accounted_sandbox_runtime_ms, accounted_wall_clock_ms, accounted_tool_calls, accounted_provider_requests, accounted_command_output_bytes, accounted_artifact_bytes, accounted_workspace_disk_bytes, accounted_workspace_file_count) ON %I.agent_execution_reservations TO giga_api_runtime', quota_schema);
    EXECUTE format('GRANT INSERT (reservation_id, owner_id, workspace_id, run_id, attempt_number, event_key, event_kind, request_fingerprint, sandbox_runtime_ms, wall_clock_ms, tool_calls, provider_requests, command_output_bytes, artifact_bytes, workspace_disk_bytes, workspace_file_count, limit_exceeded) ON %I.agent_execution_usage_events TO giga_api_runtime', quota_schema);

    EXECUTE format('REVOKE ALL ON FUNCTION %I.finalize_agent_execution_reconciliation(uuid, character varying, character, bigint, bigint, bigint, bigint, bigint, bigint, bigint, bigint, boolean) FROM PUBLIC', quota_schema);
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO giga_agent_quota_finalizer', quota_schema);
    EXECUTE format('GRANT SELECT ON %I.agent_runs, %I.agent_execution_reservations, %I.agent_execution_usage_events TO giga_agent_quota_finalizer', quota_schema, quota_schema, quota_schema);
    EXECUTE format('GRANT UPDATE (updated_at) ON %I.agent_runs TO giga_agent_quota_finalizer', quota_schema);
    EXECUTE format('GRANT UPDATE (updated_at) ON %I.agent_execution_reservations TO giga_agent_quota_finalizer', quota_schema);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %I.finalize_agent_execution_reconciliation(uuid, character varying, character, bigint, bigint, bigint, bigint, bigint, bigint, bigint, bigint, boolean) TO giga_agent_quota_finalizer', quota_schema);
END;
$quota_privileges$;`
  },
  { version: 16, name: '016_agent_attempt_lifecycle_fence', sql: "-- Migration 016: durable exact-attempt fence and provider/runtime operation ledger.\r\n-- A missing in-memory sandbox is never treated as proof that allocation stopped.\r\n\r\nDO $$\r\nDECLARE\r\n    migration_login NAME := current_user;\r\nBEGIN\r\n    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'giga_agent_lifecycle_owner') THEN\r\n        EXECUTE 'CREATE ROLE giga_agent_lifecycle_owner NOLOGIN NOINHERIT';\r\n    ELSIF (SELECT rolcanlogin FROM pg_roles WHERE rolname = 'giga_agent_lifecycle_owner') THEN\r\n        RAISE EXCEPTION 'giga_agent_lifecycle_owner must be a NOLOGIN role';\r\n    END IF;\r\n    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'giga_api_runtime') THEN\r\n        EXECUTE 'CREATE ROLE giga_api_runtime NOLOGIN NOINHERIT';\r\n    ELSIF (SELECT rolcanlogin FROM pg_roles WHERE rolname = 'giga_api_runtime') THEN\r\n        RAISE EXCEPTION 'giga_api_runtime must be a NOLOGIN role';\r\n    END IF;\r\n    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'giga_agent_lifecycle_finalizer') THEN\r\n        EXECUTE 'CREATE ROLE giga_agent_lifecycle_finalizer NOLOGIN NOINHERIT';\r\n    ELSIF (SELECT rolcanlogin FROM pg_roles WHERE rolname = 'giga_agent_lifecycle_finalizer') THEN\r\n        RAISE EXCEPTION 'giga_agent_lifecycle_finalizer must be a NOLOGIN role';\r\n    END IF;\r\n    -- Runtime credentials must never acquire the provider-authoritative boundary.\r\n    EXECUTE 'REVOKE giga_agent_lifecycle_owner FROM giga_api_runtime';\r\n    EXECUTE 'REVOKE giga_agent_lifecycle_finalizer FROM giga_api_runtime';\r\n    EXECUTE 'REVOKE giga_agent_lifecycle_owner FROM giga_agent_lifecycle_finalizer';\r\n    IF pg_has_role('giga_api_runtime', 'giga_agent_lifecycle_owner', 'MEMBER') OR\r\n       pg_has_role('giga_api_runtime', 'giga_agent_lifecycle_finalizer', 'MEMBER') THEN\r\n        RAISE EXCEPTION 'giga_api_runtime must not inherit lifecycle owner or finalizer membership';\r\n    END IF;\r\n    IF pg_has_role('giga_agent_lifecycle_finalizer', 'giga_agent_lifecycle_owner', 'MEMBER') THEN\r\n        RAISE EXCEPTION 'giga_agent_lifecycle_finalizer must not inherit lifecycle owner membership';\r\n    END IF;\r\n    EXECUTE format('GRANT giga_agent_lifecycle_owner TO %I', migration_login);\r\nEND;\r\n$$;\r\n\r\nCREATE TABLE agent_sandbox_attempt_fences (\r\n    owner_id UUID NOT NULL,\r\n    workspace_id UUID NOT NULL,\r\n    run_id UUID NOT NULL,\r\n    attempt_number INTEGER NOT NULL CHECK (attempt_number > 0),\r\n    generation UUID NOT NULL,\r\n    fenced_at TIMESTAMPTZ,\r\n    fence_reason VARCHAR(128),\r\n    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),\r\n    PRIMARY KEY (owner_id, workspace_id, run_id, attempt_number),\r\n    UNIQUE (owner_id, workspace_id, run_id, attempt_number, generation),\r\n    FOREIGN KEY (owner_id, workspace_id, run_id)\r\n        REFERENCES agent_runs(owner_id, workspace_id, id) ON DELETE CASCADE\r\n);\r\n\r\nALTER TABLE agent_sandbox_sessions ADD COLUMN attempt_generation UUID;\r\n\r\nINSERT INTO agent_sandbox_attempt_fences (\r\n    owner_id, workspace_id, run_id, attempt_number, generation, fenced_at, fence_reason\r\n)\r\nSELECT owner_id, workspace_id, run_id, attempt_number, allocation_intent_id,\r\n       CASE WHEN lifecycle_state = 'destroyed' THEN destroyed_at ELSE NULL END,\r\n       CASE WHEN lifecycle_state = 'destroyed' THEN 'migration_016_terminal_session' ELSE NULL END\r\nFROM agent_sandbox_sessions\r\nON CONFLICT (owner_id, workspace_id, run_id, attempt_number) DO NOTHING;\r\n\r\nUPDATE agent_sandbox_sessions SET attempt_generation = allocation_intent_id;\r\n\r\nALTER TABLE agent_sandbox_sessions ALTER COLUMN attempt_generation SET NOT NULL;\r\nALTER TABLE agent_sandbox_sessions\r\n    ADD CONSTRAINT fk_agent_sandbox_attempt_generation\r\n    FOREIGN KEY (owner_id, workspace_id, run_id, attempt_number, attempt_generation)\r\n    REFERENCES agent_sandbox_attempt_fences(owner_id, workspace_id, run_id, attempt_number, generation);\r\n\r\nCREATE TABLE agent_sandbox_lifecycle_operations (\r\n    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),\r\n    session_id UUID NOT NULL REFERENCES agent_sandbox_sessions(id) ON DELETE CASCADE,\r\n    owner_id UUID NOT NULL,\r\n    workspace_id UUID NOT NULL,\r\n    run_id UUID NOT NULL,\r\n    attempt_number INTEGER NOT NULL CHECK (attempt_number > 0),\r\n    generation UUID NOT NULL,\r\n    operation_kind VARCHAR(16) NOT NULL CHECK (operation_kind IN ('allocation', 'tool', 'snapshot')),\r\n    state VARCHAR(16) NOT NULL CHECK (state IN ('not_started', 'in_progress', 'ambiguous', 'settled')),\r\n    outcome VARCHAR(16) CHECK (outcome IS NULL OR outcome IN ('resource', 'no_resource')),\r\n    provider_resource_id VARCHAR(128),\r\n    operation_name VARCHAR(128),\r\n    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),\r\n    settled_at TIMESTAMPTZ,\r\n    FOREIGN KEY (owner_id, workspace_id, run_id, attempt_number, generation)\r\n        REFERENCES agent_sandbox_attempt_fences(owner_id, workspace_id, run_id, attempt_number, generation) ON DELETE CASCADE,\r\n    CHECK ((state = 'settled') = (settled_at IS NOT NULL)),\r\n    CHECK (outcome IS NULL OR outcome <> 'resource' OR provider_resource_id IS NOT NULL)\r\n);\r\n\r\nCREATE UNIQUE INDEX uq_agent_sandbox_allocation_operation\r\n    ON agent_sandbox_lifecycle_operations (session_id) WHERE operation_kind = 'allocation';\r\nCREATE INDEX idx_agent_sandbox_unsettled_operations\r\n    ON agent_sandbox_lifecycle_operations (owner_id, workspace_id, run_id, attempt_number, state)\r\n    WHERE state <> 'settled';\r\n\r\n-- Existing rows without provider ids have unknown outcomes. Preserve them as ambiguous;\r\n-- TTL expiry cannot turn them into proof that the provider did not allocate a resource.\r\nINSERT INTO agent_sandbox_lifecycle_operations (\r\n    id, session_id, owner_id, workspace_id, run_id, attempt_number, generation,\r\n    operation_kind, state, outcome, provider_resource_id, operation_name, settled_at\r\n)\r\nSELECT s.allocation_intent_id, s.id, s.owner_id, s.workspace_id, s.run_id,\r\n       s.attempt_number, s.attempt_generation, 'allocation',\r\n       CASE WHEN s.provider_session_id IS NULL THEN 'ambiguous' ELSE 'settled' END,\r\n       CASE WHEN s.provider_session_id IS NULL THEN NULL ELSE 'resource' END,\r\n       s.provider_session_id, 'migration_014_allocation',\r\n       CASE WHEN s.provider_session_id IS NULL THEN NULL ELSE COALESCE(s.destroyed_at, s.updated_at) END\r\nFROM agent_sandbox_sessions s;\r\n\r\nCREATE OR REPLACE FUNCTION guard_agent_sandbox_attempt_fence_update() RETURNS TRIGGER AS $$\r\nBEGIN\r\n    IF ROW(NEW.owner_id, NEW.workspace_id, NEW.run_id, NEW.attempt_number, NEW.generation, NEW.created_at)\r\n       IS DISTINCT FROM ROW(OLD.owner_id, OLD.workspace_id, OLD.run_id, OLD.attempt_number, OLD.generation, OLD.created_at) THEN\r\n        RAISE EXCEPTION 'Sandbox attempt fence identity is immutable';\r\n    END IF;\r\n    IF OLD.fenced_at IS NOT NULL AND NEW.fenced_at IS DISTINCT FROM OLD.fenced_at THEN\r\n        RAISE EXCEPTION 'Sandbox attempt fence is terminal and cannot be cleared';\r\n    END IF;\r\n    IF OLD.fence_reason IS NOT NULL AND NEW.fence_reason IS DISTINCT FROM OLD.fence_reason THEN\r\n        RAISE EXCEPTION 'Sandbox attempt fence reason is immutable';\r\n    END IF;\r\n    RETURN NEW;\r\nEND;\r\n$$ LANGUAGE plpgsql;\r\n\r\nCREATE TRIGGER trg_agent_sandbox_attempt_fence_update\r\n    BEFORE UPDATE ON agent_sandbox_attempt_fences\r\n    FOR EACH ROW EXECUTE FUNCTION guard_agent_sandbox_attempt_fence_update();\r\n\r\nCREATE OR REPLACE FUNCTION guard_agent_sandbox_attempt_fence_delete() RETURNS TRIGGER AS $$\r\nBEGIN\r\n    IF pg_trigger_depth() <= 1 THEN\r\n        RAISE EXCEPTION 'Sandbox attempt fences cannot be deleted directly';\r\n    END IF;\r\n    RETURN OLD;\r\nEND;\r\n$$ LANGUAGE plpgsql;\r\n\r\nCREATE TRIGGER trg_agent_sandbox_attempt_fence_delete\r\n    BEFORE DELETE ON agent_sandbox_attempt_fences\r\n    FOR EACH ROW EXECUTE FUNCTION guard_agent_sandbox_attempt_fence_delete();\r\n\r\nCREATE OR REPLACE FUNCTION guard_agent_sandbox_session_generation() RETURNS TRIGGER AS $$\r\nDECLARE\r\n    fence_row agent_sandbox_attempt_fences%ROWTYPE;\r\nBEGIN\r\n    IF TG_OP = 'INSERT' THEN\r\n        IF NEW.lifecycle_state <> 'allocating' OR NEW.allocation_state <> 'pending' OR NEW.destroyed_at IS NOT NULL THEN\r\n            RAISE EXCEPTION 'New sandbox sessions must start in allocating state';\r\n        END IF;\r\n        -- Consistent lock order for allocation admission and fencing: run, then attempt fence.\r\n        PERFORM 1 FROM agent_runs\r\n         WHERE owner_id = NEW.owner_id AND workspace_id = NEW.workspace_id AND id = NEW.run_id\r\n         FOR UPDATE;\r\n        SELECT * INTO fence_row FROM agent_sandbox_attempt_fences\r\n         WHERE owner_id = NEW.owner_id AND workspace_id = NEW.workspace_id AND run_id = NEW.run_id\r\n           AND attempt_number = NEW.attempt_number FOR UPDATE;\r\n        IF NOT FOUND OR fence_row.generation <> NEW.attempt_generation OR fence_row.fenced_at IS NOT NULL THEN\r\n            RAISE EXCEPTION 'Sandbox attempt is fenced or generation is invalid';\r\n        END IF;\r\n    ELSE\r\n        IF NEW.attempt_generation IS DISTINCT FROM OLD.attempt_generation THEN\r\n            RAISE EXCEPTION 'Sandbox attempt generation is immutable';\r\n        END IF;\r\n        IF NEW.lifecycle_state = 'active' THEN\r\n            SELECT * INTO fence_row FROM agent_sandbox_attempt_fences\r\n             WHERE owner_id = NEW.owner_id AND workspace_id = NEW.workspace_id AND run_id = NEW.run_id\r\n               AND attempt_number = NEW.attempt_number AND generation = NEW.attempt_generation;\r\n            IF NOT FOUND OR fence_row.fenced_at IS NOT NULL THEN\r\n                RAISE EXCEPTION 'Fenced sandbox attempt cannot become active';\r\n            END IF;\r\n        END IF;\r\n    END IF;\r\n    RETURN NEW;\r\nEND;\r\n$$ LANGUAGE plpgsql;\r\n\r\nCREATE TRIGGER trg_agent_sandbox_session_generation\r\n    BEFORE INSERT OR UPDATE ON agent_sandbox_sessions\r\n    FOR EACH ROW EXECUTE FUNCTION guard_agent_sandbox_session_generation();\r\n\r\nCREATE OR REPLACE FUNCTION guard_agent_sandbox_operation() RETURNS TRIGGER AS $$\r\nDECLARE\r\n    fence_row agent_sandbox_attempt_fences%ROWTYPE;\r\nBEGIN\r\n    IF TG_OP = 'INSERT' THEN\r\n        IF NEW.operation_kind = 'allocation' THEN\r\n            IF NEW.state <> 'not_started' OR NEW.outcome IS NOT NULL OR NEW.provider_resource_id IS NOT NULL OR NEW.settled_at IS NOT NULL THEN\r\n                RAISE EXCEPTION 'New allocation operations must start in not_started state without outcome or provider resource ID';\r\n            END IF;\r\n        END IF;\r\n\r\n        -- Match the same lock order as attempt fencing, even for direct SQL inserts.\r\n        PERFORM 1 FROM agent_runs\r\n         WHERE owner_id = NEW.owner_id AND workspace_id = NEW.workspace_id AND id = NEW.run_id\r\n         FOR UPDATE;\r\n        SELECT * INTO fence_row FROM agent_sandbox_attempt_fences\r\n         WHERE owner_id = NEW.owner_id AND workspace_id = NEW.workspace_id AND run_id = NEW.run_id\r\n           AND attempt_number = NEW.attempt_number AND generation = NEW.generation FOR UPDATE;\r\n        IF NOT FOUND OR fence_row.fenced_at IS NOT NULL THEN\r\n            RAISE EXCEPTION 'Cannot start lifecycle work for a fenced sandbox attempt';\r\n        END IF;\r\n    ELSE\r\n        -- 1. Identity columns are strictly immutable\r\n        IF ROW(NEW.id, NEW.session_id, NEW.owner_id, NEW.workspace_id, NEW.run_id, NEW.attempt_number,\r\n               NEW.generation, NEW.operation_kind, NEW.created_at)\r\n           IS DISTINCT FROM ROW(OLD.id, OLD.session_id, OLD.owner_id, OLD.workspace_id, OLD.run_id,\r\n               OLD.attempt_number, OLD.generation, OLD.operation_kind, OLD.created_at) THEN\r\n            RAISE EXCEPTION 'Sandbox lifecycle operation identity is immutable';\r\n        END IF;\r\n\r\n        -- 2. Settled operations are terminal and immutable\r\n        IF OLD.state = 'settled' THEN\r\n            IF ROW(NEW.state, NEW.outcome, NEW.provider_resource_id, NEW.settled_at)\r\n               IS DISTINCT FROM ROW(OLD.state, OLD.outcome, OLD.provider_resource_id, OLD.settled_at) THEN\r\n                RAISE EXCEPTION 'Settled sandbox lifecycle operations are immutable';\r\n            END IF;\r\n            RETURN NEW;\r\n        END IF;\r\n\r\n        -- 3. Explicit Operation-State Transition Matrix\r\n        IF OLD.operation_kind = 'allocation' THEN\r\n            -- Authoritative settlement requires the controlled database routine\r\n            IF NEW.state = 'settled' AND OLD.state <> 'settled' THEN\r\n                IF current_user <> 'giga_agent_lifecycle_owner' THEN\r\n                    RAISE EXCEPTION 'Agent sandbox allocation settlement requires the controlled database operation';\r\n                END IF;\r\n            END IF;\r\n\r\n            IF OLD.state = 'not_started' THEN\r\n                IF NEW.state = 'in_progress' THEN\r\n                    PERFORM 1 FROM agent_runs\r\n                     WHERE owner_id = NEW.owner_id AND workspace_id = NEW.workspace_id AND id = NEW.run_id\r\n                     FOR UPDATE;\r\n                    SELECT * INTO fence_row FROM agent_sandbox_attempt_fences\r\n                     WHERE owner_id = NEW.owner_id AND workspace_id = NEW.workspace_id AND run_id = NEW.run_id\r\n                       AND attempt_number = NEW.attempt_number AND generation = NEW.generation FOR UPDATE;\r\n                    IF NOT FOUND OR fence_row.fenced_at IS NOT NULL THEN\r\n                        RAISE EXCEPTION 'Cannot start lifecycle work for a fenced sandbox attempt';\r\n                    END IF;\r\n                    IF NEW.outcome IS NOT NULL OR NEW.provider_resource_id IS NOT NULL OR NEW.settled_at IS NOT NULL THEN\r\n                        RAISE EXCEPTION 'In-progress allocation must not specify outcome or settled_at';\r\n                    END IF;\r\n                ELSIF NEW.state = 'settled' THEN\r\n                    IF NEW.outcome = 'no_resource' THEN\r\n                        -- Legitimate transition: never-started allocation settled as no_resource ONLY if durably fenced\r\n                        SELECT * INTO fence_row FROM agent_sandbox_attempt_fences\r\n                         WHERE owner_id = NEW.owner_id AND workspace_id = NEW.workspace_id AND run_id = NEW.run_id\r\n                           AND attempt_number = NEW.attempt_number AND generation = NEW.generation;\r\n                        IF NOT FOUND OR fence_row.fenced_at IS NULL THEN\r\n                            RAISE EXCEPTION 'Cannot settle never-started allocation as no_resource before attempt is durably fenced';\r\n                        END IF;\r\n                        IF NEW.provider_resource_id IS NOT NULL THEN\r\n                            RAISE EXCEPTION 'Allocation with no_resource outcome cannot specify provider resource id';\r\n                        END IF;\r\n                        IF NEW.settled_at IS NULL THEN\r\n                            NEW.settled_at = NOW();\r\n                        END IF;\r\n                    ELSIF NEW.outcome = 'resource' THEN\r\n                        IF NEW.provider_resource_id IS NULL THEN\r\n                            RAISE EXCEPTION 'Settled allocation with resource outcome requires provider resource id';\r\n                        END IF;\r\n                        IF NEW.settled_at IS NULL THEN\r\n                            NEW.settled_at = NOW();\r\n                        END IF;\r\n                    ELSE\r\n                        RAISE EXCEPTION 'Settled allocation requires valid outcome';\r\n                    END IF;\r\n                ELSE\r\n                    RAISE EXCEPTION 'Invalid allocation state transition from not_started to %', NEW.state;\r\n                END IF;\r\n\r\n            ELSIF OLD.state = 'in_progress' THEN\r\n                IF NEW.state = 'ambiguous' THEN\r\n                    IF NEW.outcome IS NOT NULL THEN\r\n                        RAISE EXCEPTION 'Ambiguous allocation must not specify outcome';\r\n                    END IF;\r\n                ELSIF NEW.state = 'settled' THEN\r\n                    IF NEW.outcome = 'resource' THEN\r\n                        IF NEW.provider_resource_id IS NULL THEN\r\n                            RAISE EXCEPTION 'Settled allocation with resource outcome requires provider resource id';\r\n                        END IF;\r\n                        IF NEW.settled_at IS NULL THEN\r\n                            NEW.settled_at = NOW();\r\n                        END IF;\r\n                    ELSIF NEW.outcome = 'no_resource' THEN\r\n                        SELECT * INTO fence_row FROM agent_sandbox_attempt_fences\r\n                         WHERE owner_id = NEW.owner_id AND workspace_id = NEW.workspace_id AND run_id = NEW.run_id\r\n                           AND attempt_number = NEW.attempt_number AND generation = NEW.generation;\r\n                        IF NOT FOUND OR fence_row.fenced_at IS NULL THEN\r\n                            RAISE EXCEPTION 'Cannot settle allocation as no_resource before attempt is durably fenced';\r\n                        END IF;\r\n                        IF NEW.provider_resource_id IS NOT NULL THEN\r\n                            RAISE EXCEPTION 'Allocation with no_resource outcome cannot specify provider resource id';\r\n                        END IF;\r\n                        PERFORM 1 FROM agent_sandbox_sessions\r\n                         WHERE owner_id = NEW.owner_id AND workspace_id = NEW.workspace_id AND run_id = NEW.run_id\r\n                           AND attempt_number = NEW.attempt_number AND attempt_generation = NEW.generation\r\n                           AND provider_session_id IS NULL;\r\n                        IF NOT FOUND THEN\r\n                            RAISE EXCEPTION 'Provider absence conflicts with the recorded sandbox resource';\r\n                        END IF;\r\n                        IF NEW.settled_at IS NULL THEN\r\n                            NEW.settled_at = NOW();\r\n                        END IF;\r\n                    ELSE\r\n                        RAISE EXCEPTION 'Settled allocation requires valid outcome';\r\n                    END IF;\r\n                ELSE\r\n                    RAISE EXCEPTION 'Invalid allocation state transition from in_progress to %', NEW.state;\r\n                END IF;\r\n\r\n            ELSIF OLD.state = 'ambiguous' THEN\r\n                IF NEW.state = 'settled' THEN\r\n                    IF NEW.outcome = 'resource' THEN\r\n                        IF NEW.provider_resource_id IS NULL THEN\r\n                            RAISE EXCEPTION 'Settled allocation with resource outcome requires provider resource id';\r\n                        END IF;\r\n                        IF NEW.settled_at IS NULL THEN\r\n                            NEW.settled_at = NOW();\r\n                        END IF;\r\n                    ELSIF NEW.outcome = 'no_resource' THEN\r\n                        SELECT * INTO fence_row FROM agent_sandbox_attempt_fences\r\n                         WHERE owner_id = NEW.owner_id AND workspace_id = NEW.workspace_id AND run_id = NEW.run_id\r\n                           AND attempt_number = NEW.attempt_number AND generation = NEW.generation;\r\n                        IF NOT FOUND OR fence_row.fenced_at IS NULL THEN\r\n                            RAISE EXCEPTION 'Cannot settle allocation as no_resource before attempt is durably fenced';\r\n                        END IF;\r\n                        IF NEW.provider_resource_id IS NOT NULL THEN\r\n                            RAISE EXCEPTION 'Allocation with no_resource outcome cannot specify provider resource id';\r\n                        END IF;\r\n                        PERFORM 1 FROM agent_sandbox_sessions\r\n                         WHERE owner_id = NEW.owner_id AND workspace_id = NEW.workspace_id AND run_id = NEW.run_id\r\n                           AND attempt_number = NEW.attempt_number AND attempt_generation = NEW.generation\r\n                           AND provider_session_id IS NULL;\r\n                        IF NOT FOUND THEN\r\n                            RAISE EXCEPTION 'Provider absence conflicts with the recorded sandbox resource';\r\n                        END IF;\r\n                        IF NEW.settled_at IS NULL THEN\r\n                            NEW.settled_at = NOW();\r\n                        END IF;\r\n                    ELSE\r\n                        RAISE EXCEPTION 'Settled allocation requires valid outcome';\r\n                    END IF;\r\n                ELSE\r\n                    RAISE EXCEPTION 'Invalid allocation state transition from ambiguous to %', NEW.state;\r\n                END IF;\r\n            END IF;\r\n\r\n        ELSIF OLD.operation_kind IN ('tool', 'snapshot') THEN\r\n            IF OLD.state = 'in_progress' THEN\r\n                IF NEW.state = 'ambiguous' THEN\r\n                    -- Ambiguous runtime operation allowed\r\n                ELSIF NEW.state = 'settled' THEN\r\n                    IF NEW.settled_at IS NULL THEN\r\n                        NEW.settled_at = NOW();\r\n                    END IF;\r\n                ELSE\r\n                    RAISE EXCEPTION 'Invalid runtime operation transition from in_progress to %', NEW.state;\r\n                END IF;\r\n            ELSIF OLD.state = 'ambiguous' THEN\r\n                IF NEW.state = 'settled' THEN\r\n                    IF NEW.settled_at IS NULL THEN\r\n                        NEW.settled_at = NOW();\r\n                    END IF;\r\n                ELSE\r\n                    RAISE EXCEPTION 'Invalid runtime operation transition from ambiguous to %', NEW.state;\r\n                END IF;\r\n            ELSE\r\n                RAISE EXCEPTION 'Invalid runtime operation state %', OLD.state;\r\n            END IF;\r\n        END IF;\r\n    END IF;\r\n    RETURN NEW;\r\nEND;\r\n$$ LANGUAGE plpgsql;\r\n\r\nCREATE TRIGGER trg_agent_sandbox_operation\r\n    BEFORE INSERT OR UPDATE ON agent_sandbox_lifecycle_operations\r\n    FOR EACH ROW EXECUTE FUNCTION guard_agent_sandbox_operation();\r\n\r\nCREATE OR REPLACE FUNCTION guard_agent_sandbox_operation_delete() RETURNS TRIGGER AS $$\r\nBEGIN\r\n    IF pg_trigger_depth() <= 1 THEN\r\n        RAISE EXCEPTION 'Sandbox lifecycle operations cannot be deleted directly';\r\n    END IF;\r\n    RETURN OLD;\r\nEND;\r\n$$ LANGUAGE plpgsql;\r\n\r\nCREATE TRIGGER trg_agent_sandbox_operation_delete\r\n    BEFORE DELETE ON agent_sandbox_lifecycle_operations\r\n    FOR EACH ROW EXECUTE FUNCTION guard_agent_sandbox_operation_delete();\r\n\r\n-- Replace guard_agent_sandbox_session_update to enforce lifecycle integrity on sandbox destruction\r\nCREATE OR REPLACE FUNCTION guard_agent_sandbox_session_update() RETURNS TRIGGER AS $$\r\nBEGIN\r\n    -- 1. Identity columns are strictly immutable\r\n    IF ROW(NEW.id, NEW.owner_id, NEW.workspace_id, NEW.run_id, NEW.attempt_number,\r\n           NEW.allocation_intent_id, NEW.attempt_generation, NEW.created_at)\r\n       IS DISTINCT FROM\r\n       ROW(OLD.id, OLD.owner_id, OLD.workspace_id, OLD.run_id, OLD.attempt_number,\r\n           OLD.allocation_intent_id, OLD.attempt_generation, OLD.created_at) THEN\r\n        RAISE EXCEPTION 'Sandbox session identity is immutable';\r\n    END IF;\r\n\r\n    -- 2. Terminal destroyed state: non-revival and immutability\r\n    IF OLD.lifecycle_state = 'destroyed' THEN\r\n        IF NEW.lifecycle_state <> 'destroyed' THEN\r\n            RAISE EXCEPTION 'Destroyed sandbox session is terminal and immutable';\r\n        END IF;\r\n        IF NEW.destroyed_at IS DISTINCT FROM OLD.destroyed_at THEN\r\n            RAISE EXCEPTION 'Destroyed sandbox session destroyed_at timestamp cannot be modified';\r\n        END IF;\r\n        IF NEW.provider_session_id IS DISTINCT FROM OLD.provider_session_id THEN\r\n            RAISE EXCEPTION 'Destroyed sandbox session provider_session_id cannot be modified';\r\n        END IF;\r\n    END IF;\r\n\r\n    -- 3. Transition into 'destroying' requires active cleanup lease and controlled operation\r\n    IF NEW.lifecycle_state = 'destroying' AND OLD.lifecycle_state <> 'destroying' THEN\r\n        IF current_user <> 'giga_agent_lifecycle_owner' THEN\r\n            RAISE EXCEPTION 'Claiming sandbox cleanup lease requires the controlled database operation';\r\n        END IF;\r\n        IF NEW.cleanup_state <> 'in_progress' OR NEW.cleanup_lease_expires_at IS NULL OR NEW.cleanup_lease_expires_at <= NOW() THEN\r\n            RAISE EXCEPTION 'Transition to destroying requires active cleanup lease';\r\n        END IF;\r\n    END IF;\r\n\r\n    -- 4. Transition into 'destroyed' requires verified invariants and controlled operation\r\n    IF NEW.lifecycle_state = 'destroyed' AND OLD.lifecycle_state <> 'destroyed' THEN\r\n        IF current_user <> 'giga_agent_lifecycle_owner' THEN\r\n            RAISE EXCEPTION 'Sandbox destruction finalization requires the controlled database operation';\r\n        END IF;\r\n\r\n        -- 4a. Old state must be 'destroying' (strictly no direct transition from stopping or active)\r\n        IF OLD.lifecycle_state <> 'destroying' THEN\r\n            RAISE EXCEPTION 'Direct transition to destroyed is forbidden from state %', OLD.lifecycle_state;\r\n        END IF;\r\n\r\n        -- 4b. Active cleanup lease must not be expired if in_progress\r\n        IF OLD.cleanup_state = 'in_progress' AND OLD.cleanup_lease_expires_at IS NOT NULL AND OLD.cleanup_lease_expires_at <= NOW() THEN\r\n            RAISE EXCEPTION 'Cannot destroy sandbox session with expired cleanup lease';\r\n        END IF;\r\n\r\n        -- 4c. Provider session ID required and cannot mismatch\r\n        IF NEW.provider_session_id IS NULL THEN\r\n            RAISE EXCEPTION 'Cannot destroy sandbox session without provider_session_id';\r\n        END IF;\r\n        IF OLD.provider_session_id IS NOT NULL AND NEW.provider_session_id <> OLD.provider_session_id THEN\r\n            RAISE EXCEPTION 'Provider session ID mismatch during destruction';\r\n        END IF;\r\n\r\n        -- 4d. Matching settled allocation operation with outcome = 'resource'\r\n        PERFORM 1 FROM agent_sandbox_lifecycle_operations\r\n         WHERE session_id = NEW.id\r\n           AND owner_id = NEW.owner_id\r\n           AND workspace_id = NEW.workspace_id\r\n           AND run_id = NEW.run_id\r\n           AND attempt_number = NEW.attempt_number\r\n           AND generation = NEW.attempt_generation\r\n           AND operation_kind = 'allocation'\r\n           AND state = 'settled'\r\n           AND outcome = 'resource'\r\n           AND provider_resource_id = NEW.provider_session_id;\r\n        IF NOT FOUND THEN\r\n            RAISE EXCEPTION 'Sandbox destruction requires a verified settled allocation operation with matching provider resource ID';\r\n        END IF;\r\n\r\n        -- 4e. Completed cleanup conditions\r\n        IF NEW.cleanup_state <> 'completed' OR NEW.cleanup_lease_token IS NOT NULL OR NEW.cleanup_lease_expires_at IS NOT NULL THEN\r\n            RAISE EXCEPTION 'Destroyed session must have completed cleanup and cleared cleanup lease';\r\n        END IF;\r\n\r\n        -- 4f. Populate destroyed_at\r\n        IF NEW.destroyed_at IS NULL THEN\r\n            NEW.destroyed_at = NOW();\r\n        END IF;\r\n    END IF;\r\n\r\n    -- Automatic timestamp update\r\n    NEW.updated_at = GREATEST(NOW(), OLD.updated_at);\r\n\r\n    RETURN NEW;\r\nEND;\r\n$$ LANGUAGE plpgsql;\r\n\r\nDROP TRIGGER IF EXISTS trg_agent_sandbox_session_update ON agent_sandbox_sessions;\r\nCREATE TRIGGER trg_agent_sandbox_session_update\r\n    BEFORE UPDATE ON agent_sandbox_sessions\r\n    FOR EACH ROW EXECUTE FUNCTION guard_agent_sandbox_session_update();\r\n\r\n-- Controlled SECURITY DEFINER routines owned by giga_agent_lifecycle_owner\r\nDO $lifecycle_functions$\r\nDECLARE\r\n    lifecycle_schema TEXT := current_schema();\r\nBEGIN\r\n    EXECUTE format($func$\r\n        CREATE OR REPLACE FUNCTION %I.settle_agent_sandbox_allocation(\r\n            p_session_id UUID,\r\n            p_owner_id UUID,\r\n            p_run_id UUID,\r\n            p_attempt_number INTEGER,\r\n            p_attempt_generation UUID,\r\n            p_outcome VARCHAR,\r\n            p_provider_resource_id VARCHAR DEFAULT NULL,\r\n            p_worker_lease_token VARCHAR DEFAULT NULL\r\n        ) RETURNS agent_sandbox_sessions\r\n        LANGUAGE plpgsql\r\n        SECURITY DEFINER\r\n        SET search_path = pg_catalog, %I\r\n        AS $body$\r\n        DECLARE\r\n            session_row agent_sandbox_sessions%%ROWTYPE;\r\n            op_row agent_sandbox_lifecycle_operations%%ROWTYPE;\r\n            fence_row agent_sandbox_attempt_fences%%ROWTYPE;\r\n            run_row agent_runs%%ROWTYPE;\r\n            v_fenced BOOLEAN := FALSE;\r\n            v_lifecycle_state VARCHAR(32);\r\n        BEGIN\r\n            IF p_outcome NOT IN ('resource', 'no_resource') THEN\r\n                RAISE EXCEPTION 'Invalid allocation outcome %%', p_outcome;\r\n            END IF;\r\n\r\n            IF p_outcome = 'resource' AND (p_provider_resource_id IS NULL OR char_length(p_provider_resource_id) < 1 OR char_length(p_provider_resource_id) > 128) THEN\r\n                RAISE EXCEPTION 'Settled allocation with resource outcome requires provider resource id';\r\n            END IF;\r\n\r\n            -- Consistent lock order: run -> fence -> session -> operation\r\n            SELECT * INTO run_row\r\n            FROM agent_runs\r\n            WHERE owner_id = p_owner_id AND id = p_run_id\r\n            FOR UPDATE;\r\n            IF NOT FOUND THEN\r\n                RAISE EXCEPTION 'Agent run not found';\r\n            END IF;\r\n\r\n            SELECT * INTO fence_row\r\n            FROM agent_sandbox_attempt_fences\r\n            WHERE owner_id = p_owner_id\r\n              AND workspace_id = run_row.workspace_id\r\n              AND run_id = p_run_id\r\n              AND attempt_number = p_attempt_number\r\n              AND generation = p_attempt_generation\r\n            FOR UPDATE;\r\n            IF NOT FOUND THEN\r\n                RAISE EXCEPTION 'Sandbox attempt generation no longer exists';\r\n            END IF;\r\n\r\n            SELECT * INTO session_row\r\n            FROM agent_sandbox_sessions\r\n            WHERE id = p_session_id AND owner_id = p_owner_id AND run_id = p_run_id\r\n            FOR UPDATE;\r\n            IF NOT FOUND THEN\r\n                RAISE EXCEPTION 'Sandbox session not found';\r\n            END IF;\r\n\r\n            IF session_row.attempt_number <> p_attempt_number OR session_row.attempt_generation <> p_attempt_generation THEN\r\n                RAISE EXCEPTION 'Sandbox attempt generation mismatch';\r\n            END IF;\r\n\r\n            SELECT * INTO op_row\r\n            FROM agent_sandbox_lifecycle_operations\r\n            WHERE id = session_row.allocation_intent_id\r\n              AND session_id = p_session_id\r\n              AND operation_kind = 'allocation'\r\n            FOR UPDATE;\r\n            IF NOT FOUND THEN\r\n                RAISE EXCEPTION 'Durable allocation operation is missing';\r\n            END IF;\r\n\r\n            -- Idempotency check: already settled\r\n            IF op_row.state = 'settled' THEN\r\n                IF op_row.outcome <> p_outcome OR (p_outcome = 'resource' AND op_row.provider_resource_id <> p_provider_resource_id) THEN\r\n                    RAISE EXCEPTION 'Allocation callback conflicts with its settled provider outcome';\r\n                END IF;\r\n                RETURN session_row;\r\n            END IF;\r\n\r\n            IF p_outcome = 'no_resource' THEN\r\n                IF fence_row.fenced_at IS NULL THEN\r\n                    RAISE EXCEPTION 'Cannot settle allocation as no_resource before attempt is durably fenced';\r\n                END IF;\r\n                IF session_row.provider_session_id IS NOT NULL THEN\r\n                    RAISE EXCEPTION 'Provider absence conflicts with the recorded sandbox resource';\r\n                END IF;\r\n                IF op_row.state NOT IN ('not_started', 'in_progress', 'ambiguous') THEN\r\n                    RAISE EXCEPTION 'Cannot settle %% allocation as no_resource', op_row.state;\r\n                END IF;\r\n\r\n                UPDATE agent_sandbox_lifecycle_operations SET\r\n                    state = 'settled',\r\n                    outcome = 'no_resource',\r\n                    provider_resource_id = NULL,\r\n                    settled_at = clock_timestamp()\r\n                WHERE id = op_row.id;\r\n\r\n                UPDATE agent_sandbox_sessions SET\r\n                    lifecycle_state = 'failed',\r\n                    allocation_state = 'failed',\r\n                    updated_at = clock_timestamp()\r\n                WHERE id = p_session_id\r\n                RETURNING * INTO session_row;\r\n\r\n                RETURN session_row;\r\n            END IF;\r\n\r\n            -- p_outcome = 'resource'\r\n            IF op_row.state = 'not_started' THEN\r\n                RAISE EXCEPTION 'Provider allocation callback arrived before the durable operation started';\r\n            END IF;\r\n\r\n            v_fenced := fence_row.fenced_at IS NOT NULL OR\r\n                run_row.status <> 'running' OR\r\n                run_row.attempt_count <> p_attempt_number OR\r\n                run_row.lease_token IS DISTINCT FROM session_row.lease_token OR\r\n                run_row.lease_expires_at IS NULL OR\r\n                run_row.lease_expires_at <= clock_timestamp() OR\r\n                (p_worker_lease_token IS NOT NULL AND p_worker_lease_token <> session_row.lease_token);\r\n\r\n            IF v_fenced AND fence_row.fenced_at IS NULL THEN\r\n                UPDATE agent_sandbox_attempt_fences SET\r\n                    fenced_at = clock_timestamp(),\r\n                    fence_reason = 'stale_allocation_callback'\r\n                WHERE owner_id = p_owner_id AND workspace_id = run_row.workspace_id\r\n                  AND run_id = p_run_id AND attempt_number = p_attempt_number\r\n                  AND generation = p_attempt_generation;\r\n            END IF;\r\n            IF v_fenced AND run_row.status = 'running' AND\r\n               run_row.attempt_count = p_attempt_number AND\r\n               run_row.lease_token = session_row.lease_token THEN\r\n                UPDATE agent_runs SET lease_token = NULL, lease_expires_at = clock_timestamp(),\r\n                    updated_at = clock_timestamp()\r\n                WHERE owner_id = p_owner_id AND workspace_id = run_row.workspace_id\r\n                  AND id = p_run_id AND attempt_count = p_attempt_number\r\n                  AND lease_token = session_row.lease_token;\r\n            END IF;\r\n\r\n            UPDATE agent_sandbox_lifecycle_operations SET\r\n                state = 'settled',\r\n                outcome = 'resource',\r\n                provider_resource_id = p_provider_resource_id,\r\n                settled_at = clock_timestamp()\r\n            WHERE id = op_row.id;\r\n\r\n            v_lifecycle_state := CASE WHEN v_fenced THEN 'cleanup_pending' ELSE 'active' END;\r\n\r\n            UPDATE agent_sandbox_sessions SET\r\n                provider_session_id = p_provider_resource_id,\r\n                lifecycle_state = v_lifecycle_state,\r\n                allocation_state = 'allocated',\r\n                cleanup_state = CASE WHEN v_fenced THEN 'pending' ELSE cleanup_state END,\r\n                updated_at = clock_timestamp()\r\n            WHERE id = p_session_id\r\n            RETURNING * INTO session_row;\r\n\r\n            RETURN session_row;\r\n        END;\r\n        $body$\r\n    $func$, lifecycle_schema, lifecycle_schema);\r\n\r\n    EXECUTE format($func$\r\n        CREATE OR REPLACE FUNCTION %I.claim_agent_sandbox_cleanup(\r\n            p_session_id UUID,\r\n            p_worker_id VARCHAR,\r\n            p_lease_token VARCHAR,\r\n            p_lease_duration_ms INTEGER\r\n        ) RETURNS agent_sandbox_sessions\r\n        LANGUAGE plpgsql\r\n        SECURITY DEFINER\r\n        SET search_path = pg_catalog, %I\r\n        AS $body$\r\n        DECLARE\r\n            session_row agent_sandbox_sessions%%ROWTYPE;\r\n            fence_row agent_sandbox_attempt_fences%%ROWTYPE;\r\n        BEGIN\r\n            SELECT * INTO session_row\r\n            FROM agent_sandbox_sessions\r\n            WHERE id = p_session_id\r\n            FOR UPDATE;\r\n\r\n            IF NOT FOUND THEN\r\n                RETURN NULL;\r\n            END IF;\r\n\r\n            -- Terminal sessions cannot be claimed for cleanup\r\n            IF session_row.lifecycle_state = 'destroyed' THEN\r\n                RETURN NULL;\r\n            END IF;\r\n\r\n            -- Active unexpired lease held by another claim cannot be preempted\r\n            IF session_row.cleanup_state = 'in_progress' AND\r\n               session_row.cleanup_lease_expires_at IS NOT NULL AND\r\n               session_row.cleanup_lease_expires_at > clock_timestamp() THEN\r\n                RETURN NULL;\r\n            END IF;\r\n\r\n            SELECT * INTO fence_row\r\n            FROM agent_sandbox_attempt_fences\r\n            WHERE owner_id = session_row.owner_id\r\n              AND workspace_id = session_row.workspace_id\r\n              AND run_id = session_row.run_id\r\n              AND attempt_number = session_row.attempt_number\r\n              AND generation = session_row.attempt_generation;\r\n\r\n            IF NOT FOUND THEN\r\n                RAISE EXCEPTION 'Attempt fence missing for sandbox session';\r\n            END IF;\r\n\r\n            UPDATE agent_sandbox_sessions SET\r\n                lifecycle_state = 'destroying',\r\n                cleanup_state = 'in_progress',\r\n                cleanup_worker_id = p_worker_id,\r\n                cleanup_lease_token = p_lease_token,\r\n                cleanup_lease_expires_at = clock_timestamp() + (p_lease_duration_ms * INTERVAL '1 millisecond'),\r\n                updated_at = clock_timestamp()\r\n            WHERE id = p_session_id\r\n            RETURNING * INTO session_row;\r\n\r\n            RETURN session_row;\r\n        END;\r\n        $body$\r\n    $func$, lifecycle_schema, lifecycle_schema);\r\n\r\n    EXECUTE format($func$\r\n        CREATE OR REPLACE FUNCTION %I.finalize_agent_sandbox_destruction(\r\n            p_session_id UUID,\r\n            p_provider_session_id VARCHAR,\r\n            p_lease_token VARCHAR\r\n        ) RETURNS agent_sandbox_sessions\r\n        LANGUAGE plpgsql\r\n        SECURITY DEFINER\r\n        SET search_path = pg_catalog, %I\r\n        AS $body$\r\n        DECLARE\r\n            session_row agent_sandbox_sessions%%ROWTYPE;\r\n            op_row agent_sandbox_lifecycle_operations%%ROWTYPE;\r\n        BEGIN\r\n            IF p_provider_session_id IS NULL OR char_length(p_provider_session_id) < 1 THEN\r\n                RAISE EXCEPTION 'Provider destruction requires the exact resource identity';\r\n            END IF;\r\n\r\n            SELECT * INTO session_row\r\n            FROM agent_sandbox_sessions\r\n            WHERE id = p_session_id\r\n            FOR UPDATE;\r\n\r\n            IF NOT FOUND THEN\r\n                RAISE EXCEPTION 'Sandbox session not found';\r\n            END IF;\r\n\r\n            -- Idempotency check: already destroyed\r\n            IF session_row.lifecycle_state = 'destroyed' THEN\r\n                IF session_row.provider_session_id <> p_provider_session_id THEN\r\n                    RAISE EXCEPTION 'Repeated destruction callback conflicts with the tombstoned provider identity';\r\n                END IF;\r\n                RETURN session_row;\r\n            END IF;\r\n\r\n            -- Provider identity mismatch check\r\n            IF session_row.provider_session_id IS NOT NULL AND session_row.provider_session_id <> p_provider_session_id THEN\r\n                RAISE EXCEPTION 'Provider destruction identity conflicts with the durable sandbox session';\r\n            END IF;\r\n\r\n            -- Cleanup lease check\r\n            IF p_lease_token IS NOT NULL AND (session_row.cleanup_lease_token IS NULL OR session_row.cleanup_lease_token <> p_lease_token) THEN\r\n                RAISE EXCEPTION 'Cleanup lease was fenced before destruction could be recorded';\r\n            END IF;\r\n\r\n            IF session_row.cleanup_state = 'in_progress' AND session_row.cleanup_lease_expires_at IS NOT NULL AND\r\n               session_row.cleanup_lease_expires_at <= clock_timestamp() THEN\r\n                RAISE EXCEPTION 'Cleanup lease expired before destruction could be committed';\r\n            END IF;\r\n\r\n            -- Verify settled allocation operation exists with matching provider resource ID\r\n            SELECT * INTO op_row\r\n            FROM agent_sandbox_lifecycle_operations\r\n            WHERE id = session_row.allocation_intent_id\r\n              AND session_id = p_session_id\r\n              AND operation_kind = 'allocation'\r\n            FOR UPDATE;\r\n\r\n            IF NOT FOUND OR op_row.state <> 'settled' OR op_row.outcome <> 'resource' OR\r\n               op_row.provider_resource_id <> p_provider_session_id THEN\r\n                RAISE EXCEPTION 'Provider destruction cannot settle an unverified allocation identity';\r\n            END IF;\r\n\r\n            -- If not yet destroying, put into destroying first under lifecycle owner\r\n            IF session_row.lifecycle_state <> 'destroying' THEN\r\n                UPDATE agent_sandbox_sessions SET\r\n                    lifecycle_state = 'destroying',\r\n                    cleanup_state = 'in_progress',\r\n                    cleanup_lease_token = COALESCE(p_lease_token, gen_random_uuid()::VARCHAR),\r\n                    cleanup_lease_expires_at = clock_timestamp() + INTERVAL '30 seconds',\r\n                    cleanup_worker_id = COALESCE(cleanup_worker_id, 'direct_destroy'),\r\n                    updated_at = clock_timestamp()\r\n                WHERE id = p_session_id;\r\n            END IF;\r\n\r\n            UPDATE agent_sandbox_sessions SET\r\n                lifecycle_state = 'destroyed',\r\n                cleanup_state = 'completed',\r\n                cleanup_lease_token = NULL,\r\n                cleanup_lease_expires_at = NULL,\r\n                destroyed_at = COALESCE(destroyed_at, clock_timestamp()),\r\n                provider_session_id = p_provider_session_id,\r\n                updated_at = clock_timestamp()\r\n            WHERE id = p_session_id\r\n            RETURNING * INTO session_row;\r\n\r\n            RETURN session_row;\r\n        END;\r\n        $body$\r\n    $func$, lifecycle_schema, lifecycle_schema);\r\nEND;\r\n$lifecycle_functions$;\r\n\r\n-- Privilege and ownership boundaries\r\nDO $lifecycle_privileges$\r\nDECLARE\r\n    lifecycle_schema TEXT := current_schema();\r\nBEGIN\r\n    EXECUTE format('GRANT USAGE ON SCHEMA %I TO giga_agent_lifecycle_owner', lifecycle_schema);\r\n    EXECUTE format('GRANT USAGE ON SCHEMA %I TO giga_api_runtime', lifecycle_schema);\r\n    EXECUTE format('GRANT USAGE ON SCHEMA %I TO giga_agent_lifecycle_finalizer', lifecycle_schema);\r\n    -- A late provider callback may clear only its matching expired run lease.\r\n    EXECUTE format('GRANT SELECT ON %I.agent_runs TO giga_agent_lifecycle_owner', lifecycle_schema);\r\n    EXECUTE format('GRANT UPDATE (lease_token, lease_expires_at, updated_at) ON %I.agent_runs TO giga_agent_lifecycle_owner', lifecycle_schema);\r\n\r\n    EXECUTE format('ALTER TABLE %I.agent_sandbox_sessions OWNER TO giga_agent_lifecycle_owner', lifecycle_schema);\r\n    EXECUTE format('ALTER TABLE %I.agent_sandbox_lifecycle_operations OWNER TO giga_agent_lifecycle_owner', lifecycle_schema);\r\n    EXECUTE format('ALTER TABLE %I.agent_sandbox_attempt_fences OWNER TO giga_agent_lifecycle_owner', lifecycle_schema);\r\n\r\n    EXECUTE format('ALTER FUNCTION %I.settle_agent_sandbox_allocation(uuid, uuid, uuid, integer, uuid, character varying, character varying, character varying) OWNER TO giga_agent_lifecycle_owner', lifecycle_schema);\r\n    EXECUTE format('ALTER FUNCTION %I.claim_agent_sandbox_cleanup(uuid, character varying, character varying, integer) OWNER TO giga_agent_lifecycle_owner', lifecycle_schema);\r\n    EXECUTE format('ALTER FUNCTION %I.finalize_agent_sandbox_destruction(uuid, character varying, character varying) OWNER TO giga_agent_lifecycle_owner', lifecycle_schema);\r\n\r\n    EXECUTE format('REVOKE ALL ON FUNCTION %I.settle_agent_sandbox_allocation(uuid, uuid, uuid, integer, uuid, character varying, character varying, character varying) FROM PUBLIC, giga_api_runtime, giga_agent_lifecycle_finalizer', lifecycle_schema);\r\n    EXECUTE format('REVOKE ALL ON FUNCTION %I.claim_agent_sandbox_cleanup(uuid, character varying, character varying, integer) FROM PUBLIC, giga_api_runtime, giga_agent_lifecycle_finalizer', lifecycle_schema);\r\n    EXECUTE format('REVOKE ALL ON FUNCTION %I.finalize_agent_sandbox_destruction(uuid, character varying, character varying) FROM PUBLIC, giga_api_runtime, giga_agent_lifecycle_finalizer', lifecycle_schema);\r\n\r\n    EXECUTE format('GRANT EXECUTE ON FUNCTION %I.settle_agent_sandbox_allocation(uuid, uuid, uuid, integer, uuid, character varying, character varying, character varying) TO giga_agent_lifecycle_finalizer', lifecycle_schema);\r\n    EXECUTE format('GRANT EXECUTE ON FUNCTION %I.claim_agent_sandbox_cleanup(uuid, character varying, character varying, integer) TO giga_agent_lifecycle_finalizer', lifecycle_schema);\r\n    EXECUTE format('GRANT EXECUTE ON FUNCTION %I.finalize_agent_sandbox_destruction(uuid, character varying, character varying) TO giga_agent_lifecycle_finalizer', lifecycle_schema);\r\n\r\n    -- The runtime may update retry/request state only. Provider resource identity is set only by\r\n    -- the lifecycle finalizer routines; destroyed_at and operation outcome are not runtime-writable.\r\n    EXECUTE format('REVOKE ALL PRIVILEGES ON %I.agent_sandbox_sessions FROM giga_api_runtime', lifecycle_schema);\r\n    EXECUTE format('GRANT SELECT, INSERT ON %I.agent_sandbox_sessions TO giga_api_runtime', lifecycle_schema);\r\n    EXECUTE format('GRANT UPDATE (\r\n        lifecycle_state, allocation_state, cleanup_state,\r\n        worker_id, lease_token, cleanup_attempts, next_cleanup_retry_at,\r\n        cleanup_lease_token, cleanup_lease_expires_at, cleanup_worker_id,\r\n        allocation_expires_at, updated_at, diagnostics, verified_checks\r\n    ) ON %I.agent_sandbox_sessions TO giga_api_runtime', lifecycle_schema);\r\n    EXECUTE format('REVOKE DELETE, TRUNCATE ON %I.agent_sandbox_sessions FROM giga_api_runtime', lifecycle_schema);\r\n\r\n    EXECUTE format('REVOKE ALL PRIVILEGES ON %I.agent_sandbox_lifecycle_operations FROM giga_api_runtime', lifecycle_schema);\r\n    EXECUTE format('GRANT SELECT, INSERT ON %I.agent_sandbox_lifecycle_operations TO giga_api_runtime', lifecycle_schema);\r\n    EXECUTE format('GRANT UPDATE (state, operation_name, settled_at) ON %I.agent_sandbox_lifecycle_operations TO giga_api_runtime', lifecycle_schema);\r\n    EXECUTE format('REVOKE DELETE, TRUNCATE ON %I.agent_sandbox_lifecycle_operations FROM giga_api_runtime', lifecycle_schema);\r\n\r\n    EXECUTE format('REVOKE ALL PRIVILEGES ON %I.agent_sandbox_attempt_fences FROM giga_api_runtime', lifecycle_schema);\r\n    EXECUTE format('GRANT SELECT, INSERT ON %I.agent_sandbox_attempt_fences TO giga_api_runtime', lifecycle_schema);\r\n    EXECUTE format('GRANT UPDATE (fenced_at, fence_reason) ON %I.agent_sandbox_attempt_fences TO giga_api_runtime', lifecycle_schema);\r\n    EXECUTE format('REVOKE DELETE, TRUNCATE ON %I.agent_sandbox_attempt_fences FROM giga_api_runtime', lifecycle_schema);\r\nEND;\r\n$lifecycle_privileges$;\r\n" },
  {
    version: RUNTIME_ACL_MIGRATION_VERSION,
    name: '017_runtime_privileges',
    sql: `
-- Repair ACLs installed by migration 015 on both fresh and existing databases.
-- Keep the protected quota and lifecycle table grants from 015/016 intact.
DO $runtime_acl$
DECLARE
    target_schema TEXT := current_schema();
    migration_login NAME := current_user;
    table_name TEXT;
BEGIN
    EXECUTE format('REVOKE ALL ON TABLE %I.schema_migrations FROM giga_api_runtime', target_schema);
    EXECUTE format('GRANT SELECT ON TABLE %I.schema_migrations TO giga_api_runtime', target_schema);

    EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I REVOKE ALL ON TABLES FROM giga_api_runtime', migration_login, target_schema);

    FOREACH table_name IN ARRAY ARRAY[
        ${RUNTIME_CRUD_TABLES.map((table) => "'" + table + "'").join(",\n        ")}
    ] LOOP
        EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE %I.%I TO giga_api_runtime', target_schema, table_name);
    END LOOP;

    EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA %I FROM giga_api_runtime', target_schema);
    EXECUTE format('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA %I TO giga_api_runtime', target_schema);
    EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I REVOKE ALL ON SEQUENCES FROM giga_api_runtime', migration_login, target_schema);
    EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I GRANT USAGE, SELECT ON SEQUENCES TO giga_api_runtime', migration_login, target_schema);
END;
$runtime_acl$;
`,
  },
  {
    version: CHAT_SCHEMA_MIGRATION_VERSION,
    name: '018_chat_generation_context',
    sql: `
ALTER TABLE chat_generations ADD COLUMN instruction_manifest JSONB;
ALTER TABLE chat_generations ADD COLUMN usage_input_tokens BIGINT CHECK (usage_input_tokens >= 0);
ALTER TABLE chat_generations ADD COLUMN usage_output_tokens BIGINT CHECK (usage_output_tokens >= 0);
CREATE INDEX idx_chat_active_generation_owner ON chat_generations (owner_id, created_at)
    WHERE status IN ('pending', 'streaming');

CREATE OR REPLACE FUNCTION prevent_chat_instruction_manifest_rewrite() RETURNS TRIGGER AS $$
BEGIN
    IF NEW.instruction_manifest IS DISTINCT FROM OLD.instruction_manifest
       AND (OLD.instruction_manifest IS NOT NULL OR OLD.status <> 'streaming' OR NEW.status <> 'streaming') THEN
        RAISE EXCEPTION 'Chat instruction manifest is write-once during streaming';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_chat_instruction_manifest_rewrite BEFORE UPDATE ON chat_generations
    FOR EACH ROW EXECUTE FUNCTION prevent_chat_instruction_manifest_rewrite();
`,
  },
  {
    version: CHAT_USAGE_COUNTERS_MIGRATION_VERSION,
    name: '019_chat_usage_counters_compat',
    sql: `-- Migration 019 repairs installations where migration 018 was recorded before token counters were added.
ALTER TABLE chat_generations ADD COLUMN IF NOT EXISTS usage_input_tokens BIGINT CHECK (usage_input_tokens >= 0);
ALTER TABLE chat_generations ADD COLUMN IF NOT EXISTS usage_output_tokens BIGINT CHECK (usage_output_tokens >= 0);`,
  },
  {
    version: CHAT_GENERATION_USAGE_MIGRATION_VERSION,
    name: '020_chat_generation_usage',
    sql: `-- Keep charges after conversation deletion. Account deletion detaches the owner.
CREATE TABLE chat_generation_usage (
    generation_id UUID PRIMARY KEY,
    owner_id UUID REFERENCES users(id) ON DELETE SET NULL,
    usage_day DATE NOT NULL,
    credential_mode VARCHAR(10) NOT NULL CHECK (credential_mode IN ('platform', 'byok')),
    provider_attempts INTEGER NOT NULL DEFAULT 0 CHECK (provider_attempts >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'streaming', 'completed', 'failed', 'interrupted', 'stopped')),
    input_tokens BIGINT CHECK (input_tokens >= 0),
    output_tokens BIGINT CHECK (output_tokens >= 0)
);
CREATE INDEX idx_chat_generation_usage_day ON chat_generation_usage (usage_day, credential_mode);
CREATE INDEX idx_chat_generation_usage_owner_day ON chat_generation_usage (owner_id, usage_day, credential_mode);

CREATE OR REPLACE FUNCTION sync_chat_generation_usage() RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        UPDATE chat_generation_usage SET status = CASE
            WHEN OLD.cancel_requested_at IS NOT NULL THEN 'stopped' ELSE 'interrupted' END
            WHERE generation_id = OLD.id AND status IN ('pending', 'streaming');
        RETURN OLD;
    END IF;
    UPDATE chat_generation_usage
        SET status = NEW.status, input_tokens = NEW.usage_input_tokens, output_tokens = NEW.usage_output_tokens
        WHERE generation_id = NEW.id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_sync_chat_generation_usage
    AFTER UPDATE OF status, usage_input_tokens, usage_output_tokens OR DELETE ON chat_generations
    FOR EACH ROW EXECUTE FUNCTION sync_chat_generation_usage();

GRANT SELECT, INSERT, UPDATE ON chat_generation_usage TO giga_api_runtime;`,
  },
  {
    version: CHAT_PLATFORM_QUOTA_POLICY_MIGRATION_VERSION,
    name: '021_chat_platform_quota_policy',
    sql: `-- One policy per database. The runtime may read it but only a migration
-- operator may change it while all Chat writers are paused.
CREATE TABLE chat_platform_quota_policy (
    singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
    per_user_limit INTEGER NOT NULL CHECK (per_user_limit BETWEEN 0 AND 100000),
    platform_limit INTEGER NOT NULL CHECK (platform_limit BETWEEN 0 AND 100000)
);
INSERT INTO chat_platform_quota_policy (per_user_limit, platform_limit) VALUES (20, 200);
GRANT SELECT ON chat_platform_quota_policy TO giga_api_runtime;`,
  },
  {
    version: CHAT_GEMINI_ACCEPTANCE_BUDGET_MIGRATION_VERSION,
    name: '022_chat_gemini_acceptance_budget',
    sql: `-- The row is deliberately not seeded until actual prior provider use is reconciled.
ALTER TABLE chat_generations ADD COLUMN provider_budget_gate_version SMALLINT NOT NULL DEFAULT 0
    CHECK (provider_budget_gate_version IN (0, 1));

CREATE TABLE chat_gemini_acceptance_budget (
    singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
    budget_id UUID NOT NULL UNIQUE,
    state VARCHAR(20) NOT NULL CHECK (state IN ('active', 'paused', 'exhausted')),
    provider_call_limit INTEGER NOT NULL CHECK (provider_call_limit = 20),
    output_token_limit INTEGER NOT NULL CHECK (output_token_limit = 20480),
    max_output_tokens_per_attempt INTEGER NOT NULL CHECK (max_output_tokens_per_attempt = 1024),
    reconciled_provider_calls BIGINT NOT NULL CHECK (reconciled_provider_calls >= 0),
    reconciled_output_tokens BIGINT NOT NULL CHECK (reconciled_output_tokens >= 0),
    consumed_provider_calls BIGINT NOT NULL DEFAULT 0 CHECK (consumed_provider_calls >= 0),
    reserved_output_tokens BIGINT NOT NULL DEFAULT 0 CHECK (reserved_output_tokens >= 0),
    reconciliation_ref TEXT NOT NULL CHECK (length(trim(reconciliation_ref)) > 0),
    reconciled_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE chat_gemini_acceptance_attempts (
    attempt_id UUID PRIMARY KEY,
    generation_id UUID NOT NULL,
    max_output_tokens INTEGER NOT NULL CHECK (max_output_tokens BETWEEN 1 AND 1024),
    reserved_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX idx_chat_gemini_acceptance_attempts_generation
    ON chat_gemini_acceptance_attempts (generation_id, reserved_at);
GRANT SELECT ON chat_gemini_acceptance_budget TO giga_api_runtime;
GRANT UPDATE (consumed_provider_calls, reserved_output_tokens) ON chat_gemini_acceptance_budget TO giga_api_runtime;
GRANT SELECT, INSERT ON chat_gemini_acceptance_attempts TO giga_api_runtime;

CREATE FUNCTION enforce_chat_provider_budget_gate() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
    IF NEW.provider_budget_gate_version <> 1 THEN
        RAISE EXCEPTION 'Chat provider budget gate is required' USING ERRCODE = '55000';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER trg_chat_provider_budget_gate_update
    BEFORE UPDATE OF status ON chat_generations FOR EACH ROW
    WHEN (NEW.status = 'streaming') EXECUTE FUNCTION enforce_chat_provider_budget_gate();`,
  },
  { version: 23, name: '023_agent_step_provenance', sql: "-- Additive provenance; legacy rows deliberately remain unknown, never backfilled as verified.\nALTER TABLE agent_run_steps ADD COLUMN attempt_number INTEGER CHECK (attempt_number > 0);\nALTER TABLE agent_run_steps ADD COLUMN workspace_revision INTEGER CHECK (workspace_revision > 0);\nALTER TABLE agent_runs ADD COLUMN verification_attempt INTEGER;\nALTER TABLE agent_runs ADD COLUMN verification_workspace_revision INTEGER;\nALTER TABLE agent_runs ADD COLUMN verification_step_number INTEGER;\n\nCREATE OR REPLACE FUNCTION stamp_agent_step_provenance() RETURNS TRIGGER AS $$\nDECLARE\n    current_run agent_runs%ROWTYPE;\n    current_revision INTEGER;\nBEGIN\n    SELECT * INTO current_run FROM agent_runs\n        WHERE owner_id = NEW.owner_id AND id = NEW.run_id FOR UPDATE;\n    SELECT revision INTO current_revision FROM agent_workspaces\n        WHERE owner_id = NEW.owner_id AND id = current_run.workspace_id FOR SHARE;\n    IF current_run.status <> 'running' OR current_run.attempt_count < 1 OR current_revision IS NULL THEN\n        RAISE EXCEPTION 'Step provenance requires an owned active attempt';\n    END IF;\n    NEW.attempt_number := current_run.attempt_count;\n    NEW.workspace_revision := current_revision;\n    RETURN NEW;\nEND;\n$$ LANGUAGE plpgsql;\nCREATE TRIGGER trg_agent_step_provenance_insert BEFORE INSERT ON agent_run_steps\n    FOR EACH ROW EXECUTE FUNCTION stamp_agent_step_provenance();\n\nCREATE OR REPLACE FUNCTION guard_agent_step_provenance() RETURNS TRIGGER AS $$\nBEGIN\n    IF ROW(NEW.attempt_number, NEW.workspace_revision)\n        IS DISTINCT FROM ROW(OLD.attempt_number, OLD.workspace_revision) THEN\n        RAISE EXCEPTION 'Step provenance is immutable';\n    END IF;\n    RETURN NEW;\nEND;\n$$ LANGUAGE plpgsql;\nCREATE TRIGGER trg_agent_step_provenance_update BEFORE UPDATE ON agent_run_steps\n    FOR EACH ROW EXECUTE FUNCTION guard_agent_step_provenance();\n" },
  { version: 24, name: '024_agent_run_cancellation', sql: "-- Durable request identity; cancellation is not proof of provider destruction.\nCREATE TABLE agent_run_cancellations (\n    owner_id UUID NOT NULL,\n    run_id UUID NOT NULL,\n    key_hash VARCHAR(64) NOT NULL CHECK (length(key_hash) = 64),\n    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),\n    PRIMARY KEY (owner_id, key_hash),\n    FOREIGN KEY (owner_id, run_id) REFERENCES agent_runs(owner_id, id) ON DELETE CASCADE\n);\nDO $$\nBEGIN\n    EXECUTE format('GRANT USAGE ON SCHEMA %I TO giga_api_runtime', current_schema());\n    EXECUTE format('GRANT SELECT, INSERT ON TABLE %I.agent_run_cancellations TO giga_api_runtime', current_schema());\nEND;\n$$;\n" },
  { version: 26, name: '026_agent_bounded_approvals', sql: "-- Exact one-time approval records. They authorize no execution by themselves.\nCREATE TABLE agent_approvals (\n    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),\n    owner_id UUID NOT NULL,\n    run_id UUID NOT NULL,\n    effect_type VARCHAR(64) NOT NULL CHECK (effect_type = 'publish.preview'),\n    target_ref VARCHAR(175) NOT NULL CHECK (target_ref ~ '^repository:[A-Za-z0-9][A-Za-z0-9-]{0,62}/[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$'),\n    parameters JSONB NOT NULL CHECK (\n        (jsonb_typeof(parameters->'branch') = 'string' AND\n         parameters->>'branch' ~ '^[A-Za-z0-9][A-Za-z0-9_/-]{0,95}$' AND\n         parameters->>'branch' NOT LIKE '%//%' AND parameters->>'branch' NOT LIKE '%/' AND\n         parameters = jsonb_build_object('branch', parameters->'branch', 'visibility', 'private')) IS TRUE\n    ),\n    authorization_scope TEXT[] NOT NULL CHECK (authorization_scope = ARRAY['repository:write:preview']),\n    canonical_effect_hash VARCHAR(64) NOT NULL CHECK (canonical_effect_hash ~ '^[a-f0-9]{64}$'),\n    policy_revision VARCHAR(64) NOT NULL CHECK (policy_revision ~ '^[a-z][a-z0-9-]{0,63}$'),\n    status VARCHAR(16) NOT NULL DEFAULT 'pending'\n        CHECK (status IN ('pending', 'approved', 'rejected', 'revoked', 'expired')),\n    expires_at TIMESTAMPTZ NOT NULL,\n    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),\n    decided_at TIMESTAMPTZ,\n    revoked_at TIMESTAMPTZ,\n    UNIQUE (owner_id, id),\n    UNIQUE (owner_id, run_id),\n    FOREIGN KEY (owner_id, run_id) REFERENCES agent_runs(owner_id, id) ON DELETE CASCADE,\n    CHECK (status NOT IN ('approved', 'rejected') OR decided_at IS NOT NULL),\n    CHECK ((status = 'revoked') = (revoked_at IS NOT NULL)),\n    CHECK (status NOT IN ('pending', 'expired') OR decided_at IS NULL),\n    CHECK (expires_at > created_at AND expires_at <= created_at + INTERVAL '15 minutes')\n);\nCREATE INDEX idx_agent_approvals_owner_expiry ON agent_approvals(owner_id, expires_at, id);\nCREATE INDEX idx_agent_approvals_run_status ON agent_approvals(owner_id, run_id, status);\n\nCREATE TABLE agent_approval_decisions (\n    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),\n    owner_id UUID NOT NULL,\n    approval_id UUID NOT NULL,\n    decision VARCHAR(8) NOT NULL CHECK (decision IN ('approve', 'reject')),\n    effect_hash VARCHAR(64) NOT NULL CHECK (effect_hash ~ '^[a-f0-9]{64}$'),\n    idempotency_key_hash VARCHAR(64) NOT NULL CHECK (idempotency_key_hash ~ '^[a-f0-9]{64}$'),\n    decided_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),\n    UNIQUE (owner_id, approval_id),\n    UNIQUE (owner_id, idempotency_key_hash),\n    FOREIGN KEY (owner_id, approval_id) REFERENCES agent_approvals(owner_id, id) ON DELETE CASCADE\n);\n\nCREATE OR REPLACE FUNCTION guard_agent_approval_update() RETURNS TRIGGER AS $$\nBEGIN\n    IF TG_OP = 'INSERT' THEN\n        IF NEW.status <> 'pending' OR NEW.decided_at IS NOT NULL OR NEW.revoked_at IS NOT NULL THEN\n            RAISE EXCEPTION 'Agent approval must start pending';\n        END IF;\n        IF NEW.expires_at <= clock_timestamp() THEN\n            RAISE EXCEPTION 'Agent approval must start unexpired' USING ERRCODE = 'GA001';\n        END IF;\n        RETURN NEW;\n    END IF;\n    IF ROW(NEW.id, NEW.owner_id, NEW.run_id, NEW.effect_type, NEW.target_ref, NEW.parameters,\n        NEW.authorization_scope, NEW.canonical_effect_hash, NEW.policy_revision, NEW.expires_at, NEW.created_at)\n       IS DISTINCT FROM ROW(OLD.id, OLD.owner_id, OLD.run_id, OLD.effect_type, OLD.target_ref, OLD.parameters,\n        OLD.authorization_scope, OLD.canonical_effect_hash, OLD.policy_revision, OLD.expires_at, OLD.created_at) THEN\n        RAISE EXCEPTION 'Agent approval effect is immutable';\n    END IF;\n    IF OLD.status <> NEW.status AND NOT (\n        (OLD.status = 'pending' AND NEW.status IN ('approved', 'rejected', 'revoked', 'expired')) OR\n        (OLD.status = 'approved' AND NEW.status = 'revoked')\n    ) THEN\n        RAISE EXCEPTION 'Invalid Agent approval transition';\n    END IF;\n    IF NEW.status = 'expired' AND (OLD.status <> 'pending' OR NEW.expires_at > clock_timestamp()) THEN\n        RAISE EXCEPTION 'Only an expired pending approval can expire';\n    END IF;\n    IF NEW.status IN ('approved', 'rejected') AND NEW.decided_at IS NULL THEN\n        RAISE EXCEPTION 'Decided approval requires a decision timestamp';\n    END IF;\n    IF OLD.status = 'pending' AND NEW.status IN ('approved', 'rejected') AND NOT EXISTS (\n        SELECT 1 FROM agent_approval_decisions d\n         WHERE d.owner_id = NEW.owner_id AND d.approval_id = NEW.id\n           AND d.effect_hash = NEW.canonical_effect_hash\n           AND d.decision = CASE WHEN NEW.status = 'approved' THEN 'approve' ELSE 'reject' END\n    ) THEN\n        RAISE EXCEPTION 'Approval state requires its immutable matching decision record';\n    END IF;\n    IF NEW.status = 'revoked' AND NEW.revoked_at IS NULL THEN\n        RAISE EXCEPTION 'Revoked approval requires a revocation timestamp';\n    END IF;\n    IF (OLD.decided_at IS NOT NULL AND NEW.decided_at IS DISTINCT FROM OLD.decided_at) OR\n       (OLD.revoked_at IS NOT NULL AND NEW.revoked_at IS DISTINCT FROM OLD.revoked_at) THEN\n        RAISE EXCEPTION 'Approval audit timestamps are immutable';\n    END IF;\n    RETURN NEW;\nEND;\n$$ LANGUAGE plpgsql;\nCREATE TRIGGER trg_agent_approval_update BEFORE INSERT OR UPDATE ON agent_approvals\n    FOR EACH ROW EXECUTE FUNCTION guard_agent_approval_update();\n\nCREATE OR REPLACE FUNCTION guard_agent_approval_decision_insert() RETURNS TRIGGER AS $$\nDECLARE approval agent_approvals%ROWTYPE;\nBEGIN\n    SELECT * INTO approval FROM agent_approvals\n      WHERE owner_id = NEW.owner_id AND id = NEW.approval_id FOR UPDATE;\n    IF approval.id IS NULL OR approval.status <> 'pending' OR\n       approval.canonical_effect_hash <> NEW.effect_hash OR approval.expires_at <= clock_timestamp() THEN\n        RAISE EXCEPTION 'Approval decision does not match a live pending effect' USING ERRCODE = 'GA001';\n    END IF;\n    RETURN NEW;\nEND;\n$$ LANGUAGE plpgsql;\nCREATE TRIGGER trg_agent_approval_decision_insert BEFORE INSERT ON agent_approval_decisions\n    FOR EACH ROW EXECUTE FUNCTION guard_agent_approval_decision_insert();\n\nCREATE OR REPLACE FUNCTION guard_agent_approval_decision_immutable() RETURNS TRIGGER AS $$\nBEGIN\n    IF TG_OP = 'DELETE' AND pg_trigger_depth() > 1 THEN\n        RETURN OLD;\n    END IF;\n    RAISE EXCEPTION 'Agent approval decisions are immutable';\nEND;\n$$ LANGUAGE plpgsql;\nCREATE TRIGGER trg_agent_approval_decision_update BEFORE UPDATE ON agent_approval_decisions\n    FOR EACH ROW EXECUTE FUNCTION guard_agent_approval_decision_immutable();\nCREATE TRIGGER trg_agent_approval_decision_delete BEFORE DELETE ON agent_approval_decisions\n    FOR EACH ROW EXECUTE FUNCTION guard_agent_approval_decision_immutable();\n\nCREATE FUNCTION revoke_agent_approvals_on_cancel() RETURNS TRIGGER AS $$\nBEGIN\n    UPDATE agent_approvals SET status = 'revoked', revoked_at = clock_timestamp()\n     WHERE owner_id = NEW.owner_id AND run_id = NEW.id AND status IN ('pending', 'approved');\n    RETURN NEW;\nEND;\n$$ LANGUAGE plpgsql;\nCREATE TRIGGER trg_revoke_agent_approvals_on_cancel AFTER UPDATE OF status ON agent_runs\n    FOR EACH ROW WHEN (NEW.status = 'cancelled' AND OLD.status <> 'cancelled')\n    EXECUTE FUNCTION revoke_agent_approvals_on_cancel();\n\n-- The API role can create requests and decide/revoke only state fields; it cannot rewrite the bound effect.\nDO $$\nBEGIN\n    EXECUTE format('GRANT USAGE ON SCHEMA %I TO giga_api_runtime', current_schema());\n    EXECUTE format('GRANT SELECT, INSERT ON TABLE %I.agent_approvals TO giga_api_runtime', current_schema());\n    EXECUTE format('GRANT UPDATE (status, decided_at, revoked_at) ON TABLE %I.agent_approvals TO giga_api_runtime', current_schema());\n    EXECUTE format('GRANT SELECT, INSERT ON TABLE %I.agent_approval_decisions TO giga_api_runtime', current_schema());\nEND;\n$$;\n" },
];

/**
 * Creates schema_migrations tracking table if it does not exist.
 * Tolerates concurrent race condition on PostgreSQL composite type creation.
 */
export async function ensureMigrationTable(client: pg.PoolClient | pg.Pool): Promise<void> {
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
          version INTEGER PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    if (!message.includes('already exists') && !message.includes('pg_type_typname_nsp_index')) {
      throw err;
    }
  }
}

/**
 * Retrieves list of already-applied migration versions.
 */
export async function getAppliedMigrationVersions(client: pg.PoolClient | pg.Pool): Promise<Set<number>> {
  await ensureMigrationTable(client);
  const result = await client.query<{ version: number }>('SELECT version FROM schema_migrations ORDER BY version ASC;');
  return new Set(result.rows.map((r) => r.version));
}

/**
 * Executes pending forward migrations in transaction order.
 * Uses an advisory lock in real PostgreSQL to serialize concurrent migration runs.
 * Accepts an optional migrations array, defaulting to canonical MIGRATIONS.
 */
export async function runMigrations(
  pool: pg.Pool,
  migrations: readonly Migration[] = MIGRATIONS
): Promise<string[]> {
  const client = await pool.connect();
  const appliedNow: string[] = [];

  let lockAcquired = false;
  try {
    try {
      await client.query('SELECT pg_advisory_lock(7162534);');
      lockAcquired = true;
    } catch {
      // In-memory or databases without advisory locks proceed normally
    }

    await ensureMigrationTable(client);
    const appliedVersions = await getAppliedMigrationVersions(client);

    const sortedMigrations = [...migrations].sort((a, b) => a.version - b.version);
    for (const migration of sortedMigrations) {
      if (appliedVersions.has(migration.version)) {
        continue;
      }

      await client.query('BEGIN');
      try {
        await client.query(migration.sql);
        await client.query(
          'INSERT INTO schema_migrations (version, name, applied_at) VALUES ($1, $2, NOW());',
          [migration.version, migration.name]
        );
        await client.query('COMMIT');
        appliedNow.push(migration.name);
        logSystemEvent('migration_applied', 'info', migration.version);
      } catch (migrationError) {
        await client.query('ROLLBACK');
        throw new Error(
          `Failed to apply migration ${migration.name}: ${migrationError instanceof Error ? migrationError.message : String(migrationError)}`
        );
      }
    }
  } finally {
    if (lockAcquired) {
      try {
        await client.query('SELECT pg_advisory_unlock(7162534);');
      } catch {
        // Ignore unlock error on connection teardown
      }
    }
    client.release();
  }

  return appliedNow;
}
