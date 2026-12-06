-- Manual Memory item CRUD; suppression stores keyed fingerprints only.
CREATE TABLE memory_items (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL CHECK (length(content) > 0 AND octet_length(content) <= 4000),
    content_fingerprint CHAR(64) NOT NULL CHECK (content_fingerprint ~ '^[0-9a-f]{64}$'),
    category VARCHAR(24) NOT NULL CHECK (category IN ('preference', 'fact', 'project_decision', 'goal')),
    origin VARCHAR(16) NOT NULL DEFAULT 'manual' CHECK (origin IN ('manual', 'suggested', 'automatic')),
    scope VARCHAR(16) NOT NULL DEFAULT 'global' CHECK (scope = 'global'),
    status VARCHAR(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'superseded')),
    index_status VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK (index_status IN ('pending', 'ready', 'failed')),
    revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (id, user_id)
);
CREATE INDEX memory_items_owner_active_page ON memory_items(user_id, updated_at DESC, id DESC) WHERE status = 'active';

CREATE FUNCTION guard_memory_item_update() RETURNS TRIGGER AS $$
BEGIN
    IF NEW.id IS DISTINCT FROM OLD.id OR NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.origin IS DISTINCT FROM OLD.origin OR NEW.scope IS DISTINCT FROM OLD.scope
       OR NEW.status IS DISTINCT FROM OLD.status OR NEW.index_status IS DISTINCT FROM OLD.index_status
       OR NEW.created_at IS DISTINCT FROM OLD.created_at OR NEW.revision <> OLD.revision + 1
       OR NEW.updated_at < OLD.updated_at THEN
        RAISE EXCEPTION 'Invalid Memory item update';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_memory_item_update BEFORE UPDATE ON memory_items
    FOR EACH ROW EXECUTE FUNCTION guard_memory_item_update();

CREATE TABLE memory_suppressions (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    fingerprint CHAR(64) NOT NULL CHECK (fingerprint ~ '^[0-9a-f]{64}$'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, fingerprint)
);

-- Retain a content-free tombstone so retrying a completed create cannot resurrect a deleted item.
CREATE TABLE memory_create_idempotency (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    key_hash CHAR(64) NOT NULL CHECK (key_hash ~ '^[0-9a-f]{64}$'),
    request_hash CHAR(64) NOT NULL CHECK (request_hash ~ '^[0-9a-f]{64}$'),
    memory_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, key_hash)
);

DO $$
BEGIN
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO giga_api_runtime', current_schema());
    EXECUTE format('GRANT SELECT, INSERT, DELETE ON TABLE %I.memory_items TO giga_api_runtime', current_schema());
    EXECUTE format('GRANT UPDATE (content, content_fingerprint, category, revision, updated_at) ON TABLE %I.memory_items TO giga_api_runtime', current_schema());
    EXECUTE format('GRANT SELECT, INSERT ON TABLE %I.memory_suppressions TO giga_api_runtime', current_schema());
    EXECUTE format('GRANT SELECT, INSERT ON TABLE %I.memory_create_idempotency TO giga_api_runtime', current_schema());
END;
$$;
