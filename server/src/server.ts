import { loadEnv } from "./config/env.js";
import { createLogger } from "./infrastructure/logger.js";
import { createDatabase } from "./infrastructure/database.js";
import { createRedis } from "./infrastructure/redis.js";
import { createApp } from "./app.js";

const SHUTDOWN_TIMEOUT_MS = 10_000;

async function main(): Promise<void> {
  const env = loadEnv();
  const logger = createLogger(env);
  const db = createDatabase(env);
  const redis = createRedis(env, logger);

  await db.$connect();
  // Fail fast if the database is unreachable, and warm the query engine before taking traffic.
  await db.$queryRaw`SELECT 1`;
  // Redis is optional at runtime; start degraded rather than refuse to boot.
  await redis.connect().catch((error: unknown) => logger.warn({ err: error }, "redis unavailable at startup"));

  const app = createApp({ env, db, redis, logger });
  const server = app.listen(env.PORT, env.HOST, () => {
    logger.info({ port: env.PORT }, "api listening");
  });
  server.requestTimeout = 30_000;
  server.headersTimeout = 15_000;
  server.keepAliveTimeout = 65_000; // longer than typical load balancer idle timeout

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "shutting down");

    const forceExit = setTimeout(() => {
      logger.error("shutdown timed out; forcing exit");
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceExit.unref();

    server.close(() => {
      void Promise.allSettled([db.$disconnect(), redis.quit()]).then(() => {
        logger.info("shutdown complete");
        process.exit(0);
      });
    });
    server.closeIdleConnections();
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("unhandledRejection", (reason) => {
    logger.fatal({ err: reason }, "unhandled promise rejection");
    shutdown("unhandledRejection");
  });
}

main().catch((error: unknown) => {
  // Logger may not exist if env validation failed; stderr is the only safe sink here.
  process.stderr.write(`Fatal startup error: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
