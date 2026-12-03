import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children, dir }: { children: React.ReactNode; dir?: string }) => (
    <div data-testid="dropdown-root" dir={dir}>
      {children}
    </div>
  ),
  DropdownMenuTrigger: ({ children }: { children: React.ReactNode; asChild?: boolean }) => children,
  DropdownMenuContent: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => (
    <div role="menu" data-testid="assessment-more-actions-menu" className={className}>
      {children}
    </div>
  ),
  DropdownMenuItem: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
    asChild?: boolean;
  }) => (
    <div role="menuitem" className={className}>
      {children}
    </div>
  ),
}));

import { AssessmentAppointmentBadge } from '../AssessmentAppointmentBadge';
import { AssessmentAnswersAccordion } from '../AssessmentAnswersAccordion';
import { AssessmentCollectiveColumns } from '../AssessmentCollectiveColumns';
import { AssessmentEntryCard } from '../AssessmentEntryCard';
import { AssessmentPaginationBar } from '../AssessmentPaginationBar';
import { calculateAssessmentTrajectories } from '../assessment-view-helpers';
import type { PatientAssessmentLedgerEntry } from '@/modules/assessments/domain/assessment.types';

function createBaseEntry(): PatientAssessmentLedgerEntry {
  return {
    id: 'entry-1',
    externalSubmissionId: 'sub-1',
    formId: 'evu5SnvQzaus',
    appointmentId: 'HLC-APP-2026-00044',
    dispatchId: null,
    patientId: 'PAT-2026-00009',
    patientNameSubmitted: 'Patient Nine',
    patientPhoneSubmitted: '01011111111',
    patientEmailSubmitted: null,
    status: 'Submitted',
    modality: 'online-care',
    assessmentType: 'intake',
    identityTier: 'RESOLVED_EXACT_CODE',
    conflictReason: null,
    warnings: [],
    vitals: { weightKg: 82, heightCm: 170, bmi: 28.4 },
    clinicalFlags: {
      hasChronicDiseases: false,
      hasMedications: false,
      hasAllergies: false,
      isPregnantOrLactating: false,
    },
    sections: { dietaryHabits: { mealsPerDay: 3 } },
    rawUnmappedQuestions: [],
    syncStatus: {
      mariadb: { status: 'synced' },
      erpnext_assessment: { status: 'pending' },
      erpnext_vitals: { status: 'pending' },
    },
    erpnextAssessmentName: null,
    erpnextVitalsName: null,
    staffNotes: null,
    reviewedBy: null,
    reviewedAt: null,
    version: 1,
    submittedAt: '2026-12-01 20:42:04',
    createdAt: '2026-12-01 20:42:04',
    updatedAt: '2026-12-01 20:42:04',
  };
}

describe('Shared Assessment Widgets', () => {
  describe('AssessmentAppointmentBadge', () => {
    it('renders full linked appointment details in Arabic', () => {
      const html = renderToString(
        <AssessmentAppointmentBadge
          appointmentId="HLC-APP-2026-00044"
          linkedAppointment={{
            id: 'HLC-APP-2026-00044',
            date: '2026-12-01',
            time: '19:30:00',
            appointmentType: 'متابعة أونلاين',
            practitionerName: 'د. نيرة طارق',
            status: 'Scheduled',
          }}
          locale="ar"
        />
      );

      expect(html).toContain('الموعد المرتبط');
      expect(html).toContain('HLC-APP-2026-00044');
      expect(html).toContain('01/12/2026');
      expect(html).toContain('متابعة أونلاين');
      expect(html).toContain('د. نيرة طارق');
      expect(html).toContain('مجدول');
    });

    it('renders explicit unlinked notice when appointmentId is null and missing-details notice when appointment object is absent', () => {
      const unlinkedHtml = renderToString(
        <AssessmentAppointmentBadge appointmentId={null} linkedAppointment={null} locale="en" />
      );
      expect(unlinkedHtml).toContain('Unscheduled / Direct link submission');

      const missingHtml = renderToString(
        <AssessmentAppointmentBadge
          appointmentId="HLC-APP-MISSING"
          linkedAppointment={null}
          locale="en"
        />
      );
      expect(missingHtml).toContain('HLC-APP-MISSING');
      expect(missingHtml).toContain('details unavailable');
    });
  });

  describe('AssessmentAnswersAccordion', () => {
    it('renders DynamicFormSchemaRenderer answers summary when expanded', () => {
      const [enriched] = calculateAssessmentTrajectories([createBaseEntry()], 'ar');
      const html = renderToString(
        <AssessmentAnswersAccordion entry={enriched} locale="ar" />
      );

      expect(html).toContain('ملخص إجابات الاستمارة');
    });
  });

  describe('AssessmentPaginationBar', () => {
    it('renders default 6 / page selector options (6, 12, 24, 50) and range summary', () => {
      const html = renderToString(
        <AssessmentPaginationBar
          currentPage={1}
          totalPages={3}
          pageSize={6}
          totalItems={15}
          startIndex={1}
          endIndex={6}
          onPageChange={vi.fn()}
          onPageSizeChange={vi.fn()}
          locale="ar"
        />
      );

      expect(html).toContain('عرض 1–6 من إجمالي 15');
      expect(html).toContain('صفحة 1 من 3');
      expect(html).toContain('6 / صفحة');
      expect(html).toContain('12 / صفحة');
      expect(html).toContain('24 / صفحة');
      expect(html).toContain('50 / صفحة');
      expect(html).toContain('<option value="6" selected=""');
    });

    it('renders English pagination labels cleanly', () => {
      const html = renderToString(
        <AssessmentPaginationBar
          currentPage={2}
          totalPages={2}
          pageSize={6}
          totalItems={10}
          startIndex={7}
          endIndex={10}
          onPageChange={vi.fn()}
          onPageSizeChange={vi.fn()}
          locale="en"
        />
      );

      expect(html).toContain('Showing 7–10 of 10');
      expect(html).toContain('Page 2 of 2');
      expect(html).toContain('Previous');
      expect(html).toContain('Next');
    });
  });

  describe('AssessmentCollectiveColumns', () => {
    it('renders full-width collective Cons and Suggested Actions blocks across analyzed sections', () => {
      const base = createBaseEntry();
      const [enriched] = calculateAssessmentTrajectories(
        [
          {
            ...base,
            sections: {
              aiAnalysisMeta: {
                priorityActions: ['متابعة قياس السكر الصائم'],
              },
              sectionAiAnalysis: {
                symptoms_overview: {
                  sectionId: 'symptoms_overview',
                  pros: [],
                  cons: [{ textAr: 'إجهاد مستمر بعد الوجبات', fieldIds: [] }],
                  suggestedActions: [{ textAr: 'تقليل السكريات المضافة', fieldIds: [] }],
                  highlights: [],
                  recommendations: [],
                  matchedFields: [],
                },
              },
            },
          },
        ],
        'ar',
        undefined,
        [
          {
            name: 'HLC-APP-2026-00044',
            patient: 'PAT-2026-00009',
            appointment_date: '2026-12-01',
            appointment_time: '19:30:00',
            appointment_type: 'متابعة أونلاين',
            practitioner_name: 'د. نيرة',
            status: 'Closed',
          },
        ]
      );

      const html = renderToString(
        <AssessmentCollectiveColumns entry={enriched} locale="ar" />
      );

      expect(html).toContain('w-full');
      expect(html).toContain('md:grid-cols-2');
      expect(html).toContain('التحديات والسلبيات');
      expect(html).toContain('إجهاد مستمر بعد الوجبات');
      expect(html).toContain('الإجراءات المقترحة');
      expect(html).toContain('متابعة قياس السكر الصائم');
      expect(html).toContain('تقليل السكريات المضافة');
    });

    it('renders pending analysis hint in both full-width blocks when no AI findings exist yet', () => {
      const [enriched] = calculateAssessmentTrajectories(
        [{ ...createBaseEntry(), sections: {} }],
        'en'
      );
      const html = renderToString(
        <AssessmentCollectiveColumns entry={enriched} locale="en" />
      );

      expect(html).toContain('Challenges &amp; Cons');
      expect(html).toContain('Suggested Actions');
      expect(html).toContain('Awaiting automated clinical analysis');
    });
  });

  describe('AssessmentEntryCard', () => {
    it('places time & ID beside form badge, appointment directly below title, and header tabs + actions on same row', () => {
      const base = createBaseEntry();
      const [enriched] = calculateAssessmentTrajectories(
        [
          {
            ...base,
            sections: {
              dietaryHabits: { mealsPerDay: 3 },
              aiAnalysisMeta: { googleDocUrl: 'https://docs.google.com/document/d/CARD-DOC-1/edit' },
              sectionAiAnalysis: {
                symptoms_overview: {
                  sectionId: 'symptoms_overview',
                  pros: [],
                  cons: [{ textAr: 'نقص شرب الماء', fieldIds: [] }],
                  suggestedActions: [{ textAr: 'شرب 2 لتر ماء يومياً', fieldIds: [] }],
                  highlights: [],
                  recommendations: [],
                  matchedFields: [],
                },
              },
            },
          },
        ],
        'ar',
        undefined,
        [
          {
            name: 'HLC-APP-2026-00044',
            patient: 'PAT-2026-00009',
            appointment_date: '2026-12-01',
            appointment_time: '19:30:00',
            appointment_type: 'متابعة أونلاين',
            practitioner_name: 'د. نيرة',
            status: 'Closed',
          },
        ]
      );

      // Default render starts collapsed with visible header + inline timestamp/ID + appointment
      const defaultCollapsedHtml = renderToString(
        <AssessmentEntryCard entry={enriched} locale="ar" onArchiveToggle={vi.fn()} />
      );
      expect(defaultCollapsedHtml).toContain('aria-expanded="false"');
      expect(defaultCollapsedHtml).toContain('aria-label="عرض تفاصيل النموذج"');
      expect(defaultCollapsedHtml).toContain('تقييم حالة التغذية الأساسي');
      expect(defaultCollapsedHtml).toContain('الموعد المرتبط');
      expect(defaultCollapsedHtml).not.toContain('نقص شرب الماء');

      const summaryHtml = renderToString(
        <AssessmentEntryCard
          entry={enriched}
          locale="ar"
          initialCollapsed={false}
          onArchiveToggle={vi.fn()}
        />
      );

      // Tabs in header: Summary selected, Detailed Responses unselected
      expect(summaryHtml).toContain('role="tablist"');
      expect(summaryHtml).toContain('role="tab"');
      expect(summaryHtml).toContain('الملخص الإكلينيكي');
      expect(summaryHtml).toContain('عرض الإجابات');
      expect(summaryHtml).toContain('aria-selected="true"');
      expect(summaryHtml).toContain('aria-selected="false"');

      // Summary tab content shown by default when expanded; answers details not mounted on summary tab
      expect(summaryHtml).toContain('نقص شرب الماء');
      expect(summaryHtml).toContain('شرب 2 لتر ماء يومياً');
      expect(summaryHtml).not.toContain('ملخص إجابات الاستمارة');

      // Title + external badge + time + #id appear before Appointment row, which appears directly under title
      const formBadgePos = summaryHtml.indexOf('استمارة خارجية');
      const shortIdPos = summaryHtml.indexOf('#entry-1');
      const apptPos = summaryHtml.indexOf('الموعد المرتبط');
      const summaryPos = summaryHtml.indexOf('التحديات والسلبيات');
      expect(formBadgePos).toBeGreaterThan(-1);
      expect(shortIdPos).toBeGreaterThan(formBadgePos);
      expect(apptPos).toBeGreaterThan(shortIdPos);
      expect(summaryPos).toBeGreaterThan(apptPos);

      // Detailed Responses tab shows answers content
      const detailsHtml = renderToString(
        <AssessmentEntryCard
          entry={enriched}
          locale="ar"
          defaultTab="details"
          initialCollapsed={false}
          onArchiveToggle={vi.fn()}
        />
      );
      expect(detailsHtml).toContain('ملخص إجابات الاستمارة');
      expect(detailsHtml).not.toContain('نقص شرب الماء');

      // Expanded card header has collapse toggle and 3-dot More Actions dropdown menu
      expect(summaryHtml).toContain('aria-label="طي تفاصيل النموذج"');
      expect(summaryHtml).toContain('aria-label="المزيد من الإجراءات"');
      expect(summaryHtml).toContain('data-testid="assessment-more-actions-menu"');
      expect(summaryHtml).toContain('أرشفة');
      expect(summaryHtml).toMatch(/<a[^>]*href="\/admin\/online-care\/assessments\/entry-1"[^>]*target="_blank"[^>]*rel="noopener noreferrer"[^>]*>.*?عرض المراجعة الكاملة/);
    });
  });
});
