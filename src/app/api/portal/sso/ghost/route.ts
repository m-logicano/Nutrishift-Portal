import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { isStaffRoleId } from '@/config/permissions';
import { buildGhostSSOUrl } from '@/lib/ghost/sso';
import { isPortalAccountRevoked } from '@/modules/auth/infrastructure/portal-revocation.repo';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized: Login required for Ghost SSO' }, { status: 401 });
  }

  const rawUser = session.user as Record<string, unknown>;
  const isStaff = rawUser.kind === 'staff' || isStaffRoleId(rawUser.role as string);
  if (!isStaff) {
    const patientId = (rawUser.patient_id as string) || '';
    const customerId = (rawUser.customer_id as string) || '';
    const revoked = await isPortalAccountRevoked(
      [(rawUser.id as string) || '', session.user.email.trim().toLowerCase(), customerId],
      { patientId: patientId || undefined, customerId: customerId || undefined }
    );
    if (revoked) {
      return NextResponse.json({ error: 'Forbidden: Account disabled' }, { status: 403 });
    }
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
