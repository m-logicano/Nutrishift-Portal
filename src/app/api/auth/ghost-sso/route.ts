import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { buildGhostSSOUrl } from '@/lib/ghost/sso';
import { getGhostPublicUrl } from '@/lib/ghost/admin';

export async function GET(request: NextRequest) {
  const session = await auth();
  const searchParams = request.nextUrl.searchParams;
  const redirectTarget = searchParams.get('redirect') || searchParams.get('r') || '/';

  const ghostPublicUrl = getGhostPublicUrl();

  // If user is logged in to Nutrishift-Portal, carry their authentication to Ghost
  if (session?.user?.email) {
    try {
      const ssoUrl = await buildGhostSSOUrl(
        session.user.email,
        session.user.name || session.user.email.split('@')[0],
        redirectTarget
      );
      return NextResponse.redirect(ssoUrl);
    } catch (err) {
      console.warn('[Ghost SSO Route] Error building SSO URL, fallback to direct:', err);
    }
  }

  // If guest or SSO generation fallback, send directly to Ghost destination
  const cleanPath = redirectTarget.startsWith('/') ? redirectTarget : `/${redirectTarget}`;
  const targetUrl = redirectTarget === '/' ? ghostPublicUrl : `${ghostPublicUrl}${cleanPath}`;
  return NextResponse.redirect(targetUrl);
}
