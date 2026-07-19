-- Stores a per-URL secret token, generated at creation time, required
-- to delete that URL later. Nullable because there's no login system --
-- possession of the token is the only proof of ownership.
ALTER TABLE urls ADD COLUMN IF NOT EXISTS delete_token VARCHAR(21) NULL;