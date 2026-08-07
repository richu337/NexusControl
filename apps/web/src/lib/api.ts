import { getAuth } from "firebase/auth";

const API_BASE = import.meta.env.VITE_API_URL ?? "/api";

const RETRY_BASE_MS = 1_000;
const RETRY_MAX_MS = 30_000;
const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const IDEMPOTENT = new Set(["GET"]);

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public issues?: unknown
  ) {
    super(message);
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function backoffMs(attempt: number): number {
  const exp = RETRY_BASE_MS * 2 ** attempt;
  return Math.min(exp, RETRY_MAX_MS);
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  attempt = 0
): Promise<T> {
  const auth = getAuth();
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const method = (options.method ?? "GET").toUpperCase();
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch {
    // Network failure (offline, DNS, TLS). GET requests retry until they
    // succeed (with a bounded backoff); mutations retry a few times only.
    if (method === "GET" || attempt < 4) {
      await delay(backoffMs(attempt));
      return request<T>(path, options, attempt + 1);
    }
    throw new ApiError("Network error", 0);
  }

  if (!res.ok) {
    const retryable =
      IDEMPOTENT.has(method) &&
      RETRYABLE_STATUS.has(res.status) &&
      attempt < 10;
    if (retryable) {
      await delay(backoffMs(attempt));
      return request<T>(path, options, attempt + 1);
    }
    let message = `Request failed (${res.status})`;
    let issues: unknown;
    try {
      const body = (await res.json()) as { error?: string; issues?: unknown };
      if (body.error) message = body.error;
      issues = body.issues;
    } catch {
      // ignore
    }
    throw new ApiError(message, res.status, issues);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "POST", body: JSON.stringify(body ?? {}) }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "PATCH", body: JSON.stringify(body ?? {}) }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};
