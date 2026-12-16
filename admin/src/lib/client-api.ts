// Tokens live in HttpOnly cookies set by /api/login and /api/refresh.
// /api/backend/* is rewritten by the middleware to the backend with the
// Bearer header attached from the access cookie, so this client sends
// plain same-origin requests and never touches the token values itself.
// Single-flight: concurrent 401s share one refresh call instead of racing
// token rotations (a lost race used to force a logout for everyone).
let refreshing: Promise<Response> | null = null;

export async function adminFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const send = () =>
    fetch(`/api/backend${url}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

  const response = await send();
  if (response.status !== 401) return response;

  refreshing ??= fetch('/api/refresh', { method: 'POST' }).finally(() => {
    refreshing = null;
  });
  const refreshed = await refreshing;
  if (!refreshed.ok) {
    // Only a 401 means the session is really gone; a 5xx (backend down)
    // keeps the cookies so a later retry can still recover.
    if (refreshed.status === 401) window.location.href = '/login';
    return response;
  }
  return send();
}

export async function adminJson(
  path: string,
  body: unknown,
  method: 'POST' | 'PATCH' = 'POST',
): Promise<{ ok: boolean; message?: string }> {
  try {
    const res = await adminFetch(path, { method, body: JSON.stringify(body) });
    if (res.ok) return { ok: true };
    const data = await res.json().catch(() => null);
    // NestJS validation errors carry message as string[].
    const message = Array.isArray(data?.message) ? data.message.join(', ') : data?.message;
    return { ok: false, message };
  } catch {
    return { ok: false, message: 'Network error — try again' };
  }
}
