import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { buildGhostSSOUrl } from '@/lib/ghost/sso';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized: Login required for Ghost SSO' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const destination = searchParams.get('destination') || '/free-books/';

  try {
    const ssoUrl = await buildGhostSSOUrl(
      session.user.email,
      session.user.name || undefined,
      destination
    );

    return NextResponse.redirect(ssoUrl, { status: 302 });
  } catch (err) {
    console.error('[Ghost SSO Route] Error generating SSO redirect:', err);
    return NextResponse.json(
      { error: 'Failed to generate Ghost single sign-on redirect' },
      { status: 500 }
    );
  }
}
