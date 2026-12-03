-- Keep charges after conversation deletion. Account deletion detaches the owner.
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

GRANT SELECT, INSERT, UPDATE ON chat_generation_usage TO giga_api_runtime;
