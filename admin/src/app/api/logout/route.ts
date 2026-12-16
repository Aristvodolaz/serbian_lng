import { NextRequest, NextResponse } from 'next/server';
import { backendPost } from '@/lib/api';
import { clearSessionCookies } from '@/lib/session-cookies';

// HttpOnly cookies cannot be cleared from the client — the sidebar's
// logout button calls this route. It also revokes the refresh token on
// the backend; a failure there still clears the cookies (best-effort).
export async function POST(request: NextRequest) {
  const refreshToken = request.cookies.get('admin_refresh_token')?.value;
  if (refreshToken) {
    await backendPost('/auth/logout', { refreshToken }).catch(() => {});
  }
  return clearSessionCookies(NextResponse.json({ ok: true }));
}
