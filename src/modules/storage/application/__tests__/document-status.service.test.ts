import { describe, it, expect, vi, beforeEach } from 'vitest';
import { erpnext } from '@/lib/erpnext/client';
import { logAudit } from '@/lib/audit/logger';
import { dispatchDietPlanNotification } from '../diet-plan-notification.helper';
import { fetchStoredFileMetadata } from '../file-access-policy';
import { updateDocumentStatusService } from '../document-status.service';

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
}));

vi.mock('@/lib/erpnext/client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/erpnext/client')>('@/lib/erpnext/client');
  return {
    ...actual,
    erpnext: {
      put: vi.fn(),
    },
  };
});

vi.mock('@/lib/audit/logger', () => ({
  logAudit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../diet-plan-notification.helper', () => ({
  dispatchDietPlanNotification: vi.fn().mockResolvedValue(true),
}));

vi.mock('../file-access-policy', () => ({
  fetchStoredFileMetadata: vi.fn(),
}));

describe('updateDocumentStatusService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(erpnext.put).mockResolvedValue({ name: 'FILE-1' });
  });

  it('dispatches diet plan notification only when approved file belongs to Diet Plan category', async () => {
    vi.mocked(fetchStoredFileMetadata).mockResolvedValueOnce({
      name: 'FILE-1',
      file_name: 'week1.pdf',
      file_url: '/private/files/week1.pdf',
      file_category: 'Diet Plan',
      custom_allow_download: 0,
    });

    await updateDocumentStatusService({
      documentId: 'FILE-1',
      patientId: 'PAT-001',
      status: 'approved',
      actor: { email: 'dietitian@nutrishift.com', role: 'dietitian' },
    });

    expect(fetchStoredFileMetadata).toHaveBeenCalledWith('FILE-1', 0);
    expect(dispatchDietPlanNotification).toHaveBeenCalledWith('PAT-001', undefined);
    expect(logAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'document.approve', targetId: 'FILE-1' })
    );
  });

  it('does NOT dispatch diet plan notification when approving a Lab Test / InBody or Radiology document', async () => {
    vi.mocked(fetchStoredFileMetadata).mockResolvedValueOnce({
      name: 'FILE-2',
      file_name: 'cbc.pdf',
      file_url: '/private/files/cbc.pdf',
      file_category: 'Lab Test / InBody',
      custom_allow_download: 0,
    });

    await updateDocumentStatusService({
      documentId: 'FILE-2',
      patientId: 'PAT-001',
      status: 'approved',
      actor: { email: 'admin@nutrishift.com', role: 'admin' },
    });

    expect(dispatchDietPlanNotification).not.toHaveBeenCalled();
    expect(logAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'document.approve', targetId: 'FILE-2' })
    );
  });

  it('does NOT dispatch diet plan notification when rejecting a Diet Plan document', async () => {
    vi.mocked(fetchStoredFileMetadata).mockResolvedValueOnce({
      name: 'FILE-3',
      file_name: 'week1.pdf',
      file_url: '/private/files/week1.pdf',
      file_category: 'Diet Plan',
      custom_allow_download: 0,
    });

    await updateDocumentStatusService({
      documentId: 'FILE-3',
      patientId: 'PAT-001',
      status: 'rejected',
      actor: { email: 'dietitian@nutrishift.com', role: 'dietitian' },
    });

    expect(dispatchDietPlanNotification).not.toHaveBeenCalled();
    expect(logAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'document.reject', targetId: 'FILE-3' })
    );
  });
});
