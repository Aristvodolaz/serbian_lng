import { NextRequest, NextResponse } from 'next/server';
import { backendPost } from '@/lib/api';
import { setSessionCookies, clearSessionCookies } from '@/lib/session-cookies';

function loggedOut(request: NextRequest): NextResponse {
  return clearSessionCookies(NextResponse.redirect(new URL('/login', request.url)));
}

export async function GET(request: NextRequest) {
  const refreshToken = request.cookies.get('admin_refresh_token')?.value;
  if (!refreshToken) return loggedOut(request);

  try {
    const res = await backendPost('/auth/refresh', { refreshToken });
    if (res.status === 401) return loggedOut(request);
    if (!res.ok) {
      // Backend trouble is not a session problem — keep the cookies so the
      // next navigation retries the refresh instead of forcing a re-login.
      return NextResponse.redirect(new URL('/login', request.url));
    }

    const data = await res.json();
    let returnTo = request.nextUrl.searchParams.get('returnTo') || '/';
    try {
      // Resolve against this origin so absolute and protocol-relative
      // URLs (//evil.com) collapse to a same-origin path.
      const resolved = new URL(returnTo, request.url);
      returnTo = resolved.pathname + resolved.search;
    } catch {
      returnTo = '/';
    }

    return setSessionCookies(NextResponse.redirect(new URL(returnTo, request.url)), data);
  } catch {
    return NextResponse.redirect(new URL('/login', request.url));
  }
}

// Same rotation as GET but for the in-place retry from adminFetch: JSON
// response whose Set-Cookie the browser applies before the retried request.
export async function POST(request: NextRequest) {
  const fail = () =>
    clearSessionCookies(NextResponse.json({ message: 'Session expired' }, { status: 401 }));

  const refreshToken = request.cookies.get('admin_refresh_token')?.value;
  if (!refreshToken) return fail();

  try {
    const res = await backendPost('/auth/refresh', { refreshToken });
    if (res.status === 401) return fail();
    if (!res.ok) {
      // Backend trouble is not a session problem — keep the cookies.
      return NextResponse.json({ message: 'Backend unavailable' }, { status: 502 });
    }
    return setSessionCookies(NextResponse.json({ ok: true }), await res.json());
  } catch {
    return NextResponse.json({ message: 'Backend unavailable' }, { status: 502 });
  }
}
