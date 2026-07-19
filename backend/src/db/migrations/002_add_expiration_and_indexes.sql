-- Adds support for custom expiration on short URLs.
-- NULL means "never expires" — the default for existing rows.
ALTER TABLE urls ADD COLUMN IF NOT EXISTS expires_at TIMESTAMP NULL;

-- Speeds up the duplicate-URL lookup we do on every creation request
-- (SELECT ... WHERE original_url = $1 AND not expired).
CREATE INDEX IF NOT EXISTS idx_original_url ON urls(original_url);