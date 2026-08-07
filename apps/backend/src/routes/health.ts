import { Router } from "express";
import { APP_VERSION } from "@nexus/shared";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  res.json({
    service: "nexus-control-backend",
    version: APP_VERSION,
    uptime: process.uptime(),
    timestamp: Date.now(),
  });
});
