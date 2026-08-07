import rateLimit from "express-rate-limit";

const windowMs = 60_000;

export const strictLimiter = rateLimit({
  windowMs,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please slow down." },
});

export const authLimiter = rateLimit({
  windowMs,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many authentication attempts, try again later." },
});

export const commandLimiter = rateLimit({
  windowMs,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many commands sent." },
});

export const fileLimiter = rateLimit({
  windowMs,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many file operations." },
});
