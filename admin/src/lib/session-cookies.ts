import { NextResponse } from 'next/server';

// Shared by the login, refresh and logout routes so cookie policy
// (lifetime, SameSite, secure) lives in one place.
const cookieOptions = {
  path: '/',
  sameSite: 'lax',
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
} as const;

export function setSessionCookies(
  response: NextResponse,
  data: { accessToken: string; refreshToken: string },
): NextResponse {
  response.cookies.set('admin_access_token', data.accessToken, { ...cookieOptions, maxAge: 900 });
  response.cookies.set('admin_refresh_token', data.refreshToken, { ...cookieOptions, maxAge: 2592000 });
  return response;
}

export function clearSessionCookies(response: NextResponse): NextResponse {
  response.cookies.set('admin_access_token', '', { ...cookieOptions, maxAge: 0 });
  response.cookies.set('admin_refresh_token', '', { ...cookieOptions, maxAge: 0 });
  return response;
}
