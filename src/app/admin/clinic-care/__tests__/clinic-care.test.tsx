import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockErpGet = vi.fn();
const mockErpPost = vi.fn();

vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: (...args: unknown[]) => mockErpGet(...args),
    put: vi.fn(),
    post: (...args: unknown[]) => mockErpPost(...args),
  },
}));

vi.mock('@/lib/audit/logger', () => ({
  logAudit: vi.fn(),
}));

vi.mock('@/lib/i18n/LocaleContext', () => ({
  useSafeLocale: () => ({ locale: 'ar' as const }),
}));

import { ERPNextCareGateway } from '@/modules/care/infrastructure/erpnext-care.gateway';
import { UNPROVISIONED_ERPNEXT_QUERY_FIELDS } from '@/modules/care/infrastructure/erpnext-care.schema';
import { CareSessionCard } from '@/components/admin/care/CareSessionCard';
import { ClinicSessionsView } from '@/components/admin/care/ClinicSessionsView';
import { ClinicPlansView } from '@/components/admin/care/ClinicPlansView';
import type { ClinicCareSession } from '@/modules/care/domain/care-session.types';
import type { CareTaskItem } from '@/modules/online-care/contracts/online-care.contract';

function assertNoUnprovisionedQueryFields(calls: unknown[][]) {
  for (const call of calls) {
    const decodedUrl = decodeURIComponent(String(call[0] || ''));
    for (const forbidden of UNPROVISIONED_ERPNEXT_QUERY_FIELDS) {
      expect(decodedUrl).not.toContain(`"${forbidden}"`);
    }
    if (decodedUrl.includes('/api/resource/Patient Assessment')) {
      expect(decodedUrl).not.toContain('"status"');
    }
  }
}

describe('Physical Clinic Care Hub (/admin/clinic-care)', () => {
  let gateway: ERPNextCareGateway;

  beforeEach(() => {
    vi.clearAllMocks();
    gateway = new ERPNextCareGateway();
  });

  it('strictly excludes online/video sessions, resolves Patient phone, and queries only permitted ERPNext fields', async () => {
    mockErpGet
      .mockResolvedValueOnce([
        {
          name: 'APT-ONLINE-01',
          patient: 'PAT-01',
          patient_name: 'عميل أونلاين 1',
          practitioner: 'PRAC-1',
          practitioner_name: 'د. محمود مصطفى',
          appointment_date: '2026-11-11',
          appointment_time: '10:00:00',
          duration: 30,
          status: 'Open',
          add_video_conferencing: 1,
          google_meet_link: 'https://meet.google.com/abc-defg-hij',
        },
        {
          name: 'APT-ONLINE-02',
          patient: 'PAT-02',
          patient_name: 'عميل أونلاين 2',
          practitioner: 'PRAC-1',
          practitioner_name: 'د. محمود مصطفى',
          appointment_date: '2026-11-11',
          appointment_time: '10:30:00',
          duration: 30,
          status: 'Open',
          add_video_conferencing: 0,
          notes: 'جلسة أونلاين | رابط الجلسة: https://meet.google.com/note-link',
        },
        {
          name: 'APT-CLINIC-01',
          patient: 'PAT-03',
          patient_name: 'مريض العيادة 1',
          practitioner: 'PRAC-2',
          practitioner_name: 'د. ندى أحمد',
          appointment_date: '2026-11-11',
          appointment_time: '11:00:00',
          duration: 30,
          status: 'Checked In',
          custom_clinical_status: 'Waiting',
          add_video_conferencing: 0,
          company: 'Nutrishift Maadi',
          service_unit: 'Clinic Room 1 - Clinical Nutrition - NS',
          position_in_queue: 4,
          custom_check_in_timestamp: '10:52',
        },
      ])
      .mockResolvedValueOnce([
        {
          name: 'PAT-03',
          mobile: '01099887766',
          phone: null,
        },
      ]);

    const sessions = await gateway.getSessions({
      date: '2026-11-11',
      modality: 'physical-clinic',
    });

    assertNoUnprovisionedQueryFields(mockErpGet.mock.calls);

    expect(sessions).toHaveLength(1);
    expect(sessions[0].id).toBe('APT-CLINIC-01');
    expect(sessions[0].modality).toBe('physical-clinic');
    expect(sessions[0].patientPhone).toBe('01099887766');
    if (sessions[0].modality === 'physical-clinic') {
      expect(sessions[0].branchName).toBe('Nutrishift Maadi');
      expect(sessions[0].examinationRoom).toBe('Clinic Room 1 - Clinical Nutrition - NS');
      expect(sessions[0].queueSequence).toBe(4);
      expect(sessions[0].status).toBe('waiting');
    }
  });

  it('queries assessments and vitals safely without unpermitted query fields or 0/string type failures', async () => {
    mockErpGet
      .mockResolvedValueOnce([
        {
          name: 'ASSESS-ONLINE-ONLY',
          patient: 'PAT-ONLINE',
          appointment: 'APT-ONLINE-01',
          assessment_datetime: '2026-11-11 10:00:00',
          status: 'Submitted',
        },
        {
          name: 'ASSESS-CLINIC-01',
          patient: 'PAT-CLINIC',
          appointment: 'APT-CLINIC-01',
          assessment_datetime: '2026-11-11 11:15:00',
          status: 'Submitted',
        },
      ])
      .mockResolvedValueOnce([
        {
          name: 'APT-ONLINE-01',
          patient: 'PAT-ONLINE',
          add_video_conferencing: 1,
        },
        {
          name: 'APT-CLINIC-01',
          patient: 'PAT-CLINIC',
          add_video_conferencing: 0,
        },
      ])
      .mockResolvedValueOnce([
        {
          name: 'HLC-VTS-2026-00010',
          patient: 'PAT-CLINIC',
          patient_name: 'مريض العيادة',
          signs_date: '2026-11-11',
          weight: 84,
          height: 0,
          bmi: 0,
          bp_systolic: '125',
          bp_diastolic: '82',
          vital_signs_note: 'ملاحظة فحص',
          nutrition_note: 'ملاحظة فحص\n[inbody:https://cdn.nutri-shift.com/inbody/scan1.pdf]',
        },
      ]);

    const assessments = await gateway.getFilteredAssessments('physical-clinic');
    const vitals = await gateway.getVitalsLedger({ patientId: 'PAT-CLINIC' });

    assertNoUnprovisionedQueryFields(mockErpGet.mock.calls);

    expect(assessments).toHaveLength(1);
    expect(assessments[0].name).toBe('ASSESS-CLINIC-01');
    expect(assessments[0].assessment_date).toBe('2026-11-11');

    expect(vitals).toHaveLength(1);
    expect(vitals[0].heightCm).toBeNull();
    expect(vitals[0].bmi).toBeNull();
    expect(vitals[0].bpSystolic).toBe(125);
    expect(vitals[0].bpDiastolic).toBe(82);
    expect(vitals[0].inbodyAttachmentUrl).toBe('https://cdn.nutri-shift.com/inbody/scan1.pdf');
  });

  it('renders physical-clinic session card with branch and queue metadata and without video links', () => {
    const clinicSession: ClinicCareSession = {
      id: 'APT-CLINIC-99',
      patientId: 'PAT-99',
      patientName: 'كريم عبد الله',
      patientPhone: '01012345678',
      practitionerId: 'PRAC-2',
      practitionerName: 'د. ندى أحمد',
      appointmentDate: '2026-11-11',
      slotStartTime: '14:00',
      durationMinutes: 30,
      status: 'waiting',
      modality: 'physical-clinic',
      branchId: 'فرع المهندسين',
      branchName: 'فرع المهندسين',
      examinationRoom: 'غرفة 2',
      queueSequence: 7,
      checkInTimestamp: '13:45',
    };

    const cardHtml = renderToStaticMarkup(
      <CareSessionCard session={clinicSession} />
    );

    expect(cardHtml).toContain('كريم عبد الله');
    expect(cardHtml).toContain('فرع المهندسين');
    expect(cardHtml).toContain('#7');
    expect(cardHtml).toContain('غرفة 2');
    expect(cardHtml).toContain('مناداة المريض للعيادة');
    expect(cardHtml).not.toContain('الانضمام لمكالمة الفيديو');
    expect(cardHtml).not.toContain('meet.google.com');

    expect(typeof ClinicSessionsView).toBe('function');
  });

  it('returns empty pendingAssessments on getCareTaskboard for physical-clinic modality without querying assessments', async () => {
    const taskboard = await gateway.getCareTaskboard('physical-clinic');

    expect(taskboard.pendingAssessments).toEqual([]);
    expect(taskboard.mealPlansDue).toEqual([]);
    expect(taskboard.weeklyCheckinsDue).toEqual([]);
    expect(mockErpGet).not.toHaveBeenCalled();
  });

  it('renders ClinicPlansView empty state without online subscription tiers or pending assessment sections', () => {
    const html = renderToStaticMarkup(<ClinicPlansView initialPlans={[]} />);

    expect(html).toContain('الخطط الغذائية لمرضى العيادات');
    expect(html).toContain('جميع خطط مرضى العيادات محدثة ومسلمة');
    expect(html).toContain('تصفية حسب الأولوية');
    expect(html).not.toContain('استبيانات بانتظار التدقيق');
    expect(html).not.toContain('تصفية حسب الباقة');
    expect(html).not.toContain('باقة الأساس');
    expect(html).not.toContain('الرعاية الشاملة');
    expect(html).not.toContain('المتابعة المكثفة');
    expect(html).not.toContain('النخبة VIP');
  });

  it('renders in-clinic nutrition plan tasks without online subscription tier badges', () => {
    const clinicPlanTask: CareTaskItem = {
      taskId: 'TASK-CLN-01',
      patientId: 'PAT-CLN-10',
      patientName: 'أحمد محمود مصطفى',
      patientPhone: '01011223344',
      tier: 'comprehensive',
      taskType: 'meal_plan_due',
      dueDate: '2026-11-20',
      priority: 'urgent',
      status: 'pending',
    };

    const html = renderToStaticMarkup(<ClinicPlansView initialPlans={[clinicPlanTask]} />);

    expect(html).toContain('أحمد محمود مصطفى');
    expect(html).toContain('01011223344');
    expect(html).toContain('تسليم الخطة الغذائية');
    expect(html).toContain('عاجل جداً');
    expect(html).not.toContain('الرعاية الشاملة');
    expect(html).not.toContain('باقة الأساس');
    expect(html).not.toContain('استبيانات بانتظار التدقيق');
  });
});
