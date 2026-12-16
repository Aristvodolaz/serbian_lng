import { NextRequest, NextResponse } from 'next/server';
import { backendPost } from '@/lib/api';
import { setSessionCookies } from '@/lib/session-cookies';

// Login proxy: the browser never sees the tokens — they are set as
// HttpOnly cookies here, and only after the admin role is verified
// server-side (the client-side check alone would be bypassable).
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body?.email || !body?.password) {
    return NextResponse.json({ message: 'Email and password are required' }, { status: 400 });
  }

  let res: Response;
  try {
    res = await backendPost('/auth/login', { email: body.email, password: body.password });
  } catch {
    return NextResponse.json({ message: 'Login service unavailable' }, { status: 502 });
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    return NextResponse.json({ message: data.message || 'Login failed' }, { status: res.status });
  }

  const data = await res.json();
  if (data.user?.role !== 'admin') {
    return NextResponse.json({ message: 'Admin access required' }, { status: 403 });
  }

  const response = NextResponse.json({ ok: true });
  return setSessionCookies(response, data);
}
