import { NextResponse } from 'next/server';
import { encode } from 'next-auth/jwt';

export async function GET(req: Request) {
  if (process.env.NODE_ENV !== 'development') {
    return new NextResponse('Dev only', { status: 403 });
  }

  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || '';
  const token = await encode({
    token: {
      id: 'staff-1',
      name: 'Mahmoud Mostafa',
      email: 'admin@nutrishift.com',
      role: 'admin',
      kind: 'staff',
      staffRole: 'admin',
    },
    secret,
    salt: 'authjs.session-token',
  });

  const reqUrl = new URL(req.url);
  const redirectTo = reqUrl.searchParams.get('redirect') || '/admin/dashboard';
  const url = new URL(redirectTo, req.url);
  const res = NextResponse.redirect(url);
  res.cookies.set('authjs.session-token', token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
  });
  return res;
}
