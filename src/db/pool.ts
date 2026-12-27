import { Pool } from "pg";

function createDbPool(name: string, connectionString: string, max = 10): Pool {
  const pool = new Pool({ connectionString, max });

  pool.on("error", (err) => {
    console.error(`[pg:${name}] idle client error:`, err.message);
  });

  return pool;
}

export const authPool = createDbPool("auth", process.env.AUTH_DATABASE_URL!);
export const templatePool = createDbPool("template", process.env.TEMPLATE_DATABASE_URL!);
export const notificationPool = createDbPool("notification", process.env.NOTIFICATION_DATABASE_URL!);
export const prefPool = createDbPool("pref", process.env.PREF_DATABASE_URL!);