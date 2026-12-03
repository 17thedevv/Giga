-- One policy per database. The runtime may read it but only a migration
-- operator may change it while all Chat writers are paused.
CREATE TABLE chat_platform_quota_policy (
    singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
    per_user_limit INTEGER NOT NULL CHECK (per_user_limit BETWEEN 0 AND 100000),
    platform_limit INTEGER NOT NULL CHECK (platform_limit BETWEEN 0 AND 100000)
);
INSERT INTO chat_platform_quota_policy (per_user_limit, platform_limit) VALUES (20, 200);
GRANT SELECT ON chat_platform_quota_policy TO giga_api_runtime;
