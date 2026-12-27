import { authPool as pool } from "./pool.js";

const AUTH_SCHEMA_DDL = `
CREATE TABLE IF NOT EXISTS clients (
  client_id text PRIMARY KEY,
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  status text NOT NULL CHECK (status IN ('active', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS client_api_keys (
  key_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES clients(client_id),
  key_lookup_hash text UNIQUE NOT NULL,
  key_verifier text NOT NULL,
  scopes text[] NOT NULL,
  rate_limit_per_min integer NOT NULL DEFAULT 600,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_client_api_keys_client_id
  ON client_api_keys (client_id);
`;

export async function createAuthSchema(): Promise<void> {
  await pool.query(AUTH_SCHEMA_DDL);
}
