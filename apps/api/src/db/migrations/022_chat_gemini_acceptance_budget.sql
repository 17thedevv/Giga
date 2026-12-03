-- The row is deliberately not seeded until actual prior provider use is reconciled.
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
    WHEN (NEW.status = 'streaming') EXECUTE FUNCTION enforce_chat_provider_budget_gate();
