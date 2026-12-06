-- Deleting an item always records its keyed fingerprint, including non-HTTP deletes.
CREATE FUNCTION suppress_deleted_memory_item() RETURNS TRIGGER AS $$
BEGIN
    -- Account deletion removes its owner row before cascading Memory items.
    IF EXISTS (SELECT 1 FROM users WHERE id = OLD.user_id) THEN
        INSERT INTO memory_suppressions (user_id, fingerprint)
        VALUES (OLD.user_id, OLD.content_fingerprint)
        ON CONFLICT (user_id, fingerprint) DO NOTHING;
    END IF;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_memory_item_delete_suppression AFTER DELETE ON memory_items
    FOR EACH ROW EXECUTE FUNCTION suppress_deleted_memory_item();
