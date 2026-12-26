import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { isStaffRoleId } from '@/config/permissions';
import { STORAGE_COPY } from '@/copy/storage';
import { isPortalAccountRevoked } from '@/modules/auth/infrastructure/portal-revocation.repo';
import {
  getCustomerPurchasedItems,
  getRawStoreProducts,
} from '@/lib/erpnext/services';
import { resolvePortalActorIdentity } from '@/modules/resources/application/portal-actor';
import { getStorageProvider } from '@/modules/storage/infrastructure/storage-provider.factory';
import { ERPNextStorageError } from '@/modules/storage/infrastructure/erpnext-storage.provider';

interface RouteContext {
  params: Promise<{
    itemCode: string;
  }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  const session = await auth();
  const rawUser = session?.user as Record<string, unknown> | undefined;
  const patientId = (rawUser?.patient_id as string) || (rawUser?.patientId as string) || '';
  let customerId = (rawUser?.customer_id as string) || (rawUser?.customerId as string) || '';

  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized: Login required' }, { status: 401 });
  }

  const isStaff = rawUser?.kind === 'staff' || isStaffRoleId(rawUser?.role as string);
  if (!isStaff) {
    const emailLower = ((rawUser?.email as string) || '').trim().toLowerCase();
    const revoked = await isPortalAccountRevoked(
      [(rawUser?.id as string) || '', emailLower, customerId],
      { patientId: patientId || undefined, customerId: customerId || undefined }
    );
    if (revoked) {
      return NextResponse.json({ error: 'Forbidden: Account disabled' }, { status: 403 });
    }
  }

  const { itemCode } = await context.params;
  if (!itemCode) {
    return NextResponse.json({ error: 'Missing itemCode parameter' }, { status: 400 });
  }

  // 1. Resolve patient profile, customer account & authoritative subscription tier
  const actor = await resolvePortalActorIdentity(rawUser);
  const { patientProfile, customerId: resolvedCustomerId, planTier: subscriptionTier } = actor;
  customerId = resolvedCustomerId;

  // 2. Verify user has purchased/been granted this item or has an active VIP subscription
  const purchasedItems = await getCustomerPurchasedItems(customerId, subscriptionTier);
  const matchedItem = purchasedItems.find(
    (p) => p.itemCode === itemCode || p.id === itemCode || p.itemSlug === itemCode
  );

  if (!matchedItem) {
    return NextResponse.json(
      { error: 'Forbidden: You have not purchased this digital product' },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action') || 'view';

  if (action === 'download' && !matchedItem.allowDownload) {
    return NextResponse.json(
      { error: 'Forbidden: Download is disabled for this digital product' },
      { status: 403 }
    );
  }

  // 3. Retrieve raw product metadata and file definitions
  const rawProducts = await getRawStoreProducts();
  const targetProduct = rawProducts.find(
    (p) => p.item_code === itemCode || p.name === itemCode || p.item_slug === itemCode
  );

  if (!targetProduct) {
    return NextResponse.json({ error: 'Digital product not found in catalog' }, { status: 404 });
  }

  // Parse digital files mapping (base, localized variants, pdf)
  let fileDict: Record<string, string> = {};
  if (targetProduct.digital_files) {
    try {
      fileDict =
        typeof targetProduct.digital_files === 'string'
          ? JSON.parse(targetProduct.digital_files)
          : (targetProduct.digital_files as Record<string, string>);
    } catch {
      fileDict = {};
    }
  }

  // 4. Variant matching based on patient demographics and requested action
  const sex = (patientProfile?.sex || '').toLowerCase();
  const country = (patientProfile?.country || '').toLowerCase();
  const isEgypt = country.includes('egypt') || country.includes('مصر');
  const isGulf =
    country.includes('saudi') ||
    country.includes('uae') ||
    country.includes('emirates') ||
    country.includes('kuwait') ||
    country.includes('qatar') ||
    country.includes('oman') ||
    country.includes('bahrain') ||
    country.includes('السعودية') ||
    country.includes('الإمارات');
  const isFemale = sex === 'female' || sex === 'f' || sex === 'أنثى';

  let resolvedFileUrl = '';

  if (action === 'download' && fileDict['pdf']) {
    resolvedFileUrl = fileDict['pdf'];
  } else {
    if (isEgypt) {
      if (isFemale && fileDict['egyptian-female']) {
        resolvedFileUrl = fileDict['egyptian-female'];
      } else if (fileDict['egyptian-male']) {
        resolvedFileUrl = fileDict['egyptian-male'];
      }
    } else if (isGulf) {
      if (isFemale && fileDict['saudi-female']) {
        resolvedFileUrl = fileDict['saudi-female'];
      } else if (fileDict['saudi-male']) {
        resolvedFileUrl = fileDict['saudi-male'];
      }
    }

    if (!resolvedFileUrl) {
      resolvedFileUrl =
        fileDict['base'] ||
        fileDict['baseVersion'] ||
        targetProduct.digital_file_url ||
        '';
    }
  }

  if (!resolvedFileUrl) {
    return NextResponse.json(
      { error: 'No digital delivery file configured for this guide' },
      { status: 404 }
    );
  }

  if (resolvedFileUrl.startsWith('http')) {
    return NextResponse.redirect(resolvedFileUrl, 307);
  }

  // Stream private ERPNext file securely through server
  try {
    const provider = getStorageProvider();
    const streamResult = await provider.getStream(resolvedFileUrl);

    const safeName = encodeURIComponent(`${targetProduct.item_name || itemCode}.pdf`);
    const headers = new Headers();
    headers.set('Content-Type', streamResult.contentType || 'application/pdf');
    headers.set('Content-Disposition', `attachment; filename="${safeName}"; filename*=UTF-8''${safeName}`);
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Cache-Control', 'private, no-store');

    if (streamResult.contentLength) {
      headers.set('Content-Length', streamResult.contentLength.toString());
    }

    return new Response(streamResult.stream as unknown as BodyInit, {
      status: 200,
      headers,
    });
  } catch (streamErr) {
    console.error('[Library Access Streaming Error]:', streamErr);
    if (streamErr instanceof ERPNextStorageError && streamErr.status === 404) {
      return NextResponse.json({ error: STORAGE_COPY.ar.errors.fileNotFound }, { status: 404 });
    }
    return NextResponse.json({ error: STORAGE_COPY.ar.errors.upstreamStorageError }, { status: 502 });
  }
}
