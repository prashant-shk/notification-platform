import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Redis } from "ioredis";
import { authPool } from "../db/pool.js";

const TTL_SEC = 300;
const redis = new Redis(process.env.REDIS_URL ?? "redis://127.0.0.1:6379", {
  lazyConnect: true,
  maxRetriesPerRequest: 1,
});
redis.on("error", (e) => console.error("[redis]", e.message));

export interface AuthContext {
  clientId: string;
  scopes: string[];
  rateLimitPerMin: number;
  status: "active" | "suspended";
}

export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

export async function signupOrg(name: string, slug: string) {
  const clientId = `cli_${randomUUID()}`;
  const apiKey = `ns_live_${randomBytes(24).toString("base64url")}`;
  const lookupHash = hashKey(apiKey);

  const db = await authPool.connect();
  try {
    await db.query("BEGIN");
    await db.query(
      "INSERT INTO clients (client_id, name, slug, status) VALUES ($1, $2, $3, 'active')",
      [clientId, name.trim(), slug.trim()]
    );
    await db.query(
      `INSERT INTO client_api_keys (client_id, key_lookup_hash, key_verifier, scopes)
       VALUES ($1, $2, $3, $4)`,
      [clientId, lookupHash, lookupHash, ["*"]]
    );
    await db.query("COMMIT");
    return { client_id: clientId, api_key: apiKey };
  } catch (err) {
    await db.query("ROLLBACK");
    throw err;
  } finally {
    db.release();
  }
}

export async function verifyKey(apiKey: string): Promise<AuthContext | null> {
  if (!apiKey.startsWith("ns_live_")) return null;
  const hash = hashKey(apiKey);
  const cacheKey = `auth:key:${hash}`;

  try {
    const cached = await redis.get(cacheKey).catch((err) => {
      console.error("[redis] get failed:", err);
      return null;
    });
    if (cached) {
      try {
        return JSON.parse(cached) as AuthContext;
      } catch (err) {
        console.error("[auth] invalid cached auth payload:", err);
        await redis.del(cacheKey).catch(() => {});
      }
    }

    const { rows } = await authPool.query<{
      client_id: string;
      scopes: string[];
      rate_limit_per_min: number;
      status: "active" | "suspended";
    }>(
      `SELECT k.client_id, k.scopes, k.rate_limit_per_min, c.status
       FROM client_api_keys k
       JOIN clients c ON c.client_id = k.client_id
       WHERE k.key_lookup_hash = $1 AND k.revoked_at IS NULL
       LIMIT 1`,
      [hash]
    );

    const row = rows[0];
    if (!row) return null;

    const auth: AuthContext = {
      clientId: row.client_id,
      scopes: row.scopes,
      rateLimitPerMin: row.rate_limit_per_min,
      status: row.status,
    };
    if (auth.status === "active") {
      await redis.set(cacheKey, JSON.stringify(auth), "EX", TTL_SEC).catch((err) => {
        console.error("[redis] set failed:", err);
      });
    }
    return auth;
  } catch (err) {
    console.error("[auth] verifyKey failed:", err);
    throw err;
  }
}

export async function revokeClientKeys(clientId: string): Promise<number> {
  try {
    const { rows } = await authPool.query<{ key_lookup_hash: string }>(
      `UPDATE client_api_keys SET revoked_at = now()
       WHERE client_id = $1 AND revoked_at IS NULL
       RETURNING key_lookup_hash`,
      [clientId]
    );
    if (rows.length) {
      await redis.del(...rows.map((r) => `auth:key:${r.key_lookup_hash}`)).catch((err) => {
        console.error("[redis] del failed:", err);
      });
    }
    return rows.length;
  } catch (err) {
    console.error("[auth] revokeClientKeys failed:", err);
    throw err;
  }
}
