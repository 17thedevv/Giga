-- Durable request identity; cancellation is not proof of provider destruction.
CREATE TABLE agent_run_cancellations (
    owner_id UUID NOT NULL,
    run_id UUID NOT NULL,
    key_hash VARCHAR(64) NOT NULL CHECK (length(key_hash) = 64),
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (owner_id, key_hash),
    FOREIGN KEY (owner_id, run_id) REFERENCES agent_runs(owner_id, id) ON DELETE CASCADE
);
DO $$
BEGIN
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO giga_api_runtime', current_schema());
    EXECUTE format('GRANT SELECT, INSERT ON TABLE %I.agent_run_cancellations TO giga_api_runtime', current_schema());
END;
$$;
