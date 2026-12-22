import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import type { Env } from "../config/env.js";

export type Database = PrismaClient;

/**
 * One PrismaClient (one pg pool) per process.
 * - statement_timeout bounds runaway queries.
 * - idle_in_transaction_session_timeout kills transactions left open by a bug, which would
 *   otherwise hold row locks on inventory balances or orders (§11: no idle transactions).
 */
export function createDatabase(env: Env): Database {
  const adapter = new PrismaPg({
    connectionString: env.DATABASE_URL,
    max: env.DATABASE_POOL_MAX,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    statement_timeout: env.DATABASE_STATEMENT_TIMEOUT_MS,
    idle_in_transaction_session_timeout: 15_000,
    application_name: "bigmax-api",
  });
  return new PrismaClient({ adapter });
}
