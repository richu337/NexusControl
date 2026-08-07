import { buildApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./services/logger.js";

const { server } = buildApp();

server.listen(env.port, () => {
  logger.info(`Nexus Control backend listening on port ${env.port}`, {
    env: env.nodeEnv,
  });
});

process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled rejection", { reason });
});

process.on("uncaughtException", (err) => {
  logger.error("Uncaught exception", { error: err.message, stack: err.stack });
});
