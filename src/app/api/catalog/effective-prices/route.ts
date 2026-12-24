import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/auth';
import { BOOKING_CHANNELS } from '@/config/appointments';
import { isStaffRoleId } from '@/config/permissions';
import { CATALOG_CONFIG } from '@/config/catalog';
import {
  resolveEffectivePermissions,
  hasPermission,
} from '@/modules/auth/application/permission-engine';
import { getActiveImpersonationSession } from '@/modules/auth/application/impersonation.service';
import { isStaffUserRevoked } from '@/modules/auth/infrastructure/role-policy.repo';
import { resolveEffectiveCatalogPricing } from '@/lib/catalog/effective-pricing.service';
import { getClinicToday } from '@/lib/timezone';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const QuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  practitionerId: z.string().min(1).max(140).optional(),
  channel: z.enum(BOOKING_CHANNELS).default('public'),
  currency: z.enum(CATALOG_CONFIG.discounts.supportedCurrencies).default('EGP'),
});

async function checkStaffCatalogReadAuth(): Promise<NextResponse | null> {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;

  if (!user || !user.id) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const userId = String(user.id);
  const email = typeof user.email === 'string' ? user.email : undefined;
  const emailLower = email?.trim().toLowerCase();

  if (await isStaffUserRevoked([userId, emailLower || ''].filter(Boolean))) {
    return NextResponse.json({ error: 'Account disabled' }, { status: 403 });
  }

  const impersonation = await getActiveImpersonationSession();
  const isImpersonating = Boolean(impersonation);
  const rawStaffRole = typeof user.staffRole === 'string' ? user.staffRole : undefined;
  const userKind = typeof user.kind === 'string' ? user.kind : undefined;
  const hasStaffClaim =
    userKind === 'staff' ||
    isStaffRoleId(rawStaffRole) ||
    isStaffRoleId(typeof user.role === 'string' ? user.role : undefined);

  if (!isImpersonating && (userKind === 'customer' || userKind === 'patient' || !hasStaffClaim)) {
    return NextResponse.json({ error: 'Staff access required' }, { status: 403 });
  }

  const effectiveRole = impersonation
    ? impersonation.assumedRole
    : rawStaffRole || (typeof user.role === 'string' ? user.role : 'free');
  const targetUserId = impersonation ? impersonation.assumedUserId || '' : userId;

  const ctx = await resolveEffectivePermissions(
    targetUserId,
    effectiveRole,
    isImpersonating,
    isImpersonating ? undefined : email
  );

  if (!hasPermission(ctx, 'catalog:services:read')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  return null;
}

/**
 * HTTP GET handler returning effective catalog prices with doctor overrides
 * and active temporary service discounts (safe for client useEffect refresh per Rule 15).
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const parsed = QuerySchema.safeParse({
    date: searchParams.get('date') || undefined,
    practitionerId: searchParams.get('practitionerId')?.trim() || undefined,
    channel: searchParams.get('channel') || undefined,
    currency: searchParams.get('currency') || undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid query parameters', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { date, practitionerId, channel, currency } = parsed.data;
  if (channel === 'staff') {
    const authError = await checkStaffCatalogReadAuth();
    if (authError) return authError;
  }

  try {
    const result = await resolveEffectiveCatalogPricing({
      targetDate: date || getClinicToday(),
      practitionerId,
      currency,
      publicOnly: channel !== 'staff',
    });

    return NextResponse.json({
      success: true,
      targetDate: result.targetDate,
      currency: result.currency,
      services: result.services,
    });
  } catch (err: unknown) {
    console.error('[Effective Prices API Error]:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to resolve effective catalog prices' },
      { status: 500 }
    );
  }
}
