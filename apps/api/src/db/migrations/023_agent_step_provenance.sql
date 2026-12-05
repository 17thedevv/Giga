-- Additive provenance; legacy rows deliberately remain unknown, never backfilled as verified.
ALTER TABLE agent_run_steps ADD COLUMN attempt_number INTEGER CHECK (attempt_number > 0);
ALTER TABLE agent_run_steps ADD COLUMN workspace_revision INTEGER CHECK (workspace_revision > 0);
ALTER TABLE agent_runs ADD COLUMN verification_attempt INTEGER;
ALTER TABLE agent_runs ADD COLUMN verification_workspace_revision INTEGER;
ALTER TABLE agent_runs ADD COLUMN verification_step_number INTEGER;

CREATE OR REPLACE FUNCTION stamp_agent_step_provenance() RETURNS TRIGGER AS $$
DECLARE
    current_run agent_runs%ROWTYPE;
    current_revision INTEGER;
BEGIN
    SELECT * INTO current_run FROM agent_runs
        WHERE owner_id = NEW.owner_id AND id = NEW.run_id FOR UPDATE;
    SELECT revision INTO current_revision FROM agent_workspaces
        WHERE owner_id = NEW.owner_id AND id = current_run.workspace_id FOR SHARE;
    IF current_run.status <> 'running' OR current_run.attempt_count < 1 OR current_revision IS NULL THEN
        RAISE EXCEPTION 'Step provenance requires an owned active attempt';
    END IF;
    NEW.attempt_number := current_run.attempt_count;
    NEW.workspace_revision := current_revision;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_agent_step_provenance_insert BEFORE INSERT ON agent_run_steps
    FOR EACH ROW EXECUTE FUNCTION stamp_agent_step_provenance();

CREATE OR REPLACE FUNCTION guard_agent_step_provenance() RETURNS TRIGGER AS $$
BEGIN
    IF ROW(NEW.attempt_number, NEW.workspace_revision)
        IS DISTINCT FROM ROW(OLD.attempt_number, OLD.workspace_revision) THEN
        RAISE EXCEPTION 'Step provenance is immutable';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_agent_step_provenance_update BEFORE UPDATE ON agent_run_steps
    FOR EACH ROW EXECUTE FUNCTION guard_agent_step_provenance();
