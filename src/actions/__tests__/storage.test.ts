import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn(),
  updateDocumentCategoryService: vi.fn(),
  updateDocumentStatusService: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: mocks.requireStaff,
}));

vi.mock('@/modules/storage/application/document-category.service', () => ({
  updateDocumentCategoryService: mocks.updateDocumentCategoryService,
}));

vi.mock('@/modules/storage/application/document-status.service', () => ({
  updateDocumentStatusService: mocks.updateDocumentStatusService,
}));

import { updateDocumentCategoryAction, updateDocumentStatusAction } from '../storage';

describe('Storage Server Actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireStaff.mockResolvedValue({
      email: 'dietitian@nutrishift.com',
      staffRole: 'dietitian',
      role: 'dietitian',
    });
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
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/documents');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/patients/PAT-2026-000009');
  });

  it('updateDocumentCategoryAction surfaces errors loudly without throwing', async () => {
    mocks.updateDocumentCategoryService.mockRejectedValueOnce(new Error('File "FILE-10" not found.'));

    const res = await updateDocumentCategoryAction('FILE-10', 'PAT-2026-000009', 'Diet Plan');

    expect(res).toEqual({ success: false, error: 'File "FILE-10" not found.' });
  });

  it('updateDocumentStatusAction enforces staff role and revalidates patient route', async () => {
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
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/patients/PAT-2026-000009');
  });
});
