import type { NextFunction, Request, Response } from "express";
import { auth } from "../config/firebase.js";

export interface AuthenticatedRequest extends Request {
  user: { uid: string; email: string | null; name: string | null };
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Missing bearer token" });
    return;
  }
  const token = header.slice("Bearer ".length);
  try {
    const decoded = await auth().verifyIdToken(token);
    (req as AuthenticatedRequest).user = {
      uid: decoded.uid,
      email: decoded.email ?? null,
      name: decoded.name ?? null,
    };
    next();
  } catch (err) {
    res.status(401).json({ error: "Invalid or expired token", detail: (err as Error).message });
  }
}
