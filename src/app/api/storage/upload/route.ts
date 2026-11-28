import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { STORAGE_CONFIG } from '@/config/storage';
import { STORAGE_COPY } from '@/copy/storage';
import { InvalidFileSignatureError } from '@/lib/storage/magic-bytes';
import { isStorageStaffRole } from '@/modules/storage/application/file-access-policy';
import { parseUploadFormData } from '@/modules/storage/application/parse-upload-form';
import { uploadDocumentService } from '@/modules/storage/application/upload-document.service';
import { StorageUpstreamError, UploadValidationError } from '@/modules/storage/domain/storage.errors';
import type { StorageActorRole } from '@/modules/storage/domain/storage.types';

export const runtime = 'nodejs';

function mapUploadErrorResponse(err: unknown): NextResponse {
  if (err instanceof UploadValidationError) {
    return NextResponse.json({ error: err.message, code: err.code }, { status: err.statusCode });
  }
  if (err instanceof InvalidFileSignatureError) {
    return NextResponse.json({ error: err.message, code: 'INVALID_FILE_SIGNATURE' }, { status: 400 });
  }
  if (err instanceof StorageUpstreamError) {
    return NextResponse.json({ error: STORAGE_COPY.ar.errors.upstreamStorageError }, { status: 502 });
  }
  const message = err instanceof Error ? err.message : STORAGE_COPY.ar.errors.uploadFailed;
  return NextResponse.json({ error: message }, { status: 500 });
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
