import type { ErrorCode } from "@clearpocket/shared";

export const API_BASE_URL = "/api/v1";

interface ApiErrorDetail {
  field?: string;
  code: string;
}

interface ApiErrorBody {
  error: { code: ErrorCode; message: string; details?: ApiErrorDetail[] };
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode | "UNKNOWN_ERROR",
    message: string,
    public readonly details: ApiErrorDetail[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const CSRF_HEADER = "X-CSRF-Token";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// Kept in memory only. A reloaded page gets it back from GET /auth/me.
let csrfToken: string | null = null;

export const clearCsrfToken = () => {
  csrfToken = null;
};

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  if (csrfToken && !SAFE_METHODS.has(init.method ?? "GET")) headers.set(CSRF_HEADER, csrfToken);

  const response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  csrfToken = response.headers.get(CSRF_HEADER) ?? csrfToken;

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiErrorBody | null;
    throw new ApiError(
      response.status,
      body?.error.code ?? "UNKNOWN_ERROR",
      body?.error.message ?? response.statusText,
      body?.error.details,
    );
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}
