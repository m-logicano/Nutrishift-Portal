'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/auth';
import type { AdminUiLocale } from '@/config/locale';
import { STORAGE_CONFIG } from '@/config/storage';
import { getStorageCopy, STORAGE_COPY } from '@/copy/storage';
import { requireStaff } from '@/lib/auth/guards';
import { updateDocumentCategoryService } from '@/modules/storage/application/document-category.service';
import { updateDocumentStatusService } from '@/modules/storage/application/document-status.service';
import { StorageUpstreamError } from '@/modules/storage/domain/storage.errors';
import { mapUploadError } from '@/modules/storage/application/map-upload-error';
import { parseUploadFormData } from '@/modules/storage/application/parse-upload-form';
import { uploadDocumentService } from '@/modules/storage/application/upload-document.service';
import type { DocumentCategory } from '@/modules/storage/domain/storage.types';

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

function resolveActionLocale(formData: FormData): AdminUiLocale {
  return formData.get('locale') === 'en' ? 'en' : 'ar';
}

function revalidateDocumentPaths(patientId: string): void {
  try {
    revalidatePath('/');
    revalidatePath('/admin/documents');
    revalidatePath(`/admin/patients/${encodeURIComponent(patientId)}`);
  } catch {
    // Non-fatal outside Next.js request lifecycle (e.g. unit tests)
  }
}

/**
 * Server Action: Staff Binary File Upload
 */
export async function uploadDocumentAction(formData: FormData): Promise<ActionResponse> {
  try {
    const staff = await requireStaff(...STORAGE_CONFIG.ACCESS.AUTH_STAFF_ROLES);
    const parsed = await parseUploadFormData(formData);

    const doc = await uploadDocumentService({
      ...parsed,
      actor: {
        userId: staff.email,
        email: staff.email,
        role: staff.staffRole,
      },
    });

    revalidateDocumentPaths(parsed.patientId);
    return { success: true, data: doc };
  } catch (err: unknown) {
    console.error('[Upload Document Action Error]:', err);
    return { success: false, error: mapUploadError(err).message };
  }
}

/**
 * Server Action: Patient Self-Service File Upload
 */
export async function uploadPatientSelfServiceAction(formData: FormData): Promise<ActionResponse> {
  const locale = resolveActionLocale(formData);
  const copy = getStorageCopy(locale);

  try {
    const session = await auth();
    const rawUser = session?.user as Record<string, unknown> | undefined;
    const patientId = (rawUser?.patient_id as string) || (rawUser?.patientId as string);

    if (!session || !patientId) {
      return { success: false, error: copy.errors.unauthorized };
    }

    const parsed = await parseUploadFormData(formData, {
      overridePatientId: patientId,
      defaultCategory: STORAGE_CONFIG.DEFAULTS.PATIENT_SELF_SERVICE_CATEGORY,
      forcedStatus: STORAGE_CONFIG.DEFAULTS.PATIENT_SELF_SERVICE_STATUS,
      allowedCategories: STORAGE_CONFIG.PATIENT_SELF_SERVICE_CATEGORIES,
      locale,
    });

    const doc = await uploadDocumentService({
      ...parsed,
      locale,
      actor: {
        userId: patientId,
        email: session.user?.email || patientId,
        role: 'patient',
      },
    });

    revalidateDocumentPaths(patientId);
    return { success: true, data: doc };
  } catch (err: unknown) {
    console.error('[Patient Upload Action Error]:', err);
    return { success: false, error: mapUploadError(err, locale).message };
  }
}

/**
 * Server Action: Staff Approve or Reject Document
 */
export async function updateDocumentStatusAction(
  documentId: string,
  patientId: string,
  status: 'approved' | 'rejected',
  notes?: string
): Promise<ActionResponse> {
  try {
    const staff = await requireStaff(...STORAGE_CONFIG.ACCESS.AUTH_STAFF_ROLES);

    await updateDocumentStatusService({
      documentId,
      patientId,
      status,
      notes,
      actor: {
        email: staff.email,
        role: staff.staffRole,
      },
    });

    revalidateDocumentPaths(patientId);
    return { success: true };
  } catch (err: unknown) {
    console.error('[Update Document Status Action Error]:', err);
    const message =
      err instanceof Error ? err.message : STORAGE_COPY.ar.errors.statusUpdateFailed;
    return { success: false, error: message };
  }
}

/**
 * Server Action: Staff Reassign Document Category
 */
export async function updateDocumentCategoryAction(
  documentId: string,
  patientId: string,
  category: DocumentCategory,
  previousCategory?: string
): Promise<ActionResponse> {
  try {
    const staff = await requireStaff(...STORAGE_CONFIG.ACCESS.AUTH_STAFF_ROLES);

    await updateDocumentCategoryService({
      documentId,
      patientId,
      category,
      previousCategory,
      actor: {
        email: staff.email,
        role: staff.staffRole,
      },
    });

    revalidateDocumentPaths(patientId);
    return { success: true };
  } catch (err: unknown) {
    console.error('[Update Document Category Action Error]:', err);
    if (err instanceof StorageUpstreamError) {
      return { success: false, error: mapUploadError(err).message };
    }
    const message =
      err instanceof Error ? err.message : STORAGE_COPY.ar.errors.categoryUpdateFailed;
    return { success: false, error: message };
  }
}
