import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  erpGet: vi.fn(),
  erpPost: vi.fn(),
  erpPut: vi.fn(),
  logAudit: vi.fn(),
}));

vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: mocks.erpGet,
    post: mocks.erpPost,
    put: mocks.erpPut,
  },
}));

vi.mock('@/lib/audit/logger', () => ({
  logAudit: mocks.logAudit,
}));

import { ERPNextCareGateway } from '../erpnext-care.gateway';

const ACTOR = {
  email: 'dr.sara@nutrishift.eg',
  name: 'د. سارة حسام',
  role: 'dietitian',
};

describe('ERPNextCareGateway.updateQuickVitals', () => {
  const gateway = new ERPNextCareGateway();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('updates existing draft Vital Signs via PUT (never POST) and preserves signs_date, signs_time, appointment, and system markers', async () => {
    mocks.erpGet.mockResolvedValueOnce({
      name: 'HLC-VTS-2026-00039',
      patient: 'PAT-2026-00024',
      appointment: 'HLC-APP-2026-00106',
      docstatus: 0,
      modified: '2026-12-29 19:18:41.000000',
      signs_date: '2026-12-29',
      signs_time: '19:18:41',
      vital_signs_note: 'خصر علوي: 80 | متوسط: 85 | سفلي: 90 سم | ضغط: 120/80 | نبض: 72 | سكر: - | حرارة: - | تصنيف: Overweight',
      nutrition_note: '[modality:online-care] [source:patient_assessment]\nخصر علوي: 80 | متوسط: 85 | سفلي: 90 سم | ضغط: 120/80 | نبض: 72 | سكر: - | حرارة: - | تصنيف: Overweight',
    });

    mocks.erpPut.mockResolvedValueOnce({
      name: 'HLC-VTS-2026-00039',
      patient: 'PAT-2026-00024',
      patient_name: 'سارة أحمد',
      appointment: 'HLC-APP-2026-00106',
      signs_date: '2026-12-29',
      signs_time: '19:18:41',
      weight: 72.5,
      height: 1.65,
      bmi: 26.63,
      upper_waist: 78,
      lower_waist: 88,
      mid_waist: 83,
      waist_to_height_ratio: 0.5,
      bmi_class: 'Overweight',
      body_mass_classification: 'Elevated Visceral Risk',
      bp_systolic: null,
      bp_diastolic: null,
      pulse: '70',
      spo2: 98,
      respiratory_rate: null,
      temperature: null,
      rbs: null,
      vital_signs_note: 'خصر علوي: 78 | متوسط: 83 | سفلي: 88 سم | ضغط: -/- | نبض: 70 | سكر: - | حرارة: - | تصنيف: Overweight',
      nutrition_note: 'خصر علوي: 78 | متوسط: 83 | سفلي: 88 سم | ضغط: -/- | نبض: 70 | سكر: - | حرارة: - | تصنيف: Overweight\n[modality:online-care]\n[source:patient_assessment]',
      owner: 'admin@nutrishift.eg',
      modified: '2026-12-29 20:00:00.000000',
    });

    const result = await gateway.updateQuickVitals(
      {
        vitalSignsId: 'HLC-VTS-2026-00039',
        expectedModified: '2026-12-29 19:18:41.000000',
        patientId: 'PAT-2026-00024',
        weightKg: 72.5,
        heightCm: 165,
        upperWaistCm: 78,
        lowerWaistCm: 88,
        midWaistCm: 83,
        pulse: 70,
        spo2: 98,
      },
      ACTOR
    );

    expect(mocks.erpPost).not.toHaveBeenCalled();
    expect(mocks.erpGet).toHaveBeenCalledWith(
      '/api/resource/Vital Signs/HLC-VTS-2026-00039',
      expect.anything(),
      { revalidate: 0 }
    );
    expect(mocks.erpPut).toHaveBeenCalledTimes(1);

    const [putPath, , putPayload] = mocks.erpPut.mock.calls[0] as [
      string,
      unknown,
      Record<string, unknown>,
    ];
    expect(putPath).toBe('/api/resource/Vital Signs/HLC-VTS-2026-00039');
    expect(putPayload).not.toHaveProperty('signs_date');
    expect(putPayload).not.toHaveProperty('signs_time');
    expect(putPayload).not.toHaveProperty('appointment');
    expect(putPayload.weight).toBe(72.5);
    expect(putPayload.height).toBe(1.65);
    expect(putPayload.bp_systolic).toBeNull();
    expect(putPayload.bp_diastolic).toBeNull();
    expect(putPayload.respiratory_rate).toBeNull();
    expect(putPayload.temperature).toBeNull();
    expect(putPayload.rbs).toBeNull();
    expect(putPayload.spo2).toBe(98);
    expect(String(putPayload.vital_signs_note)).toContain('خصر علوي: 78');
    expect(String(putPayload.nutrition_note)).toContain('[modality:online-care]');
    expect(String(putPayload.nutrition_note)).toContain('[source:patient_assessment]');

    expect(mocks.logAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actor: ACTOR.email,
        actorRole: ACTOR.role,
        action: 'UPDATE_VITAL_SIGNS',
        targetId: 'HLC-VTS-2026-00039',
        targetType: 'Vital Signs',
      })
    );

    expect(result.id).toBe('HLC-VTS-2026-00039');
    expect(result.recordedDate).toBe('2026-12-29');
    expect(result.recordedTime).toBe('19:18:41');
    expect(result.appointmentId).toBe('HLC-APP-2026-00106');
    expect(result.modified).toBe('2026-12-29 20:00:00.000000');
  });

  it('preserves user-authored custom notes on update', async () => {
    mocks.erpGet.mockResolvedValueOnce({
      name: 'HLC-VTS-2026-00040',
      patient: 'PAT-2026-00024',
      appointment: null,
      docstatus: 0,
      modified: '2026-12-29 20:49:30.000000',
      signs_date: '2026-12-29',
      signs_time: '20:49:30',
      vital_signs_note: 'ملاحظة قديمة',
      nutrition_note: 'ملاحظة قديمة',
    });

    mocks.erpPut.mockResolvedValueOnce({
      name: 'HLC-VTS-2026-00040',
      patient: 'PAT-2026-00024',
      appointment: 'HLC-APP-2026-00110',
      signs_date: '2026-12-29',
      signs_time: '20:49:30',
      weight: 80,
      height: 1.6,
      bmi: 31.25,
      vital_signs_note: 'ملاحظة سريرية محدثة',
      nutrition_note: 'ملاحظة سريرية محدثة',
      modified: '2026-12-29 21:00:00.000000',
    });

    await gateway.updateQuickVitals(
      {
        vitalSignsId: 'HLC-VTS-2026-00040',
        patientId: 'PAT-2026-00024',
        appointmentId: 'HLC-APP-2026-00110',
        weightKg: 80,
        heightCm: 160,
        notes: 'ملاحظة سريرية محدثة',
      },
      ACTOR
    );

    const [, , putPayload] = mocks.erpPut.mock.calls[0] as [
      string,
      unknown,
      Record<string, unknown>,
    ];
    expect(putPayload.vital_signs_note).toBe('ملاحظة سريرية محدثة');
    expect(putPayload.appointment).toBe('HLC-APP-2026-00110');
  });

  it('fails loudly when patient ownership does not match', async () => {
    mocks.erpGet.mockResolvedValueOnce({
      name: 'HLC-VTS-2026-00039',
      patient: 'PAT-OTHER',
      appointment: 'HLC-APP-2026-00106',
      docstatus: 0,
      signs_date: '2026-12-29',
    });

    await expect(
      gateway.updateQuickVitals(
        {
          vitalSignsId: 'HLC-VTS-2026-00039',
          patientId: 'PAT-2026-00024',
          weightKg: 75,
          heightCm: 165,
        },
        ACTOR
      )
    ).rejects.toThrow('لا ينتمي لهذا المريض');
    expect(mocks.erpPut).not.toHaveBeenCalled();
  });

  it('fails loudly when Vital Signs record is submitted (docstatus !== 0)', async () => {
    mocks.erpGet.mockResolvedValueOnce({
      name: 'HLC-VTS-2026-00039',
      patient: 'PAT-2026-00024',
      appointment: 'HLC-APP-2026-00106',
      docstatus: 1,
      signs_date: '2026-12-29',
    });

    await expect(
      gateway.updateQuickVitals(
        {
          vitalSignsId: 'HLC-VTS-2026-00039',
          patientId: 'PAT-2026-00024',
          weightKg: 75,
          heightCm: 165,
        },
        ACTOR
      )
    ).rejects.toThrow('معتمد أو ملغي');
    expect(mocks.erpPut).not.toHaveBeenCalled();
  });

  it('fails loudly when expectedModified conflicts with current ERPNext modified timestamp', async () => {
    mocks.erpGet.mockResolvedValueOnce({
      name: 'HLC-VTS-2026-00039',
      patient: 'PAT-2026-00024',
      appointment: 'HLC-APP-2026-00106',
      docstatus: 0,
      modified: '2026-12-29 21:05:00.000000',
      signs_date: '2026-12-29',
    });

    await expect(
      gateway.updateQuickVitals(
        {
          vitalSignsId: 'HLC-VTS-2026-00039',
          expectedModified: '2026-12-29 19:18:41.000000',
          patientId: 'PAT-2026-00024',
          weightKg: 75,
          heightCm: 165,
        },
        ACTOR
      )
    ).rejects.toThrow('بواسطة مستخدم آخر');
    expect(mocks.erpPut).not.toHaveBeenCalled();
  });
});
