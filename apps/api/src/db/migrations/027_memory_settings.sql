-- User consent precedes Memory item storage, retrieval or workers.
CREATE TABLE memory_settings (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    capture_mode VARCHAR(8) NOT NULL DEFAULT 'suggest' CHECK (capture_mode IN ('off', 'suggest', 'auto')),
    use_in_chat BOOLEAN NOT NULL DEFAULT TRUE,
    revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (enabled OR capture_mode <> 'auto')
);

CREATE FUNCTION guard_memory_settings_update() RETURNS TRIGGER AS $$
BEGIN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.revision <> OLD.revision + 1
       OR NEW.updated_at < OLD.updated_at THEN
        RAISE EXCEPTION 'Invalid Memory consent revision';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_memory_settings_update BEFORE UPDATE ON memory_settings
    FOR EACH ROW EXECUTE FUNCTION guard_memory_settings_update();

DO $$
BEGIN
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO giga_api_runtime', current_schema());
    EXECUTE format('GRANT SELECT, INSERT ON TABLE %I.memory_settings TO giga_api_runtime', current_schema());
    EXECUTE format('GRANT UPDATE (enabled, capture_mode, use_in_chat, revision, updated_at) ON TABLE %I.memory_settings TO giga_api_runtime', current_schema());
END;
$$;
