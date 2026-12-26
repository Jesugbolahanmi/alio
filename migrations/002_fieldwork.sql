-- Separate controlled merchant records; preserves every existing Alio record.
CREATE SCHEMA IF NOT EXISTS fieldwork_private;
CREATE TABLE IF NOT EXISTS fieldwork_private.records (
  record_key text PRIMARY KEY,
  ciphertext text NOT NULL
);
-- This managed database forbids GRANT/REVOKE. New schemas and tables have no
-- PUBLIC privileges by default. Fail rather than accept a permissive existing
-- object or altered default privileges.
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_namespace n,
      LATERAL aclexplode(COALESCE(n.nspacl,acldefault('n',n.nspowner))) a
    WHERE n.nspname='fieldwork_private' AND a.grantee=0
  ) OR EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON c.relnamespace=n.oid,
      LATERAL aclexplode(COALESCE(c.relacl,acldefault('r',c.relowner))) a
    WHERE n.nspname='fieldwork_private' AND c.relname='records' AND a.grantee=0
  ) THEN RAISE EXCEPTION 'Fieldwork objects must not grant PUBLIC access';
  END IF;
END $$;
