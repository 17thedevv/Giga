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
