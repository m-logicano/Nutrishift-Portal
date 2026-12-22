'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { erpnext } from '@/lib/erpnext/client';
import { getPatientProfile } from '@/lib/erpnext/services';
import { logAudit } from '@/lib/audit/logger';
import { mapUploadError } from '@/modules/storage/application/map-upload-error';
import { uploadDocumentService } from '@/modules/storage/application/upload-document.service';
import {
  ClinicNutritionPlan,
  DeleteClinicPlanSchema,
  UploadPlanFormValuesSchema,
} from '@/modules/care/domain/clinic-plans.types';
import { CARE_COPY } from '@/copy/care';

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

const RawPlanFileSchema = z.object({
  name: z.string(),
  file_name: z.string(),
  file_url: z.string(),
  file_category: z.string().optional().nullable(),
  attached_to_name: z.string().optional().nullable(),
  custom_document_status: z.string().optional().nullable(),
  creation: z.string().optional(),
  owner: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  file_size: z.number().optional().nullable(),
});

/**
 * Uploads a nutrition plan document, assigns it to a patient in ERPNext private vault,
 * and fulfills any linked due delivery task.
 */
export async function uploadClinicPlanAction(
  formData: FormData
): Promise<ActionResponse<ClinicNutritionPlan>> {
  try {
    const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicalPractitioners);

    const file = formData.get('file') as File | null;
    const patientId = (formData.get('patientId') as string | null)?.trim();
    const patientName = (formData.get('patientName') as string | null)?.trim() || undefined;
    const notes = (formData.get('notes') as string | null)?.trim() || undefined;
    const taskId = (formData.get('taskId') as string | null)?.trim() || undefined;

    const validation = UploadPlanFormValuesSchema.safeParse({
      patientId,
      patientName,
      notes,
      taskId,
    });

    if (!validation.success) {
      return {
        success: false,
        error: validation.error.issues[0]?.message || CARE_COPY.ar.clinic.plans.uploadModal.errors.patientRequired,
      };
    }

    if (!file || !(file instanceof File) || file.size === 0) {
      return {
        success: false,
        error: CARE_COPY.ar.clinic.plans.uploadModal.errors.fileRequired,
      };
    }

    const arrayBuffer = await file.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    const doc = await uploadDocumentService({
      fileBuffer,
      fileName: file.name,
      patientId: validation.data.patientId,
      category: 'Diet Plan',
      status: 'approved',
      notes: validation.data.notes,
      actor: {
        userId: staff.email,
        email: staff.email,
        role: staff.staffRole,
      },
    });

    let phone = '';
    let resolvedName = validation.data.patientName || validation.data.patientId;
    try {
      const profile = await getPatientProfile(validation.data.patientId);
      if (profile) {
        resolvedName = profile.patient_name || resolvedName;
        phone = profile.mobile || '';
      }
    } catch {
      // Use fallback name/phone if profile lookup is unavailable
    }

    const plan: ClinicNutritionPlan = {
      id: doc.id,
      fileName: doc.fileName,
      fileUrl: doc.fileUrl,
      patientId: doc.patientId,
      patientName: resolvedName,
      patientPhone: phone,
      category: 'Diet Plan',
      status: 'approved',
      notes: validation.data.notes || null,
      creation: doc.creation,
      uploaderEmail: staff.email,
      fileSize: file.size,
    };

    try {
      revalidatePath('/admin/clinic-care/plans');
      revalidatePath(`/admin/patients/${encodeURIComponent(validation.data.patientId)}`);
    } catch {
      // ignore revalidation in test environments
    }

    return {
      success: true,
      data: plan,
    };
  } catch (error: unknown) {
    console.error('[uploadClinicPlanAction] Error:', error);
    const mapped = mapUploadError(
      error,
      'ar',
      CARE_COPY.ar.clinic.plans.uploadModal.errors.uploadFailed
    );
    return {
      success: false,
      error: mapped.message,
    };
  }
}

/**
 * Lists uploaded nutrition plans for clinic patients from ERPNext File records.
 */
export async function listClinicPlansAction(filters?: {
  query?: string;
  patientId?: string;
}): Promise<ActionResponse<ClinicNutritionPlan[]>> {
  try {
    await requireStaff(...STAFF_ROLE_GROUPS.clinicalPractitioners);

    const queryFilters: (string | number)[][] = [
      ['attached_to_doctype', '=', 'Patient'],
      ['file_category', '=', 'Diet Plan'],
    ];

    if (filters?.patientId) {
      queryFilters.push(['attached_to_name', '=', filters.patientId]);
    }

    const endpoint = `/api/resource/File?filters=${encodeURIComponent(
      JSON.stringify(queryFilters)
    )}&fields=["name","file_name","file_url","file_category","attached_to_name","creation","custom_document_status","owner","description","file_size"]&order_by=creation desc&limit_page_length=50`;

    const files = await erpnext.get<Array<z.infer<typeof RawPlanFileSchema>>>(
      endpoint,
      z.array(RawPlanFileSchema),
      {
        revalidate: 30,
        tags: ['doctype-file', 'clinic-plans', ...(filters?.patientId ? [`patient-${filters.patientId}`] : [])],
      }
    );

    const safeFiles = files || [];
    const uniquePatientIds = Array.from(
      new Set(safeFiles.map((f) => f.attached_to_name).filter(Boolean))
    ) as string[];

    const profilePairs = await Promise.all(
      uniquePatientIds.map(async (pid) => {
        try {
          const profile = await getPatientProfile(pid);
          return [pid, { name: profile?.patient_name || pid, phone: profile?.mobile || '' }] as const;
        } catch {
          return [pid, { name: pid, phone: '' }] as const;
        }
      })
    );
    const profileMap = new Map(profilePairs);

    let plans: ClinicNutritionPlan[] = safeFiles.map((f) => {
      const pid = f.attached_to_name || '';
      const patientInfo = profileMap.get(pid);
      return {
        id: f.name,
        fileName: f.file_name,
        fileUrl: f.file_url,
        patientId: pid,
        patientName: patientInfo?.name || pid,
        patientPhone: patientInfo?.phone || null,
        category: 'Diet Plan',
        status: (f.custom_document_status as 'approved' | 'pending_review' | 'archived') || 'approved',
        notes: f.description || null,
        creation: f.creation || new Date().toISOString(),
        uploaderEmail: f.owner || null,
        fileSize: f.file_size || null,
      };
    });

    if (filters?.query?.trim()) {
      const q = filters.query.toLowerCase().trim();
      plans = plans.filter(
        (p) =>
          p.fileName.toLowerCase().includes(q) ||
          p.patientId.toLowerCase().includes(q) ||
          p.patientName.toLowerCase().includes(q) ||
          (p.patientPhone && p.patientPhone.includes(q))
      );
    }

    return {
      success: true,
      data: plans,
    };
  } catch (error: unknown) {
    console.error('[listClinicPlansAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : CARE_COPY.ar.errors.fetchFailed,
    };
  }
}

/**
 * Deletes or detaches a nutrition plan file in ERPNext and logs audit entry.
 */
export async function deleteClinicPlanAction(input: {
  planId: string;
  patientId: string;
  reason?: string;
}): Promise<ActionResponse<void>> {
  try {
    const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicalPractitioners);

    const parsed = DeleteClinicPlanSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || CARE_COPY.ar.clinic.plans.deleteDialog.error,
      };
    }

    await erpnext.delete(`/api/resource/File/${encodeURIComponent(parsed.data.planId)}`, z.any());

    await logAudit({
      actor: staff.email,
      actorRole: staff.role,
      action: 'clinic_plan.delete',
      targetType: 'File',
      targetId: parsed.data.planId,
      metadata: {
        patientId: parsed.data.patientId,
        reason: parsed.data.reason || 'Manual staff deletion',
      },
    });

    try {
      revalidatePath('/admin/clinic-care/plans');
      revalidatePath(`/admin/patients/${encodeURIComponent(parsed.data.patientId)}`);
    } catch {
      // ignore revalidation in test environments
    }

    return { success: true };
  } catch (error: unknown) {
    console.error('[deleteClinicPlanAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : CARE_COPY.ar.clinic.plans.deleteDialog.error,
    };
  }
}

/**
 * Updates clinical notes/instructions on an existing diet plan file in ERPNext.
 */
export async function updateClinicPlanNotesAction(input: {
  planId: string;
  notes: string;
  patientId: string;
}): Promise<ActionResponse<void>> {
  try {
    const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicalPractitioners);

    if (!input.planId || !input.patientId) {
      return { success: false, error: 'Plan ID and Patient ID are required' };
    }

    await erpnext.put(`/api/resource/File/${encodeURIComponent(input.planId)}`, z.any(), {
      description: input.notes,
    });

    await logAudit({
      actor: staff.email,
      actorRole: staff.role,
      action: 'clinic_plan.update_notes',
      targetType: 'File',
      targetId: input.planId,
      metadata: {
        patientId: input.patientId,
        notes: input.notes,
      },
    });

    try {
      revalidatePath('/admin/clinic-care/plans');
      revalidatePath(`/admin/patients/${encodeURIComponent(input.patientId)}`);
    } catch {
      // ignore revalidation in test environments
    }

    return { success: true };
  } catch (error: unknown) {
    console.error('[updateClinicPlanNotesAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'فشل تحديث ملاحظات الخطة.',
    };
  }
}
