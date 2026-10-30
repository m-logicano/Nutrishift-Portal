import 'server-only';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { logAudit } from '@/lib/audit/logger';
import { sendNotification } from '@/modules/notifications/service';
import { revalidateTag } from 'next/cache';
import { getPatientProfile } from '@/lib/erpnext/services';

export interface VaultDocument {
  id: string;
  fileName: string;
  fileUrl: string;
  fileCategory: string;
  patientId: string;
  patientName?: string;
  status: 'approved' | 'pending_review' | 'rejected';
  creation: string;
}

const FileDocSchema = z.object({
  name: z.string(),
  file_name: z.string(),
  file_url: z.string(),
  file_category: z.string().optional().nullable(),
  attached_to_name: z.string().optional().nullable(),
  attached_to_doctype: z.string().optional().nullable(),
  custom_document_status: z.string().optional().nullable(),
  creation: z.string().optional(),
});

/**
 * Lists clinical and administrative documents in the vault with optional filters.
 */
export async function listVaultDocuments(filters?: {
  patientId?: string;
  category?: string;
  status?: string;
}): Promise<VaultDocument[]> {
  try {
    const queryFilters: (string | number)[][] = [
      ['attached_to_doctype', '=', 'Patient'],
    ];

    if (filters?.patientId) {
      queryFilters.push(['attached_to_name', '=', filters.patientId]);
    }
    if (filters?.category) {
      queryFilters.push(['file_category', '=', filters.category]);
    }

    const files = await erpnext.get<Array<z.infer<typeof FileDocSchema>>>(
      `/api/resource/File?filters=${encodeURIComponent(JSON.stringify(queryFilters))}&fields=["name","file_name","file_url","file_category","attached_to_name","creation"]&order_by=creation desc&limit_page_length=50`,
      z.array(FileDocSchema),
      {
        revalidate: 60,
        tags: ['doctype-file', ...(filters?.patientId ? [`patient-${filters.patientId}`] : [])],
      }
    );

    return (files || []).map((f) => ({
      id: f.name,
      fileName: f.file_name,
      fileUrl: f.file_url,
      fileCategory: f.file_category || 'General Document',
      patientId: f.attached_to_name || '',
      status: (f.custom_document_status as 'approved' | 'pending_review' | 'rejected') || 'approved',
      creation: f.creation || new Date().toISOString(),
    }));
  } catch (err) {
    console.error('[Document Vault] Error listing documents:', err);
    return [];
  }
}

/**
 * Uploads/links a document to a patient in the vault.
 */
export async function uploadVaultDocument(
  data: {
    patientId: string;
    fileName: string;
    fileUrl: string;
    category?: string;
    status?: 'approved' | 'pending_review';
  },
  actor: { email: string; role: string }
): Promise<VaultDocument> {
  const category = data.category || 'Diet Plan';
  const initialStatus = data.status || 'approved';

  const payload = {
    file_name: data.fileName,
    file_url: data.fileUrl,
    file_category: category,
    attached_to_doctype: 'Patient',
    attached_to_name: data.patientId,
    custom_document_status: initialStatus,
    is_private: 0,
  };

  const created = await erpnext.post<{ name: string }>(
    '/api/resource/File',
    z.object({ name: z.string() }),
    payload
  );

  // Invalidate cache
  revalidateTag(`patient-${data.patientId}`, { expire: 0 });
  revalidateTag('doctype-file', { expire: 0 });

  // Log audit
  await logAudit({
    actor: actor.email,
    actorRole: actor.role,
    action: 'document.upload',
    targetType: 'File',
    targetId: created.name,
    metadata: {
      patientId: data.patientId,
      fileName: data.fileName,
      category,
      status: initialStatus,
    },
  });

  // If approved immediately and is a Diet Plan, dispatch notification
  if (initialStatus === 'approved' && category === 'Diet Plan') {
    await dispatchDietPlanNotification(data.patientId);
  }

  return {
    id: created.name,
    fileName: data.fileName,
    fileUrl: data.fileUrl,
    fileCategory: category,
    patientId: data.patientId,
    status: initialStatus,
    creation: new Date().toISOString(),
  };
}

/**
 * Approves a pending document in the vault and notifies the patient.
 */
export async function approveVaultDocument(
  documentId: string,
  patientId: string,
  actor: { email: string; role: string }
): Promise<boolean> {
  try {
    await erpnext.put(
      `/api/resource/File/${encodeURIComponent(documentId)}`,
      z.any(),
      { custom_document_status: 'approved' }
    );

    revalidateTag(`patient-${patientId}`, { expire: 0 });
    revalidateTag('doctype-file', { expire: 0 });

    await logAudit({
      actor: actor.email,
      actorRole: actor.role,
      action: 'document.approve',
      targetType: 'File',
      targetId: documentId,
      metadata: { patientId },
    });

    // Notify patient
    await dispatchDietPlanNotification(patientId);

    return true;
  } catch (err) {
    console.error(`[Document Vault] Error approving document ${documentId}:`, err);
    throw new Error('Failed to approve document.');
  }
}

/**
 * Internal helper to send the diet_plan_ready notification.
 */
async function dispatchDietPlanNotification(patientId: string): Promise<void> {
  try {
    const patient = await getPatientProfile(patientId);
    const targetEmail = patient?.email;

    if (targetEmail) {
      await sendNotification({
        channel: 'email',
        type: 'diet_plan_ready',
        to: targetEmail,
        patientId,
        templateData: {
          patientName: patient.patient_name || 'عزيزي العميل',
        },
      });
    }
  } catch (err) {
    console.warn('[Document Vault] Notification dispatch warning:', err);
  }
}
