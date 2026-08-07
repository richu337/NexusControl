import dotenv from "dotenv";

dotenv.config();

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const nodeEnv = process.env.NODE_ENV ?? "development";
const isProd = nodeEnv === "production";

export const env = {
  nodeEnv,
  isProd,
  port: Number(process.env.PORT ?? 8787),
  corsOrigins: (process.env.CORS_ORIGINS ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),
  jwtSecret: required("JWT_SECRET", isProd ? undefined : "dev-only-jwt-secret"),
  agentAuthSecret: required(
    "AGENT_AUTH_SECRET",
    isProd ? undefined : "dev-only-agent-secret"
  ),
  offlineThresholdMs: Number(process.env.OFFLINE_THRESHOLD_MS ?? 15_000),
  firebase: {
    serviceAccountPath: process.env.FIREBASE_SERVICE_ACCOUNT_PATH,
    serviceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
    serviceAccountBase64: process.env.FIREBASE_SERVICE_ACCOUNT_B64,
    projectId: process.env.FIREBASE_PROJECT_ID,
  },
} as const;

if (isProd) {
  if (env.jwtSecret === "dev-only-jwt-secret") {
    throw new Error("JWT_SECRET must be set to a strong random value in production");
  }
  if (env.agentAuthSecret === "dev-only-agent-secret") {
    throw new Error("AGENT_AUTH_SECRET must be set to a strong random value in production");
  }
  if (!env.firebase.projectId && !env.firebase.serviceAccountPath) {
    throw new Error(
      "Firebase must be configured in production: set FIREBASE_PROJECT_ID and a service account"
    );
  }
}
