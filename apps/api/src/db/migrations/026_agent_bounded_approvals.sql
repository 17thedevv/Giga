-- Exact one-time approval records. They authorize no execution by themselves.
CREATE TABLE agent_approvals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL,
    run_id UUID NOT NULL,
    effect_type VARCHAR(64) NOT NULL CHECK (effect_type = 'publish.preview'),
    target_ref VARCHAR(175) NOT NULL CHECK (target_ref ~ '^repository:[A-Za-z0-9][A-Za-z0-9-]{0,62}/[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$'),
    parameters JSONB NOT NULL CHECK (
        (jsonb_typeof(parameters->'branch') = 'string' AND
         parameters->>'branch' ~ '^[A-Za-z0-9][A-Za-z0-9_/-]{0,95}$' AND
         parameters->>'branch' NOT LIKE '%//%' AND parameters->>'branch' NOT LIKE '%/' AND
         parameters = jsonb_build_object('branch', parameters->'branch', 'visibility', 'private')) IS TRUE
    ),
    authorization_scope TEXT[] NOT NULL CHECK (authorization_scope = ARRAY['repository:write:preview']),
    canonical_effect_hash VARCHAR(64) NOT NULL CHECK (canonical_effect_hash ~ '^[a-f0-9]{64}$'),
    policy_revision VARCHAR(64) NOT NULL CHECK (policy_revision ~ '^[a-z][a-z0-9-]{0,63}$'),
    status VARCHAR(16) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected', 'revoked', 'expired')),
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    decided_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    UNIQUE (owner_id, id),
    UNIQUE (owner_id, run_id),
    FOREIGN KEY (owner_id, run_id) REFERENCES agent_runs(owner_id, id) ON DELETE CASCADE,
    CHECK (status NOT IN ('approved', 'rejected') OR decided_at IS NOT NULL),
    CHECK ((status = 'revoked') = (revoked_at IS NOT NULL)),
    CHECK (status NOT IN ('pending', 'expired') OR decided_at IS NULL),
    CHECK (expires_at > created_at AND expires_at <= created_at + INTERVAL '15 minutes')
);
CREATE INDEX idx_agent_approvals_owner_expiry ON agent_approvals(owner_id, expires_at, id);
CREATE INDEX idx_agent_approvals_run_status ON agent_approvals(owner_id, run_id, status);

CREATE TABLE agent_approval_decisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL,
    approval_id UUID NOT NULL,
    decision VARCHAR(8) NOT NULL CHECK (decision IN ('approve', 'reject')),
    effect_hash VARCHAR(64) NOT NULL CHECK (effect_hash ~ '^[a-f0-9]{64}$'),
    idempotency_key_hash VARCHAR(64) NOT NULL CHECK (idempotency_key_hash ~ '^[a-f0-9]{64}$'),
    decided_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (owner_id, approval_id),
    UNIQUE (owner_id, idempotency_key_hash),
    FOREIGN KEY (owner_id, approval_id) REFERENCES agent_approvals(owner_id, id) ON DELETE CASCADE
);

CREATE OR REPLACE FUNCTION guard_agent_approval_update() RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.status <> 'pending' OR NEW.decided_at IS NOT NULL OR NEW.revoked_at IS NOT NULL THEN
            RAISE EXCEPTION 'Agent approval must start pending';
        END IF;
        IF NEW.expires_at <= clock_timestamp() THEN
            RAISE EXCEPTION 'Agent approval must start unexpired' USING ERRCODE = 'GA001';
        END IF;
        RETURN NEW;
    END IF;
    IF ROW(NEW.id, NEW.owner_id, NEW.run_id, NEW.effect_type, NEW.target_ref, NEW.parameters,
        NEW.authorization_scope, NEW.canonical_effect_hash, NEW.policy_revision, NEW.expires_at, NEW.created_at)
       IS DISTINCT FROM ROW(OLD.id, OLD.owner_id, OLD.run_id, OLD.effect_type, OLD.target_ref, OLD.parameters,
        OLD.authorization_scope, OLD.canonical_effect_hash, OLD.policy_revision, OLD.expires_at, OLD.created_at) THEN
        RAISE EXCEPTION 'Agent approval effect is immutable';
    END IF;
    IF OLD.status <> NEW.status AND NOT (
        (OLD.status = 'pending' AND NEW.status IN ('approved', 'rejected', 'revoked', 'expired')) OR
        (OLD.status = 'approved' AND NEW.status = 'revoked')
    ) THEN
        RAISE EXCEPTION 'Invalid Agent approval transition';
    END IF;
    IF NEW.status = 'expired' AND (OLD.status <> 'pending' OR NEW.expires_at > clock_timestamp()) THEN
        RAISE EXCEPTION 'Only an expired pending approval can expire';
    END IF;
    IF NEW.status IN ('approved', 'rejected') AND NEW.decided_at IS NULL THEN
        RAISE EXCEPTION 'Decided approval requires a decision timestamp';
    END IF;
    IF OLD.status = 'pending' AND NEW.status IN ('approved', 'rejected') AND NOT EXISTS (
        SELECT 1 FROM agent_approval_decisions d
         WHERE d.owner_id = NEW.owner_id AND d.approval_id = NEW.id
           AND d.effect_hash = NEW.canonical_effect_hash
           AND d.decision = CASE WHEN NEW.status = 'approved' THEN 'approve' ELSE 'reject' END
    ) THEN
        RAISE EXCEPTION 'Approval state requires its immutable matching decision record';
    END IF;
    IF NEW.status = 'revoked' AND NEW.revoked_at IS NULL THEN
        RAISE EXCEPTION 'Revoked approval requires a revocation timestamp';
    END IF;
    IF (OLD.decided_at IS NOT NULL AND NEW.decided_at IS DISTINCT FROM OLD.decided_at) OR
       (OLD.revoked_at IS NOT NULL AND NEW.revoked_at IS DISTINCT FROM OLD.revoked_at) THEN
        RAISE EXCEPTION 'Approval audit timestamps are immutable';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_agent_approval_update BEFORE INSERT OR UPDATE ON agent_approvals
    FOR EACH ROW EXECUTE FUNCTION guard_agent_approval_update();

CREATE OR REPLACE FUNCTION guard_agent_approval_decision_insert() RETURNS TRIGGER AS $$
DECLARE approval agent_approvals%ROWTYPE;
BEGIN
    SELECT * INTO approval FROM agent_approvals
      WHERE owner_id = NEW.owner_id AND id = NEW.approval_id FOR UPDATE;
    IF approval.id IS NULL OR approval.status <> 'pending' OR
       approval.canonical_effect_hash <> NEW.effect_hash OR approval.expires_at <= clock_timestamp() THEN
        RAISE EXCEPTION 'Approval decision does not match a live pending effect' USING ERRCODE = 'GA001';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_agent_approval_decision_insert BEFORE INSERT ON agent_approval_decisions
    FOR EACH ROW EXECUTE FUNCTION guard_agent_approval_decision_insert();

CREATE OR REPLACE FUNCTION guard_agent_approval_decision_immutable() RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'DELETE' AND pg_trigger_depth() > 1 THEN
        RETURN OLD;
    END IF;
    RAISE EXCEPTION 'Agent approval decisions are immutable';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_agent_approval_decision_update BEFORE UPDATE ON agent_approval_decisions
    FOR EACH ROW EXECUTE FUNCTION guard_agent_approval_decision_immutable();
CREATE TRIGGER trg_agent_approval_decision_delete BEFORE DELETE ON agent_approval_decisions
    FOR EACH ROW EXECUTE FUNCTION guard_agent_approval_decision_immutable();

CREATE FUNCTION revoke_agent_approvals_on_cancel() RETURNS TRIGGER AS $$
BEGIN
    UPDATE agent_approvals SET status = 'revoked', revoked_at = clock_timestamp()
     WHERE owner_id = NEW.owner_id AND run_id = NEW.id AND status IN ('pending', 'approved');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_revoke_agent_approvals_on_cancel AFTER UPDATE OF status ON agent_runs
    FOR EACH ROW WHEN (NEW.status = 'cancelled' AND OLD.status <> 'cancelled')
    EXECUTE FUNCTION revoke_agent_approvals_on_cancel();

-- The API role can create requests and decide/revoke only state fields; it cannot rewrite the bound effect.
DO $$
BEGIN
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO giga_api_runtime', current_schema());
    EXECUTE format('GRANT SELECT, INSERT ON TABLE %I.agent_approvals TO giga_api_runtime', current_schema());
    EXECUTE format('GRANT UPDATE (status, decided_at, revoked_at) ON TABLE %I.agent_approvals TO giga_api_runtime', current_schema());
    EXECUTE format('GRANT SELECT, INSERT ON TABLE %I.agent_approval_decisions TO giga_api_runtime', current_schema());
END;
$$;
