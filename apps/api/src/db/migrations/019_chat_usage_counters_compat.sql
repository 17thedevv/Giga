-- Migration 019 repairs installations where migration 018 was recorded before token counters were added.
ALTER TABLE chat_generations ADD COLUMN IF NOT EXISTS usage_input_tokens BIGINT CHECK (usage_input_tokens >= 0);
ALTER TABLE chat_generations ADD COLUMN IF NOT EXISTS usage_output_tokens BIGINT CHECK (usage_output_tokens >= 0);
