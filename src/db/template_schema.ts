import { templatePool as pool } from "./pool.js";

const TEMPLATE_SCHEMA_DDL = `
CREATE TABLE IF NOT EXISTS template_schema (
  template_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL,
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('promotional', 'standard', 'transactional')),
  channel text NOT NULL,
  content text NOT NULL,
  variables text[] NOT NULL,
  version integer NOT NULL CHECK (version >= 1),
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_template_version
  ON template_schema (client_id, name, channel, version);

CREATE INDEX IF NOT EXISTS idx_template_client_active
  ON template_schema (client_id, is_active);
`;

export async function createTemplateSchema(): Promise<void> {
  await pool.query(TEMPLATE_SCHEMA_DDL);
}
