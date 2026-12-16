export class ApiClientError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

type ApiOptions = { method?: string; body?: unknown };

export async function api<T>(url: string, options?: ApiOptions): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: options?.method ?? "GET",
      headers: options?.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ApiClientError("Network error. Check your connection and try again.", 0);
  }

  const data: unknown = await res.json().catch(() => null);

  if (!res.ok) {
    if (
      res.status === 401 &&
      typeof window !== "undefined" &&
      !window.location.pathname.startsWith("/login")
    ) {
      window.location.replace("/login");
    }
    const message =
      data && typeof data === "object" && "error" in data
        ? String((data as { error: unknown }).error)
        : "Request failed. Please try again.";
    const details =
      data && typeof data === "object" && "details" in data
        ? (data as { details: unknown }).details
        : undefined;
    throw new ApiClientError(message, res.status, details);
  }

  return data as T;
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return "Something went wrong.";
}

/** Map server validation details to { field: message }. */
export function fieldErrors(err: unknown): Record<string, string> {
  const map: Record<string, string> = {};
  if (err instanceof ApiClientError && Array.isArray(err.details)) {
    for (const item of err.details as { field?: string; message?: string }[]) {
      if (item.field && item.message && !map[item.field]) {
        map[item.field] = item.message;
      }
    }
  }
  return map;
}
