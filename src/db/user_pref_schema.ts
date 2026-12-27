import { prefPool as pool } from "./pool.js";

const USER_PREF_SCHEMA_DDL = `
CREATE TABLE IF NOT EXISTS userPref (
  user_pref_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL,
  ext_user_id text NOT NULL,
  preferences jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, ext_user_id)
);

CREATE INDEX IF NOT EXISTS idx_userpref_ext_user_client
  ON userPref (ext_user_id, client_id);
`;

export async function createUserPrefSchema(): Promise<void> {
  await pool.query(USER_PREF_SCHEMA_DDL);
}
