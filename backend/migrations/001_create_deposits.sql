-- backend/migrations/001_create_deposits.sql
-- Run this on your Postgres DB (psql -f 001_create_deposits.sql)

CREATE TABLE IF NOT EXISTS deposits (
  id SERIAL PRIMARY KEY,
  tx_hash TEXT UNIQUE NOT NULL,
  token_address TEXT NOT NULL,
  from_address TEXT NOT NULL,
  to_address TEXT NOT NULL,
  amount TEXT NOT NULL,             -- store raw units as string to avoid precision issues
  block_number INTEGER NOT NULL,
  tx_timestamp TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_deposits_token ON deposits (token_address);
CREATE INDEX IF NOT EXISTS idx_deposits_from ON deposits (from_address);
CREATE INDEX IF NOT EXISTS idx_deposits_block ON deposits (block_number);