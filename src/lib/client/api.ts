"use client";

/** Small fetch wrapper for the app's own API. Errors surface the server's message. */
export async function api<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  const res = await fetch(path, {
    ...rest,
    headers: json !== undefined ? { "Content-Type": "application/json", ...(rest.headers ?? {}) } : rest.headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
    credentials: "same-origin",
    cache: "no-store",
  });
  // Not signed in: go to the sign-in page and come back afterwards.
  if (res.status === 401 && !path.startsWith("/api/auth/") && typeof window !== "undefined" && !["/login", "/setup"].includes(window.location.pathname)) {
    window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error((data && data.error) || `Request failed (${res.status})`);
  return data as T;
}

export const imageUrl = (id: string) => `/api/images/${id}/file`;
