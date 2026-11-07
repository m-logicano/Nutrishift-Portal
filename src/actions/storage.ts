'use server';

import { requireStaff } from '@/lib/auth/guards';
import { auth } from '@/auth';
import { uploadDocumentService } from '@/modules/storage/application/upload-document.service';
import { updateDocumentStatusService } from '@/modules/storage/application/document-status.service';
import { DocumentCategory, DocumentLifecycleStatus } from '@/modules/storage/domain/storage.types';
import { STORAGE_COPY } from '@/copy/storage';

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Server Action: Staff Binary File Upload
 */
export async function uploadDocumentAction(formData: FormData): Promise<ActionResponse> {
  try {
    const staff = await requireStaff('admin', 'receptionist', 'dietitian');

    const file = formData.get('file') as File | null;
    const patientId = (formData.get('patientId') as string | null)?.trim();
    const category = (formData.get('category') as DocumentCategory | null) || 'Diet Plan';
    const status = (formData.get('status') as DocumentLifecycleStatus | null) || 'approved';
    const notes = (formData.get('notes') as string | null)?.trim();

    if (!file || !(file instanceof File) || file.size === 0) {
      return { success: false, error: STORAGE_COPY.ar.errors.noFileSelected };
    }

    if (!patientId) {
      return { success: false, error: STORAGE_COPY.ar.errors.patientRequired };
    }

    const arrayBuffer = await file.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    const doc = await uploadDocumentService({
      fileBuffer,
      fileName: file.name,
      patientId,
      category,
      status,
      notes,
      actor: {
        userId: staff.email,
        email: staff.email,
        role: staff.role as 'admin' | 'receptionist' | 'dietitian',
      },
    });

    return { success: true, data: doc };
  } catch (err: unknown) {
    console.error('[Upload Document Action Error]:', err);
    const errorMessage = err instanceof Error ? err.message : STORAGE_COPY.ar.errors.uploadFailed;
    return { success: false, error: errorMessage };
  }
}

/**
 * Server Action: Patient Self-Service File Upload
 */
export async function uploadPatientSelfServiceAction(formData: FormData): Promise<ActionResponse> {
  try {
    const session = await auth();
    const rawUser = session?.user as Record<string, unknown> | undefined;
    const patientId = (rawUser?.patient_id as string) || (rawUser?.patientId as string);

    if (!session || !patientId) {
      return { success: false, error: STORAGE_COPY.ar.errors.unauthorized };
    }

    const file = formData.get('file') as File | null;
    const category = (formData.get('category') as DocumentCategory | null) || 'Lab Test / InBody';
    const notes = (formData.get('notes') as string | null)?.trim();

    if (!file || !(file instanceof File) || file.size === 0) {
      return { success: false, error: STORAGE_COPY.ar.errors.noFileSelected };
    }

    const arrayBuffer = await file.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    const doc = await uploadDocumentService({
      fileBuffer,
      fileName: file.name,
      patientId,
      category,
      status: 'pending_review',
      notes,
      actor: {
        userId: patientId,
        email: session.user?.email || 'patient@portal',
        role: 'patient',
      },
    });

    return { success: true, data: doc };
  } catch (err: unknown) {
    console.error('[Patient Upload Action Error]:', err);
    const errorMessage = err instanceof Error ? err.message : STORAGE_COPY.ar.errors.uploadFailed;
    return { success: false, error: errorMessage };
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
    const staff = await requireStaff('admin', 'receptionist', 'dietitian');

    await updateDocumentStatusService({
      documentId,
      patientId,
      status,
      notes,
      actor: {
        email: staff.email,
        role: staff.role,
      },
    });

    return { success: true };
  } catch (err: unknown) {
    console.error('[Update Document Status Action Error]:', err);
    return { success: false, error: 'Failed to update document status.' };
  }
}
