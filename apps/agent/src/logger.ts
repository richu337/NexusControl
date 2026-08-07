const ts = (): string => new Date().toISOString();

export const logger = {
  info: (msg: string, meta?: unknown): void =>
    console.log(`[nexus-agent ${ts()}] INFO  ${msg}${meta ? ` ${JSON.stringify(meta)}` : ""}`),
  warn: (msg: string, meta?: unknown): void =>
    console.warn(`[nexus-agent ${ts()}] WARN  ${msg}${meta ? ` ${JSON.stringify(meta)}` : ""}`),
  error: (msg: string, meta?: unknown): void =>
    console.error(`[nexus-agent ${ts()}] ERROR ${msg}${meta ? ` ${JSON.stringify(meta)}` : ""}`),
};
