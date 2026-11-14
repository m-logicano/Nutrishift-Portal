import 'server-only';
import { erpnext } from '@/lib/erpnext/client';
import { logAudit } from '@/lib/audit/logger';
import { revalidateTag } from 'next/cache';
import { sendNotification } from '@/modules/notifications/service';
import { getPatientProfile } from '@/lib/erpnext/services';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { z } from 'zod';

export interface UpdateDocumentStatusInput {
  tenantId?: string;
  documentId: string;
  patientId: string;
  status: 'approved' | 'rejected';
  notes?: string;
  actor: {
    email: string;
    role: string;
  };
}

export async function updateDocumentStatusService(
  input: UpdateDocumentStatusInput
): Promise<boolean> {
  const { documentId, patientId, status, notes, actor, tenantId } = input;

  try {
    await erpnext.put(
      `/api/resource/File/${encodeURIComponent(documentId)}`,
      z.any(),
      {
        custom_document_status: status,
      }
    );

    try {
      revalidateTag(`patient-${patientId}`, { expire: 0 });
      revalidateTag('doctype-file', { expire: 0 });
    } catch {
      // Ignored outside Next.js request context
    }

    await logAudit({
      actor: actor.email,
      actorRole: actor.role,
      action: status === 'approved' ? 'document.approve' : 'document.reject',
      targetType: 'File',
      targetId: documentId,
      metadata: {
        patientId,
        status,
        notes,
      },
    });

    if (status === 'approved') {
      await dispatchDietPlanNotification(patientId, tenantId);
    }

    return true;
  } catch (err) {
    console.error(`[Document Status Service] Error updating document ${documentId}:`, err);
    throw new Error('Failed to update document status.');
  }
}

async function dispatchDietPlanNotification(
  patientId: string,
  explicitTenantId?: string
): Promise<void> {
  try {
    const patient = await getPatientProfile(patientId);
    const targetEmail = patient?.email;

    if (targetEmail) {
      const tenantId = explicitTenantId?.trim() || getRequiredDefaultTenantId();
      await sendNotification({
        tenantId,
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
    console.warn('[Document Status Service] Notification dispatch warning:', err);
  }
}
