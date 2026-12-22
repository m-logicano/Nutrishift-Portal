import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { STORAGE_CONFIG } from '@/config/storage';
import { STORAGE_COPY } from '@/copy/storage';
import { isStorageStaffRole } from '@/modules/storage/application/file-access-policy';
import { mapUploadError } from '@/modules/storage/application/map-upload-error';
import { parseUploadFormData } from '@/modules/storage/application/parse-upload-form';
import { uploadDocumentService } from '@/modules/storage/application/upload-document.service';
import type { StorageActorRole } from '@/modules/storage/domain/storage.types';

export const runtime = 'nodejs';
export const maxDuration = 240;

function mapUploadErrorResponse(err: unknown): NextResponse {
  const mapped = mapUploadError(err);
  return NextResponse.json(
    { error: mapped.message, code: mapped.code },
    { status: mapped.statusCode }
  );
}

/**
 * Route Handler: POST /api/storage/upload
 * Content-Type: multipart/form-data
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    const rawUser = session?.user as Record<string, unknown> | undefined;
    if (!session || !rawUser) {
      return NextResponse.json({ error: STORAGE_COPY.ar.errors.unauthorized }, { status: 401 });
    }

    const userRole = (rawUser.role as string) || '';
    const sessionPatientId = (rawUser.patient_id as string) || (rawUser.patientId as string);
    const isStaff = isStorageStaffRole(userRole);

    if (!isStaff && !sessionPatientId) {
      return NextResponse.json({ error: STORAGE_COPY.ar.errors.forbidden }, { status: 403 });
    }

    const formData = await req.formData();
    const parsed = await parseUploadFormData(formData, {
      overridePatientId: isStaff ? undefined : sessionPatientId,
      forcedStatus: isStaff ? undefined : STORAGE_CONFIG.DEFAULTS.PATIENT_SELF_SERVICE_STATUS,
      allowedCategories: isStaff ? undefined : STORAGE_CONFIG.PATIENT_SELF_SERVICE_CATEGORIES,
      defaultCategory: isStaff
        ? STORAGE_CONFIG.DEFAULTS.CATEGORY
        : STORAGE_CONFIG.DEFAULTS.PATIENT_SELF_SERVICE_CATEGORY,
      defaultStatus: STORAGE_CONFIG.DEFAULTS.STATUS,
    });

    const actorRole: StorageActorRole = isStaff ? userRole : 'patient';
    const doc = await uploadDocumentService({
      ...parsed,
      actor: {
        userId: session.user?.email || parsed.patientId,
        email: session.user?.email || '',
        role: actorRole,
      },
    });

    return NextResponse.json({
      success: true,
      documentId: doc.id,
      fileName: doc.fileName,
      fileCategory: doc.fileCategory,
      fileSize: doc.fileSize,
      mimeType: doc.mimeType,
      isPrivate: doc.isPrivate,
      status: doc.status,
      proxyUrl: doc.viewProxyUrl,
    });
  } catch (err: unknown) {
    console.error('[Storage Upload API Error]:', err);
    return mapUploadErrorResponse(err);
  }
}
