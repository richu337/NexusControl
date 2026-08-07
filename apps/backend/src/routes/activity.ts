import { Router } from "express";
import { z } from "zod";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import { queryActivity } from "../services/activityService.js";

export const activityRouter = Router();

const querySchema = z.object({
  deviceId: z.string().optional(),
  category: z
    .enum(["system", "control", "files", "screen", "clipboard", "auth", "pairing", "settings"])
    .optional(),
  search: z.string().max(128).optional(),
  from: z.coerce.number().optional(),
  to: z.coerce.number().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

activityRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const input = querySchema.parse(req.query);
    const result = await queryActivity(uid, input);
    res.json(result);
  } catch (err) {
    next(err);
  }
});
