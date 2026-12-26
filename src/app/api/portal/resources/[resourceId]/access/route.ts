import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { isStaffRoleId } from '@/config/permissions';
import { STORAGE_COPY } from '@/copy/storage';
import { getClinicToday } from '@/lib/timezone';
import { isPortalAccountRevoked } from '@/modules/auth/infrastructure/portal-revocation.repo';
import { resolvePortalActorIdentity } from '@/modules/resources/application/portal-actor';
import { ResourceNotFoundError } from '@/modules/resources/domain/resource.errors';
import { validateSafeResourceUrl } from '@/modules/resources/domain/resource-url.validator';
import { registeredAssetProvider } from '@/modules/resources/infrastructure/providers/registered-asset.provider';
import { resourceEntitlementRepo } from '@/modules/resources/infrastructure/repos/resource-entitlement.repo';
import { ERPNextStorageError } from '@/modules/storage/infrastructure/erpnext-storage.provider';
import { getStorageProvider } from '@/modules/storage/infrastructure/storage-provider.factory';

interface RouteContext {
  params: Promise<{
    resourceId: string;
  }>;
}

const PRIVATE_NO_STORE_HEADERS = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
} as const;

export async function GET(req: NextRequest, context: RouteContext) {
  const session = await auth();
  const rawUser = session?.user as Record<string, unknown> | undefined;

  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized: Login required' }, { status: 401 });
  }

  const actor = await resolvePortalActorIdentity(rawUser);
  const isStaff = rawUser?.kind === 'staff' || isStaffRoleId(rawUser?.role as string);

  if (!isStaff) {
    const revoked = await isPortalAccountRevoked(
      [(rawUser?.id as string) || '', actor.email.toLowerCase(), actor.customerId],
      {
        patientId: actor.patientId || undefined,
        customerId: actor.customerId || undefined,
      }
    );
    if (revoked) {
      return NextResponse.json({ error: 'Forbidden: Account disabled' }, { status: 403 });
    }
  }

  const { resourceId } = await context.params;
  if (!resourceId) {
    return NextResponse.json({ error: 'Missing resourceId parameter' }, { status: 400 });
  }

  if (!actor.customerId) {
    return NextResponse.json(
      { error: 'Forbidden: No customer account linked to this session' },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action') === 'download' ? 'download' : 'view';
  const locale = searchParams.get('locale') === 'en' ? 'en' : 'ar';

  const tenantId = getRequiredDefaultTenantId();
  const clinicToday = getClinicToday();

  const entitlement = await resourceEntitlementRepo.findActiveForCustomer(
    tenantId,
    actor.customerId,
    resourceId,
    clinicToday
  );
  if (!entitlement) {
    return NextResponse.json(
      { error: 'Forbidden: You do not have access to this resource' },
      { status: 403 }
    );
  }

  if (action === 'download' && !entitlement.allowDownload) {
    return NextResponse.json(
      { error: 'Forbidden: Download is disabled for this resource' },
      { status: 403 }
    );
  }

  let resolved;
  try {
    resolved = await registeredAssetProvider.resolveForPatient(resourceId, {
      tenantId,
      patientId: actor.patientId || actor.customerId,
      customerId: actor.customerId,
      patientName: actor.patientProfile?.patient_name || actor.email || actor.customerId,
      patientPhone: actor.patientProfile?.mobile ?? null,
      patientEmail: actor.patientProfile?.email ?? actor.email ?? null,
      patientSex: actor.patientProfile?.sex ?? null,
      primaryGoal:
        typeof (actor.patientProfile as Record<string, unknown> | null)?.custom_primary_goal ===
        'string'
          ? String((actor.patientProfile as Record<string, unknown>).custom_primary_goal)
          : null,
      planTier: actor.planTier,
      locale,
      actorId: actor.email || actor.customerId,
    });
  } catch (err) {
    if (err instanceof ResourceNotFoundError) {
      return NextResponse.json({ error: 'Resource not found' }, { status: 404 });
    }
    console.error(`[PortalResourceAccess] Failed to resolve resource="${resourceId}":`, err);
    return NextResponse.json({ error: 'Failed to resolve resource' }, { status: 500 });
  }

  const targetUrl =
    action === 'download'
      ? (resolved.directDownloadUrl ?? resolved.url)
      : (resolved.url ?? resolved.directDownloadUrl);

  if (targetUrl) {
    const safety = validateSafeResourceUrl(targetUrl);
    if (!safety.ok) {
      console.error(
        `[PortalResourceAccess] Blocked unsafe target URL for resource="${resourceId}": ${safety.reason}`
      );
      return NextResponse.json({ error: 'Resource URL failed security validation' }, { status: 502 });
    }
    const response = NextResponse.redirect(safety.url, 307);
    response.headers.set('Cache-Control', PRIVATE_NO_STORE_HEADERS['Cache-Control']);
    response.headers.set('X-Content-Type-Options', PRIVATE_NO_STORE_HEADERS['X-Content-Type-Options']);
    return response;
  }

  const storageFileId =
    typeof resolved.metadata.storageFileId === 'string' && resolved.metadata.storageFileId.trim()
      ? resolved.metadata.storageFileId.trim()
      : null;

  if (!storageFileId) {
    return NextResponse.json(
      { error: 'No delivery URL or file configured for this resource' },
      { status: 404 }
    );
  }

  try {
    const provider = getStorageProvider();
    const streamResult = await provider.getStream(storageFileId);
    const rawSlug =
      typeof resolved.metadata.slug === 'string' ? resolved.metadata.slug : resourceId;
    const safeName = encodeURIComponent(`${rawSlug}.pdf`);
    const disposition = action === 'download' ? 'attachment' : 'inline';

    const headers = new Headers();
    headers.set('Content-Type', streamResult.contentType || 'application/pdf');
    headers.set(
      'Content-Disposition',
      `${disposition}; filename="${safeName}"; filename*=UTF-8''${safeName}`
    );
    headers.set('X-Content-Type-Options', PRIVATE_NO_STORE_HEADERS['X-Content-Type-Options']);
    headers.set('Cache-Control', PRIVATE_NO_STORE_HEADERS['Cache-Control']);
    if (streamResult.contentLength) {
      headers.set('Content-Length', streamResult.contentLength.toString());
    }

    return new Response(streamResult.stream as unknown as BodyInit, {
      status: 200,
      headers,
    });
  } catch (streamErr) {
    console.error('[PortalResourceAccess] Storage stream error:', streamErr);
    if (streamErr instanceof ERPNextStorageError && streamErr.status === 404) {
      return NextResponse.json({ error: STORAGE_COPY.ar.errors.fileNotFound }, { status: 404 });
    }
    return NextResponse.json({ error: STORAGE_COPY.ar.errors.upstreamStorageError }, { status: 502 });
  }
}
