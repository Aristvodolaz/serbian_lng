import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { BACKEND_URL } from '@/lib/api';

export function middleware(request: NextRequest) {
  const token = request.cookies.get('admin_access_token');
  const refreshToken = request.cookies.get('admin_refresh_token');
  const pathname = new URL(request.url).pathname;
  const isLogin = pathname === '/login';
  // /api/backend is the client proxy; /admin/api is the direct backend link
  // used by download hrefs (e.g. badge earners) that cannot attach headers.
  const proxyPrefix = pathname.startsWith('/api/backend')
    ? '/api/backend'
    : pathname.startsWith('/admin/api')
      ? '/admin/api'
      : null;
  // Client fetch traffic (/api/backend, with adminFetch's own 401 refresh
  // retry) must always proxy as-is. /admin/api is direct navigation (download
  // links), so it can safely bounce through the refresh flow first.
  const isClientProxy = proxyPrefix === '/api/backend';
  const isApiRoute = pathname.startsWith('/api/');

  // Proxy client API calls to the backend, attaching the Bearer header
  // from the HttpOnly cookie — the browser never needs the token value.
  // /api/backend always proxies; /admin/api only when a token already exists
  // (otherwise the redirect logic below bounces it through the refresh flow).
  if (proxyPrefix && (isClientProxy || token)) {
    // /admin/api maps onto the backend's /admin/* namespace (as the old
    // rewrite did); /api/backend already carries the full backend path.
    const backendPath =
      (proxyPrefix === '/admin/api' ? '/admin' : '') +
      pathname.slice(proxyPrefix.length) +
      request.nextUrl.search;
    const headers = new Headers(request.headers);
    headers.set('Authorization', `Bearer ${token?.value ?? ''}`);
    // Never forward the admin token cookies to the backend.
    headers.delete('cookie');
    return NextResponse.rewrite(new URL(`${BACKEND_URL}${backendPath}`), {
      request: { headers },
    });
  }

  // Page-redirect logic only applies to navigations — our own /api route
  // handlers (login, logout) must never be hijacked into a redirect, or a
  // POST would lose its body and its handler would never run.
  // If no access token but we have a refresh token, redirect to refresh
  if (!token && refreshToken && !isLogin && !isApiRoute) {
    const returnTo = encodeURIComponent(request.url);
    return NextResponse.redirect(new URL(`/api/refresh?returnTo=${returnTo}`, request.url));
  }

  if (!token && !isLogin && !isApiRoute) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  if (token && isLogin) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
