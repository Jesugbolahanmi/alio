-- Run with the application's database owner role. PostgreSQL keeps newly
-- created schemas and tables private to their owner unless access is granted.
CREATE SCHEMA IF NOT EXISTS alio_private;
CREATE TABLE IF NOT EXISTS alio_private.records (
  record_key text PRIMARY KEY,
  ciphertext text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- Use a session-mode pooler or direct PostgreSQL connection: the application
-- holds a session advisory lock across request work.
-- Journal writes commit before external submissions; no transaction spans a debit.
