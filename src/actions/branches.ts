'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import {
  getClinicDefaults,
  updateClinicDefaults,
  type ClinicBranch,
} from '@/modules/admin/clinic-settings';
import {
  SaveClinicBranchPayloadSchema,
  type SaveClinicBranchPayload,
  type SaveClinicBranchResponse,
  DeleteClinicBranchPayloadSchema,
  type DeleteClinicBranchPayload,
  type DeleteClinicBranchResponse,
  type SetActiveBranchResponse,
} from '../../specs/075-multi-branch-clinic-settings/contracts/branch-settings.contract';
import { SETTINGS_COPY } from '@/copy/settings';

const ACTIVE_BRANCH_COOKIE = 'nutrishift_active_branch_id';

/**
 * Server Action: Save or Update a Physical Clinic Branch
 */
export async function saveClinicBranchAction(
  payload: SaveClinicBranchPayload
): Promise<SaveClinicBranchResponse> {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);

  try {
    const parsed = SaveClinicBranchPayloadSchema.safeParse(payload);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues.map((i) => i.message).join(', '),
      };
    }

    const currentDefaults = await getClinicDefaults();
    const branches = currentDefaults.branches || [];

    const branchData = parsed.data;
    const branchId = branchData.id || `br_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    const formattedBranch: ClinicBranch = {
      ...branchData,
      id: branchId,
      code: branchData.code.toUpperCase(),
      nameAr: branchData.nameAr.trim(),
      nameEn: branchData.nameEn.trim(),
      addressStreet: branchData.addressStreet.trim(),
      city: branchData.city.trim(),
      phone: branchData.phone.trim(),
      whatsapp: branchData.whatsapp?.trim() || undefined,
      workingHoursStart: branchData.workingHoursStart || '09:00',
      workingHoursEnd: branchData.workingHoursEnd || '21:00',
      workingDays: branchData.workingDays || [0, 1, 2, 3, 4],
      examinationRooms: branchData.examinationRooms || [],
      costCenter: branchData.costCenter || undefined,
      isPrimary: Boolean(branchData.isPrimary),
      isActive: Boolean(branchData.isActive ?? true),
    };

    let updatedBranches: ClinicBranch[];

    // If marked as primary, demote any other primary branches
    if (formattedBranch.isPrimary) {
      updatedBranches = branches.map((b) => ({
        ...b,
        isPrimary: b.id === branchId,
      }));
    } else {
      updatedBranches = [...branches];
    }

    const existingIndex = updatedBranches.findIndex((b) => b.id === branchId);
    if (existingIndex >= 0) {
      updatedBranches[existingIndex] = formattedBranch;
    } else {
      // If this is the very first branch, force isPrimary to true
      if (updatedBranches.length === 0) {
        formattedBranch.isPrimary = true;
      }
      updatedBranches.push(formattedBranch);
    }

    await updateClinicDefaults(
      { branches: updatedBranches },
      { email: staff.email, role: staff.staffRole }
    );

    revalidatePath('/admin/settings/branches');
    revalidatePath('/admin/settings/general');
    revalidatePath('/admin/settings');

    return {
      success: true,
      branch: formattedBranch,
    };
  } catch (err: unknown) {
    console.error('[saveClinicBranchAction Error]:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : SETTINGS_COPY.saveError,
    };
  }
}

/**
 * Server Action: Delete a Clinic Branch
 */
export async function deleteClinicBranchAction(
  payload: DeleteClinicBranchPayload
): Promise<DeleteClinicBranchResponse> {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);

  try {
    const parsed = DeleteClinicBranchPayloadSchema.safeParse(payload);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues.map((i) => i.message).join(', '),
      };
    }

    const currentDefaults = await getClinicDefaults();
    const branches = currentDefaults.branches || [];

    const targetBranch = branches.find((b) => b.id === parsed.data.branchId);
    if (!targetBranch) {
      return { success: false, error: 'الفرع غير موجود.' };
    }

    if (targetBranch.isPrimary) {
      return {
        success: false,
        error: SETTINGS_COPY.branches.alerts.cannotDeletePrimary,
      };
    }

    const filteredBranches = branches.filter((b) => b.id !== parsed.data.branchId);

    await updateClinicDefaults(
      { branches: filteredBranches },
      { email: staff.email, role: staff.staffRole }
    );

    revalidatePath('/admin/settings/branches');
    revalidatePath('/admin/settings/general');
    revalidatePath('/admin/settings');

    return { success: true };
  } catch (err: unknown) {
    console.error('[deleteClinicBranchAction Error]:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : SETTINGS_COPY.saveError,
    };
  }
}

/**
 * Server Action: Set Active Operating Branch in Session Cookie
 */
export async function setActiveBranchAction(
  branchId: string
): Promise<SetActiveBranchResponse> {
  try {
    if (!branchId || typeof branchId !== 'string') {
      return { success: false, error: 'معرف الفرع مطلوب.' };
    }

    const cookieStore = await cookies();
    cookieStore.set(ACTIVE_BRANCH_COOKIE, branchId, {
      path: '/',
      maxAge: 60 * 60 * 24 * 30, // 30 days
      sameSite: 'lax',
    });

    revalidatePath('/admin');

    return {
      success: true,
      activeBranchId: branchId,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل تغيير الفرع النشط.',
    };
  }
}
