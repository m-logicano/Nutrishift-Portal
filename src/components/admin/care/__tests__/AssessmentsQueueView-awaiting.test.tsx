import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { AssessmentsQueueView } from '../AssessmentsQueueView';
import type { CareAssessmentListItem } from '@/modules/care/domain/care-gateway.interface';

vi.mock('@/lib/i18n/LocaleContext', () => ({
  useSafeLocale: () => ({ locale: 'ar' as const }),
}));

describe('AssessmentsQueueView with Awaiting Filling Support', () => {
  const sampleItems: CareAssessmentListItem[] = [
    {
      name: 'DISP-001',
      id: 'DISP-001',
      assessment_name: 'evu5SnvQzaus',
      assessment_date: '2026-11-14',
      patient: 'PAT-001',
      patientName: 'أحمد سعيد',
      patientPhone: '01012345678',
      customer: null,
      appointment: 'APT-100',
      status: 'Sent_Awaiting',
      weight_kg: null,
      height_cm: null,
      bmi: null,
      isDispatchedAwaiting: true,
      dispatchStatus: 'sent',
      assessmentUrl: 'https://forms.fillout.com/t/evu5SnvQzaus?code=PAT-001',
      formId: 'evu5SnvQzaus',
    },
    {
      name: 'ASSESS-SUBMITTED-01',
      id: 'ASSESS-SUBMITTED-01',
      assessment_name: 'استمارة المتابعة',
      assessment_date: '2026-11-14',
      patient: 'PAT-002',
      patientName: 'مريم علي',
      patientPhone: '01098765432',
      customer: null,
      appointment: 'APT-101',
      status: 'Submitted',
      weight_kg: 72,
      height_cm: 165,
      bmi: 26.4,
      isDispatchedAwaiting: false,
    },
    {
      name: 'ASSESS-APPROVED-01',
      id: 'ASSESS-APPROVED-01',
      assessment_name: 'استمارة المتابعة',
      assessment_date: '2026-11-13',
      patient: 'PAT-003',
      patientName: 'محمود حسن',
      patientPhone: '01122334455',
      customer: null,
      appointment: 'APT-102',
      status: 'Approved',
      weight_kg: 85,
      height_cm: 180,
      bmi: 26.2,
      isDispatchedAwaiting: false,
      reviewedBy: 'doctor@nutrishift.com',
      reviewedAt: '2026-11-13',
    },
  ];

  it('renders "مرسل وبانتظار التعبئة" filter pill with correct counter (1)', () => {
    const html = renderToStaticMarkup(
      <AssessmentsQueueView
        assessments={sampleItems}
        title="استبيانات وفحوصات العيادة"
        subtitle="مراجعة استبيانات وفحوصات مرضى العيادات"
        emptyMessage="لا توجد استبيانات"
        basePath="/admin/clinic-care/assessments"
      />
    );

    expect(html).toContain('مرسل وبانتظار التعبئة');
    expect(html).toContain('(1)');
    expect(html).toContain('تم التعبئة وبانتظار المراجعة');
    expect(html).toContain('معتمد ومكتمل');
  });

  it('renders direct Copy URL, Open Form, and WhatsApp buttons on awaiting rows without review page link', () => {
    const html = renderToStaticMarkup(
      <AssessmentsQueueView
        assessments={[sampleItems[0]]}
        title="استبيانات وفحوصات العيادة"
        subtitle="مراجعة استبيانات وفحوصات مرضى العيادات"
        emptyMessage="لا توجد استبيانات"
        basePath="/admin/clinic-care/assessments"
        activeStatus="Sent_Awaiting"
      />
    );

    // Should render patient details
    expect(html).toContain('أحمد سعيد');
    expect(html).toContain('01012345678');
    expect(html).toContain('APT-100');

    // Should render awaiting badge
    expect(html).toContain('بانتظار التعبئة');

    // Should render action controls
    expect(html).toContain('نسخ الرابط');
    expect(html).toContain('فتح النموذج');
    expect(html).toContain('https://forms.fillout.com/t/evu5SnvQzaus?code=PAT-001');

    // Should NOT render review link for unsubmitted row
    expect(html).not.toContain('/admin/online-care/assessments/DISP-001');
  });

  it('renders "عرض التقييم" on submitted rows and displays reviewer attribution on approved items', () => {
    const html = renderToStaticMarkup(
      <AssessmentsQueueView
        assessments={sampleItems}
        title="استبيانات وفحوصات العيادة"
        subtitle="مراجعة استبيانات وفحوصات مرضى العيادات"
        emptyMessage="لا توجد استبيانات"
        basePath="/admin/clinic-care/assessments"
      />
    );

    // Submitted row has View link
    expect(html).toContain('/admin/online-care/assessments/ASSESS-SUBMITTED-01');
    expect(html).toContain('عرض التقييم');

    // Approved row displays reviewer
    expect(html).toContain('معتمد بواسطة: doctor');
  });

  it('renders "اسم التقييم" column and handles smaller truncated code display and sortable headers', () => {
    const longIdItem: CareAssessmentListItem = {
      name: 'a3b8e192-58cf-4820-9a3b-9a80e15928fc',
      assessment_name: 'Primary Assessment',
      assessment_date: '2026-11-15',
      patient: 'PAT-999',
      patientName: 'سارة خالد',
      status: 'Submitted',
      weight_kg: 68,
      height_cm: 160,
      bmi: 26.6,
    };

    const html = renderToStaticMarkup(
      <AssessmentsQueueView
        assessments={[longIdItem]}
        title="استبيانات وتقييمات مرضى العيادات"
        subtitle="مراجعة بيانات التاريخ الطبي والقياسات"
        emptyMessage="لا توجد استبيانات"
        basePath="/admin/clinic-care/assessments"
      />
    );

    // 1. Assessment Name column header and cell
    expect(html).toContain('اسم التقييم');
    expect(html).toContain('Primary Assessment');

    // 2. Smaller assessment code column with truncation for long UUIDs
    expect(html).toContain('w-28 sm:w-32 max-w-[130px]');
    expect(html).toContain('a3b8e192...');
    expect(html).toContain('title="a3b8e192-58cf-4820-9a3b-9a80e15928fc"');

    // 3. Sortable headers with aria-sort
    expect(html).toContain('aria-sort="none"');
  });
});
