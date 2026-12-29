import "server-only";
import { Client as NeonClient, neonConfig, Pool as NeonPool } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { Client as PgClient, Pool as PgPool } from "pg";
import * as schema from "./schema";

// Node 22+ ships a global WebSocket; the Neon driver uses it for pooled,
// transaction-capable connections.
if (typeof WebSocket !== "undefined") neonConfig.webSocketConstructor = WebSocket;

const url = process.env.DATABASE_URL;
const onNeon = (u?: string) => /@[^/]*\.neon\.tech(?::\d+)?\//.test(u ?? "");

/** Connections each copy of the server may hold. Ten was the driver's default. */
const max = Number(process.env.DATABASE_POOL_MAX) || 10;

function connect() {
  const options = { connectionString: url, max };
  // Neon is reached over WebSockets; any other PostgreSQL server directly.
  if (onNeon(url)) {
    const pool = new NeonPool(options);
    // Without a listener, a dropped idle connection would stop the whole server.
    pool.on("error", (e: Error) => console.error("[db] idle connection lost", e.message));
    return drizzleNeon({ client: pool, schema, casing: "snake_case" });
  }
  const pool = new PgPool(options);
  pool.on("error", (e) => console.error("[db] idle connection lost", e.message));
  return drizzlePg({ client: pool, schema, casing: "snake_case" }) as unknown as ReturnType<typeof drizzleNeon<typeof schema, NeonPool>>;
}

const globalForDb = globalThis as unknown as { db?: ReturnType<typeof connect> };
export const db = globalForDb.db ?? connect();
if (process.env.NODE_ENV !== "production") globalForDb.db = db;

/**
 * One connection of its own, for LISTEN. It must not go through a transaction
 * pooler, which forgets who is listening, hence the unpooled address.
 */
export function directClient(): PgClient {
  const connectionString = process.env.DATABASE_URL_UNPOOLED || url;
  return onNeon(connectionString) ? (new NeonClient({ connectionString }) as unknown as PgClient) : new PgClient({ connectionString, keepAlive: true });
}

export type Db = typeof db;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export { schema };
