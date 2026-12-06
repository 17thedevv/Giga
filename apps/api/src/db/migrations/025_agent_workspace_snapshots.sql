-- Bounded immutable snapshots. Metadata and bytes are separate; no external bucket is provisioned.
ALTER TABLE agent_runs ADD CONSTRAINT uq_agent_run_snapshot_scope UNIQUE (owner_id, workspace_id, id);

CREATE TABLE agent_workspace_snapshots (
    id UUID PRIMARY KEY,
    owner_id UUID NOT NULL,
    workspace_id UUID NOT NULL,
    revision INTEGER NOT NULL CHECK (revision > 0 AND revision = based_on_revision + 1),
    parent_snapshot_id UUID,
    source_run_id UUID NOT NULL,
    source_attempt INTEGER NOT NULL CHECK (source_attempt > 0),
    based_on_revision INTEGER NOT NULL CHECK (based_on_revision > 0),
    manifest_sha256 CHAR(64) NOT NULL CHECK (manifest_sha256 ~ '^[0-9a-f]{64}$'),
    total_bytes BIGINT NOT NULL CHECK (total_bytes BETWEEN 0 AND 33554432),
    file_count INTEGER NOT NULL CHECK (file_count BETWEEN 0 AND 500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (owner_id, workspace_id, id),
    UNIQUE (owner_id, workspace_id, revision),
    FOREIGN KEY (owner_id, workspace_id) REFERENCES agent_workspaces(owner_id, id) ON DELETE CASCADE,
    FOREIGN KEY (owner_id, workspace_id, parent_snapshot_id)
        REFERENCES agent_workspace_snapshots(owner_id, workspace_id, id),
    FOREIGN KEY (owner_id, workspace_id, source_run_id)
        REFERENCES agent_runs(owner_id, workspace_id, id)
);

CREATE TABLE agent_snapshot_blobs (
    id UUID PRIMARY KEY,
    owner_id UUID NOT NULL,
    workspace_id UUID NOT NULL,
    snapshot_id UUID NOT NULL,
    sha256 CHAR(64) NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
    content BYTEA NOT NULL CHECK (octet_length(content) <= 2097152),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (owner_id, workspace_id, snapshot_id, id),
    FOREIGN KEY (owner_id, workspace_id, snapshot_id)
        REFERENCES agent_workspace_snapshots(owner_id, workspace_id, id) ON DELETE CASCADE
);

CREATE TABLE agent_workspace_snapshot_files (
    owner_id UUID NOT NULL,
    workspace_id UUID NOT NULL,
    snapshot_id UUID NOT NULL,
    path TEXT NOT NULL CHECK (octet_length(path) BETWEEN 1 AND 1024),
    size_bytes INTEGER NOT NULL CHECK (size_bytes BETWEEN 0 AND 2097152),
    sha256 CHAR(64) NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
    blob_id UUID NOT NULL,
    PRIMARY KEY (owner_id, workspace_id, snapshot_id, path),
    FOREIGN KEY (owner_id, workspace_id, snapshot_id)
        REFERENCES agent_workspace_snapshots(owner_id, workspace_id, id) ON DELETE CASCADE,
    FOREIGN KEY (owner_id, workspace_id, snapshot_id, blob_id)
        REFERENCES agent_snapshot_blobs(owner_id, workspace_id, snapshot_id, id),
    CHECK (path !~ '(^/|\\|(^|/)\.\.?(/|$)|^[A-Za-z]:)')
);
CREATE INDEX idx_agent_snapshot_files_page
    ON agent_workspace_snapshot_files(owner_id, workspace_id, snapshot_id, path);

ALTER TABLE agent_workspaces ADD COLUMN active_snapshot_id UUID;
CREATE OR REPLACE FUNCTION guard_agent_workspace_snapshot_pointer() RETURNS TRIGGER AS $$
BEGIN
    IF NEW.active_snapshot_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM agent_workspace_snapshots s
        WHERE s.owner_id = NEW.owner_id AND s.workspace_id = NEW.id
          AND s.id = NEW.active_snapshot_id AND s.revision = NEW.revision
    ) THEN
        RAISE EXCEPTION 'Workspace snapshot pointer must reference its own revision';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_agent_workspace_snapshot_pointer
    BEFORE INSERT OR UPDATE OF active_snapshot_id, revision ON agent_workspaces
    FOR EACH ROW EXECUTE FUNCTION guard_agent_workspace_snapshot_pointer();

CREATE OR REPLACE FUNCTION guard_agent_snapshot_immutable() RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'DELETE' AND pg_trigger_depth() > 1 THEN RETURN OLD; END IF;
    RAISE EXCEPTION 'Published workspace snapshots are immutable';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_agent_workspace_snapshot_immutable
    BEFORE UPDATE OR DELETE ON agent_workspace_snapshots
    FOR EACH ROW EXECUTE FUNCTION guard_agent_snapshot_immutable();
CREATE TRIGGER trg_agent_snapshot_blob_immutable
    BEFORE UPDATE OR DELETE ON agent_snapshot_blobs
    FOR EACH ROW EXECUTE FUNCTION guard_agent_snapshot_immutable();
CREATE TRIGGER trg_agent_workspace_snapshot_file_immutable
    BEFORE UPDATE OR DELETE ON agent_workspace_snapshot_files
    FOR EACH ROW EXECUTE FUNCTION guard_agent_snapshot_immutable();

DO $$
BEGIN
    EXECUTE format('GRANT SELECT, INSERT ON TABLE %I.agent_workspace_snapshots TO giga_api_runtime', current_schema());
    EXECUTE format('GRANT SELECT, INSERT ON TABLE %I.agent_snapshot_blobs TO giga_api_runtime', current_schema());
    EXECUTE format('GRANT SELECT, INSERT ON TABLE %I.agent_workspace_snapshot_files TO giga_api_runtime', current_schema());
    EXECUTE format('REVOKE UPDATE, DELETE, TRUNCATE ON TABLE %I.agent_workspace_snapshots FROM giga_api_runtime', current_schema());
    EXECUTE format('REVOKE UPDATE, DELETE, TRUNCATE ON TABLE %I.agent_snapshot_blobs FROM giga_api_runtime', current_schema());
    EXECUTE format('REVOKE UPDATE, DELETE, TRUNCATE ON TABLE %I.agent_workspace_snapshot_files FROM giga_api_runtime', current_schema());
END;
$$;
