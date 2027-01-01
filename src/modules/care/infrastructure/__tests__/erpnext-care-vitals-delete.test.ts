import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  erpGet: vi.fn(),
  erpPost: vi.fn(),
  erpPut: vi.fn(),
  erpDelete: vi.fn(),
  logAudit: vi.fn(),
}));

vi.mock('@/lib/erpnext/client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/erpnext/client')>(
    '@/lib/erpnext/client'
  );
  return {
    ...actual,
    erpnext: {
      get: mocks.erpGet,
      post: mocks.erpPost,
      put: mocks.erpPut,
      delete: mocks.erpDelete,
    },
  };
});

vi.mock('@/lib/audit/logger', () => ({
  logAudit: mocks.logAudit,
}));

import { ERPNextApiError } from '@/lib/erpnext/client';
import { ERPNextCareGateway } from '../erpnext-care.gateway';
import { mapVitalSignsDoc } from '../../domain/vital-signs-mapper';

const ACTOR = {
  email: 'dr.sara@nutrishift.eg',
  name: 'د. سارة حسام',
  role: 'dietitian',
};

describe('ERPNextCareGateway.deleteQuickVitals & serviceReportId preservation', () => {
  const gateway = new ERPNextCareGateway();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deletes a draft Vital Signs record after ownership/docstatus/modified checks and writes audit log', async () => {
    mocks.erpGet.mockResolvedValueOnce({
      name: 'HLC-VTS-2026-00050',
      patient: 'PAT-2026-00024',
      appointment: 'HLC-APP-2026-00106',
      docstatus: 0,
      modified: '2026-12-29 19:18:41.000000',
      signs_date: '2026-12-29',
    });
    mocks.erpDelete.mockResolvedValueOnce('ok');

    const result = await gateway.deleteQuickVitals(
      {
        vitalSignsId: 'HLC-VTS-2026-00050',
        patientId: 'PAT-2026-00024',
        expectedModified: '2026-12-29 19:18:41.000000',
      },
      ACTOR
    );

    expect(result).toEqual({ appointmentId: 'HLC-APP-2026-00106' });
    expect(mocks.erpDelete).toHaveBeenCalledWith(
      '/api/resource/Vital Signs/HLC-VTS-2026-00050',
      expect.anything(),
      { revalidate: 0 }
    );
    expect(mocks.logAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actor: ACTOR.email,
        actorRole: ACTOR.role,
        action: 'DELETE_VITAL_SIGNS',
        targetId: 'HLC-VTS-2026-00050',
        targetType: 'Vital Signs',
        metadata: expect.objectContaining({
          patientId: 'PAT-2026-00024',
          appointmentId: 'HLC-APP-2026-00106',
        }),
      })
    );
  });

  it('rejects deletion loudly when patient ownership mismatches', async () => {
    mocks.erpGet.mockResolvedValueOnce({
      name: 'HLC-VTS-2026-00050',
      patient: 'PAT-OTHER',
      docstatus: 0,
      signs_date: '2026-12-29',
    });

    await expect(
      gateway.deleteQuickVitals(
        { vitalSignsId: 'HLC-VTS-2026-00050', patientId: 'PAT-2026-00024' },
        ACTOR
      )
    ).rejects.toThrow('لا ينتمي لهذا المريض');
    expect(mocks.erpDelete).not.toHaveBeenCalled();
  });

  it('rejects deletion loudly when record is submitted (docstatus !== 0)', async () => {
    mocks.erpGet.mockResolvedValueOnce({
      name: 'HLC-VTS-2026-00050',
      patient: 'PAT-2026-00024',
      docstatus: 1,
      signs_date: '2026-12-29',
    });

    await expect(
      gateway.deleteQuickVitals(
        { vitalSignsId: 'HLC-VTS-2026-00050', patientId: 'PAT-2026-00024' },
        ACTOR
      )
    ).rejects.toThrow('معتمد أو ملغي');
    expect(mocks.erpDelete).not.toHaveBeenCalled();
  });

  it('rejects deletion loudly on expectedModified conflict', async () => {
    mocks.erpGet.mockResolvedValueOnce({
      name: 'HLC-VTS-2026-00050',
      patient: 'PAT-2026-00024',
      docstatus: 0,
      modified: '2026-12-29 22:00:00.000000',
      signs_date: '2026-12-29',
    });

    await expect(
      gateway.deleteQuickVitals(
        {
          vitalSignsId: 'HLC-VTS-2026-00050',
          patientId: 'PAT-2026-00024',
          expectedModified: '2026-12-29 19:18:41.000000',
        },
        ACTOR
      )
    ).rejects.toThrow('بواسطة مستخدم آخر');
    expect(mocks.erpDelete).not.toHaveBeenCalled();
  });

  it('classifies HTTP 404 on GET as vitalSignsNotFound', async () => {
    mocks.erpGet.mockRejectedValueOnce(
      new ERPNextApiError(404, '/api/resource/Vital Signs/HLC-VTS-404', 'Not Found')
    );

    await expect(
      gateway.deleteQuickVitals(
        { vitalSignsId: 'HLC-VTS-404', patientId: 'PAT-2026-00024' },
        ACTOR
      )
    ).rejects.toThrow('غير موجود أو تم حذفه مسبقاً');
  });

  it('classifies HTTP 417 LinkExistsError on DELETE as vitalSignsLinked', async () => {
    mocks.erpGet.mockResolvedValueOnce({
      name: 'HLC-VTS-2026-00050',
      patient: 'PAT-2026-00024',
      docstatus: 0,
      signs_date: '2026-12-29',
    });
    mocks.erpDelete.mockRejectedValueOnce(
      new ERPNextApiError(
        417,
        '/api/resource/Vital Signs/HLC-VTS-2026-00050',
        'frappe.exceptions.LinkExistsError: Cannot delete because it is linked with Encounter'
      )
    );

    await expect(
      gateway.deleteQuickVitals(
        { vitalSignsId: 'HLC-VTS-2026-00050', patientId: 'PAT-2026-00024' },
        ACTOR
      )
    ).rejects.toThrow('سجلات أخرى مرتبطة');
  });

  it('maps [serviceReportId:...] cleanly and preserves it on update', async () => {
    const mapped = mapVitalSignsDoc({
      name: 'HLC-VTS-2026-00060',
      patient: 'PAT-2026-00024',
      signs_date: '2026-12-30',
      height: 1.72,
      weight: 80,
      vital_signs_note: '[serviceReportId:SR-99] [ocr] Morning scan',
      nutrition_note: '[serviceReportId:SR-99] [ocr] Morning scan',
      docstatus: 0,
    });

    expect(mapped.serviceReportId).toBe('SR-99');
    expect(mapped.source).toBe('inbody_scan');
    expect(mapped.heightCm).toBe(172);
    expect(mapped.notes).toBe('[ocr] Morning scan');

    mocks.erpGet.mockResolvedValueOnce({
      name: 'HLC-VTS-2026-00060',
      patient: 'PAT-2026-00024',
      appointment: null,
      docstatus: 0,
      modified: '2026-12-30 10:00:00.000000',
      signs_date: '2026-12-30',
      vital_signs_note: '[serviceReportId:SR-99] Morning scan',
      nutrition_note: '[serviceReportId:SR-99] Morning scan',
    });
    mocks.erpPut.mockResolvedValueOnce({
      name: 'HLC-VTS-2026-00060',
      patient: 'PAT-2026-00024',
      signs_date: '2026-12-30',
      weight: 79,
      height: 1.72,
      nutrition_note: 'Updated note\n[serviceReportId:SR-99]',
    });

    await gateway.updateQuickVitals(
      {
        vitalSignsId: 'HLC-VTS-2026-00060',
        patientId: 'PAT-2026-00024',
        weightKg: 79,
        heightCm: 172,
        notes: 'Updated note',
      },
      ACTOR
    );

    const [, , putPayload] = mocks.erpPut.mock.calls[0] as [
      string,
      unknown,
      Record<string, unknown>,
    ];
    expect(String(putPayload.nutrition_note)).toContain('[serviceReportId:SR-99]');
  });
});
