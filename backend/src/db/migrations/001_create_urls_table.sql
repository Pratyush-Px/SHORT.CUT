CREATE TABLE IF NOT EXISTS urls (
  id SERIAL PRIMARY KEY,
  short_code VARCHAR(10) UNIQUE NOT NULL,
  original_url TEXT NOT NULL,
  click_count INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);

-- short_code is already UNIQUE (which auto-creates an index),
-- but we add this explicitly for clarity and in case that ever changes.
CREATE INDEX IF NOT EXISTS idx_short_code ON urls(short_code);