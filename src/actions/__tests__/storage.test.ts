import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  requireStaff: vi.fn(),
  uploadDocumentService: vi.fn(),
  updateDocumentCategoryService: vi.fn(),
  updateDocumentStatusService: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
}));

vi.mock('@/auth', () => ({
  auth: mocks.auth,
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: mocks.requireStaff,
}));

vi.mock('@/modules/storage/application/upload-document.service', () => ({
  uploadDocumentService: mocks.uploadDocumentService,
}));

vi.mock('@/modules/storage/application/document-category.service', () => ({
  updateDocumentCategoryService: mocks.updateDocumentCategoryService,
}));

vi.mock('@/modules/storage/application/document-status.service', () => ({
  updateDocumentStatusService: mocks.updateDocumentStatusService,
}));

import {
  updateDocumentCategoryAction,
  updateDocumentStatusAction,
  uploadPatientSelfServiceAction,
} from '../storage';
import { STORAGE_COPY } from '@/copy/storage';

describe('Storage Server Actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireStaff.mockResolvedValue({
      email: 'dietitian@nutrishift.com',
      staffRole: 'dietitian',
      role: 'dietitian',
    });
    mocks.auth.mockResolvedValue({
      user: {
        email: 'patient@nutrishift.com',
        patientId: 'PAT-SELF-99',
        role: 'patient',
      },
    });
  });

  it('uploadPatientSelfServiceAction rejects unauthenticated callers with localized error', async () => {
    mocks.auth.mockResolvedValueOnce(null);
    const formData = new FormData();
    formData.append('locale', 'en');
    formData.append('file', new File(['%PDF-1.4'], 'lab.pdf', { type: 'application/pdf' }));

    const res = await uploadPatientSelfServiceAction(formData);

    expect(res).toEqual({ success: false, error: STORAGE_COPY.en.errors.unauthorized });
    expect(mocks.uploadDocumentService).not.toHaveBeenCalled();
  });

  it('uploadPatientSelfServiceAction allows Radiology & Scans, forces pending_review, overrides patientId, forwards locale, and revalidates "/"', async () => {
    mocks.uploadDocumentService.mockResolvedValueOnce({
      id: 'FILE-RAD-1',
      fileName: 'Knee MRI.pdf',
      fileCategory: 'Radiology & Scans',
      status: 'pending_review',
    });

    const formData = new FormData();
    formData.append('file', new File(['%PDF-1.4'], 'raw.pdf', { type: 'application/pdf' }));
    formData.append('patientId', 'PAT-OTHER');
    formData.append('category', 'Radiology & Scans');
    formData.append('status', 'approved');
    formData.append('displayName', 'Knee MRI');
    formData.append('locale', 'en');

    const res = await uploadPatientSelfServiceAction(formData);

    expect(res.success).toBe(true);
    expect(mocks.uploadDocumentService).toHaveBeenCalledWith(
      expect.objectContaining({
        patientId: 'PAT-SELF-99',
        category: 'Radiology & Scans',
        status: 'pending_review',
        fileName: 'Knee MRI.pdf',
        locale: 'en',
        actor: {
          userId: 'PAT-SELF-99',
          email: 'patient@nutrishift.com',
          role: 'patient',
        },
      })
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/documents');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/patients/PAT-SELF-99');
  });

  it('uploadPatientSelfServiceAction rejects Diet Plan self-uploads with localized forbidden message', async () => {
    const formData = new FormData();
    formData.append('file', new File(['%PDF-1.4'], 'diet.pdf', { type: 'application/pdf' }));
    formData.append('category', 'Diet Plan');
    formData.append('locale', 'en');

    const res = await uploadPatientSelfServiceAction(formData);

    expect(res).toEqual({ success: false, error: STORAGE_COPY.en.errors.forbidden });
    expect(mocks.uploadDocumentService).not.toHaveBeenCalled();
  });

  it('updateDocumentCategoryAction enforces staff role, calls service, and revalidates paths', async () => {
    mocks.updateDocumentCategoryService.mockResolvedValueOnce(true);

    const res = await updateDocumentCategoryAction(
      'FILE-10',
      'PAT-2026-000009',
      'Lab Test / InBody',
      'General Document'
    );

    expect(res).toEqual({ success: true });
    expect(mocks.requireStaff).toHaveBeenCalledWith(
      'admin',
      'clinic_manager',
      'receptionist',
      'dietitian',
      'nurse',
      'accountant'
    );
    expect(mocks.updateDocumentCategoryService).toHaveBeenCalledWith({
      documentId: 'FILE-10',
      patientId: 'PAT-2026-000009',
      category: 'Lab Test / InBody',
      previousCategory: 'General Document',
      actor: { email: 'dietitian@nutrishift.com', role: 'dietitian' },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/documents');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/patients/PAT-2026-000009');
  });

  it('updateDocumentCategoryAction surfaces errors loudly without throwing', async () => {
    mocks.updateDocumentCategoryService.mockRejectedValueOnce(new Error('File "FILE-10" not found.'));

    const res = await updateDocumentCategoryAction('FILE-10', 'PAT-2026-000009', 'Diet Plan');

    expect(res).toEqual({ success: false, error: 'File "FILE-10" not found.' });
  });

  it('updateDocumentStatusAction enforces staff role and revalidates portal & patient routes', async () => {
    mocks.updateDocumentStatusService.mockResolvedValueOnce(true);

    const res = await updateDocumentStatusAction('FILE-11', 'PAT-2026-000009', 'approved');

    expect(res).toEqual({ success: true });
    expect(mocks.updateDocumentStatusService).toHaveBeenCalledWith({
      documentId: 'FILE-11',
      patientId: 'PAT-2026-000009',
      status: 'approved',
      notes: undefined,
      actor: { email: 'dietitian@nutrishift.com', role: 'dietitian' },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/patients/PAT-2026-000009');
  });
});
