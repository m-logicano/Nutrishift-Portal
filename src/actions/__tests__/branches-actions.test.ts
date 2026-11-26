import { describe, it, expect, vi, beforeEach } from 'vitest';
import { saveClinicBranchAction, deleteClinicBranchAction } from '../branches';
import * as clinicSettingsModule from '@/modules/admin/clinic-settings';
import * as guardsModule from '@/lib/auth/guards';

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn().mockResolvedValue({
    set: vi.fn(),
    get: vi.fn(),
  }),
}));

describe('Branch Server Actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(guardsModule, 'requireStaff').mockResolvedValue({
      userId: 'staff-1',
      email: 'admin@nutrishift.com',
      staffRole: 'admin',
      name: 'System Admin',
      kind: 'staff',
      role: 'admin',
    });
  });

  it('saves a new branch and marks it correctly in clinic defaults', async () => {
    const mockDefaults = {
      branches: [
        {
          id: 'br_main',
          code: 'MDI',
          nameAr: 'المقر الرئيسي',
          nameEn: 'Main HQ',
          isPrimary: true,
          isActive: true,
          phone: '',
          addressStreet: '',
          city: 'Cairo',
          state: 'Cairo',
          googleMapsUrl: '',
          workingDays: [0, 1, 2, 3, 4],
          workingHoursStart: '09:00',
          workingHoursEnd: '21:00',
          examinationRooms: [],
        },
      ],
    };

    vi.spyOn(clinicSettingsModule, 'getClinicDefaults').mockResolvedValue(mockDefaults as never);
    const updateSpy = vi.spyOn(clinicSettingsModule, 'updateClinicDefaults').mockResolvedValue(mockDefaults as never);

    const res = await saveClinicBranchAction({
      code: 'MHD',
      nameAr: 'فرع المهندسين',
      nameEn: 'Mohandessin Branch',
      isPrimary: false,
      isActive: true,
      phone: '+201000000000',
      addressStreet: 'شارع جامعة الدول',
      city: 'الجيزة',
      state: 'الجيزة',
      workingDays: [0, 1, 2, 3, 4],
      workingHoursStart: '10:00',
      workingHoursEnd: '22:00',
      examinationRooms: [],
    });

    expect(res.success).toBe(true);
    expect(res.branch?.code).toBe('MHD');
    expect(updateSpy).toHaveBeenCalledTimes(1);
    const updatedBranchesArg = updateSpy.mock.calls[0][0].branches;
    expect(updatedBranchesArg).toHaveLength(2);
    expect(updatedBranchesArg?.[1].nameAr).toBe('فرع المهندسين');
  });

  it('fails loudly and prevents deleting the primary branch', async () => {
    const mockDefaults = {
      branches: [
        {
          id: 'br_main',
          code: 'MDI',
          nameAr: 'المقر الرئيسي',
          nameEn: 'Main HQ',
          isPrimary: true,
          isActive: true,
          phone: '',
          addressStreet: '',
          city: 'Cairo',
          state: 'Cairo',
          googleMapsUrl: '',
          workingDays: [0, 1, 2, 3, 4],
          workingHoursStart: '09:00',
          workingHoursEnd: '21:00',
          examinationRooms: [],
        },
      ],
    };

    vi.spyOn(clinicSettingsModule, 'getClinicDefaults').mockResolvedValue(mockDefaults as never);

    const res = await deleteClinicBranchAction({
      branchId: 'br_main',
    });

    expect(res.success).toBe(false);
    expect(res.error).toContain('لا يمكن حذف الفرع الرئيسي للمنظومة');
  });
});
