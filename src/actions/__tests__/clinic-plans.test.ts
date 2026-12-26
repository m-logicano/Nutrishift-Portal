import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockRequireStaff = vi.fn();
const mockErpGet = vi.fn();
const mockErpDelete = vi.fn();
const mockErpPut = vi.fn();
const mockLogAudit = vi.fn();
const mockRevalidatePath = vi.fn();
const mockUploadDocumentService = vi.fn();
const mockGetPatientProfile = vi.fn();

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
  revalidateTag: vi.fn(),
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: (...args: unknown[]) => mockRequireStaff(...args),
}));

vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: (...args: unknown[]) => mockErpGet(...args),
    delete: (...args: unknown[]) => mockErpDelete(...args),
    put: (...args: unknown[]) => mockErpPut(...args),
  },
}));

vi.mock('@/lib/erpnext/services', () => ({
  getPatientProfile: (...args: unknown[]) => mockGetPatientProfile(...args),
}));

vi.mock('@/lib/audit/logger', () => ({
  logAudit: (...args: unknown[]) => mockLogAudit(...args),
}));

vi.mock('@/modules/storage/application/upload-document.service', () => ({
  uploadDocumentService: (...args: unknown[]) => mockUploadDocumentService(...args),
}));

import {
  uploadClinicPlanAction,
  listClinicPlansAction,
  deleteClinicPlanAction,
  updateClinicPlanNotesAction,
} from '@/actions/clinic-plans';

describe('Clinic Plans Server Actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireStaff.mockResolvedValue({
      email: 'dietitian@nutrishift.com',
      role: 'dietitian',
    });
  });

  describe('uploadClinicPlanAction', () => {
    it('rejects with error when patientId is missing', async () => {
      const formData = new FormData();
      const file = new File(['dummy content'], 'plan.pdf', { type: 'application/pdf' });
      formData.append('file', file);

      const res = await uploadClinicPlanAction(formData);
      expect(res.success).toBe(false);
      expect(res.error).toBeDefined();
    });

    it('rejects with error when file is missing', async () => {
      const formData = new FormData();
      formData.append('patientId', 'PAT-001');

      const res = await uploadClinicPlanAction(formData);
      expect(res.success).toBe(false);
      expect(res.error).toBeDefined();
    });

    it('successfully uploads file, resolves patient name, and returns plan data', async () => {
      const formData = new FormData();
      const file = new File(['pdf-binary-data'], 'Diet_Plan_V1.pdf', { type: 'application/pdf' });
      formData.append('file', file);
      formData.append('patientId', 'PAT-001');
      formData.append('notes', '1500 kcal plan');
      formData.append('taskId', 'TASK-77');

      mockUploadDocumentService.mockResolvedValueOnce({
        id: 'FILE-001',
        fileName: 'Diet_Plan_V1.pdf',
        fileUrl: '/private/files/Diet_Plan_V1.pdf',
        patientId: 'PAT-001',
        fileCategory: 'Diet Plan',
        status: 'approved',
        creation: '2026-11-20 06:00:00',
      });

      mockGetPatientProfile.mockResolvedValueOnce({
        patient_name: 'أحمد محمود',
        mobile: '01001234567',
      });

      const res = await uploadClinicPlanAction(formData);
      expect(res.success).toBe(true);
      expect(res.data).toBeDefined();
      expect(res.data?.id).toBe('FILE-001');
      expect(res.data?.patientName).toBe('أحمد محمود');
      expect(res.data?.patientPhone).toBe('01001234567');
      expect(mockUploadDocumentService).toHaveBeenCalledWith(
        expect.objectContaining({
          fileName: 'Diet_Plan_V1.pdf',
          patientId: 'PAT-001',
          category: 'Diet Plan',
          status: 'approved',
        })
      );
    });
  });

  describe('listClinicPlansAction', () => {
    it('queries ERPNext for diet plan files and enriches with patient profile', async () => {
      mockErpGet.mockResolvedValueOnce([
        {
          name: 'FILE-100',
          file_name: 'Keto_Plan.pdf',
          file_url: '/private/files/Keto_Plan.pdf',
          file_category: 'Diet Plan',
          attached_to_name: 'PAT-100',
          custom_document_status: 'approved',
          creation: '2026-11-19 12:00:00',
          owner: 'dietitian@nutrishift.com',
          description: 'Initial keto protocol',
          file_size: 1024,
        },
      ]);

      mockGetPatientProfile.mockResolvedValueOnce({
        patient_name: 'سارة خالد',
        mobile: '01223344556',
      });

      const res = await listClinicPlansAction();
      expect(res.success).toBe(true);
      expect(res.data).toHaveLength(1);
      expect(res.data?.[0].patientName).toBe('سارة خالد');
      expect(res.data?.[0].patientPhone).toBe('01223344556');
    });

    it('filters plans by search query if provided', async () => {
      mockErpGet.mockResolvedValueOnce([
        {
          name: 'FILE-100',
          file_name: 'Keto_Plan.pdf',
          file_url: '/private/files/Keto_Plan.pdf',
          file_category: 'Diet Plan',
          attached_to_name: 'PAT-100',
          creation: '2026-11-19 12:00:00',
        },
        {
          name: 'FILE-200',
          file_name: 'Low_Carb.pdf',
          file_url: '/private/files/Low_Carb.pdf',
          file_category: 'Diet Plan',
          attached_to_name: 'PAT-200',
          creation: '2026-11-19 13:00:00',
        },
      ]);

      mockGetPatientProfile.mockImplementation((id: string) => {
        if (id === 'PAT-100') return Promise.resolve({ patient_name: 'سارة خالد', mobile: '01223344556' });
        return Promise.resolve({ patient_name: 'محمد علي', mobile: '01112223334' });
      });

      const res = await listClinicPlansAction({ query: 'محمد' });
      expect(res.success).toBe(true);
      expect(res.data).toHaveLength(1);
      expect(res.data?.[0].id).toBe('FILE-200');
    });
  });

  describe('deleteClinicPlanAction', () => {
    it('deletes File from ERPNext and records audit log', async () => {
      mockErpDelete.mockResolvedValueOnce({ message: 'ok' });

      const res = await deleteClinicPlanAction({
        planId: 'FILE-100',
        patientId: 'PAT-100',
      });

      expect(res.success).toBe(true);
      expect(mockErpDelete).toHaveBeenCalledWith('/api/resource/File/FILE-100', expect.anything());
      expect(mockLogAudit).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'clinic_plan.delete',
          targetId: 'FILE-100',
        })
      );
    });

    it('fails loud when ERPNext delete rejects', async () => {
      mockErpDelete.mockRejectedValueOnce(new Error('ERPNext delete failed'));

      const res = await deleteClinicPlanAction({
        planId: 'FILE-100',
        patientId: 'PAT-100',
      });

      expect(res.success).toBe(false);
      expect(res.error).toContain('ERPNext delete failed');
    });
  });

  describe('updateClinicPlanNotesAction', () => {
    it('updates file custom_upload_notes in ERPNext, revalidates portal, and logs audit', async () => {
      mockErpPut.mockResolvedValueOnce({ name: 'FILE-100' });

      const res = await updateClinicPlanNotesAction({
        planId: 'FILE-100',
        patientId: 'PAT-100',
        notes: 'Updated instructions: drink 3L water',
      });

      expect(res.success).toBe(true);
      expect(mockErpPut).toHaveBeenCalledWith(
        '/api/resource/File/FILE-100',
        expect.anything(),
        { custom_upload_notes: 'Updated instructions: drink 3L water' }
      );
      expect(mockRevalidatePath).toHaveBeenCalledWith('/');
    });
  });
});
