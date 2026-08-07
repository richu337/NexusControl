import { createServer } from "node:http";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env.js";
import { getFirebaseApp } from "./config/firebase.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";
import { healthRouter } from "./routes/health.js";
import { authRouter } from "./routes/auth.js";
import { devicesRouter } from "./routes/devices.js";
import { commandsRouter } from "./routes/commands.js";
import { pairRouter } from "./routes/pair.js";
import { filesRouter } from "./routes/files.js";
import { screenshotsRouter } from "./routes/screenshots.js";
import { activityRouter } from "./routes/activity.js";
import { notificationsRouter } from "./routes/notifications.js";
import { initSocket } from "./socket/index.js";
import { logger } from "./services/logger.js";

export function buildApp() {
  // Initialize Firebase Admin before anything else.
  getFirebaseApp();

  const app = express();
  const server = createServer(app);

  app.set("trust proxy", 1);

  app.use(
    helmet({
      contentSecurityPolicy: env.isProd ? undefined : false,
    })
  );
  app.use(
    cors({
      origin: env.corsOrigins,
      credentials: true,
    })
  );
  app.use(express.json({ limit: "100mb" }));
  app.use(morgan(env.isProd ? "combined" : "dev"));

  app.get("/health", healthRouter);

  const api = express.Router();
  api.use("/auth", authRouter);
  api.use("/devices", devicesRouter);
  api.use("/commands", commandsRouter);
  api.use("/pair", pairRouter);
  api.use("/files", filesRouter);
  api.use("/screenshots", screenshotsRouter);
  api.use("/activity", activityRouter);
  api.use("/notifications", notificationsRouter);
  app.use("/api", api);

  app.use(notFound);
  app.use(errorHandler);

  const io = initSocket(server);
  logger.info("Socket.IO initialized");

  return { app, server, io };
}
