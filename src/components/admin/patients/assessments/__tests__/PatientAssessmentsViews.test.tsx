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
import { DynamicFormSchemaRenderer } from '@/components/admin/assessments/dynamic';
import type { AppointmentDoc } from '@/lib/erpnext/types';
import type {
  InternalFormSection,
  PatientAssessmentLedgerEntry,
} from '@/modules/assessments/domain/assessment.types';
import {
  calculateAssessmentTrajectories,
  computeOverallWeightSummary,
} from '../assessment-view-helpers';
import { PatientAssessmentsCardsView } from '../PatientAssessmentsCardsView';
import { PatientAssessmentsJourneyView } from '../PatientAssessmentsJourneyView';
import { PatientAssessmentsLedgerView } from '../PatientAssessmentsLedgerView';

function createMockEntry(overrides: Partial<PatientAssessmentLedgerEntry>): PatientAssessmentLedgerEntry {
  return {
    id: 'entry-uuid-test-1',
    externalSubmissionId: 'sub-test-1',
    formId: 'evu5SnvQzaus',
    appointmentId: 'HLC-APP-001',
    dispatchId: null,
    patientId: 'PAT-001',
    patientNameSubmitted: 'Test Patient',
    patientPhoneSubmitted: '01011111111',
    patientEmailSubmitted: null,
    status: 'Approved',
    modality: 'online-care',
    assessmentType: 'intake',
    identityTier: 'RESOLVED_EXACT_CODE',
    conflictReason: null,
    warnings: [],
    vitals: {
      weightKg: 85.0,
      heightCm: 170,
      bmi: 29.4,
      age: 30,
      gender: 'Female',
    },
    clinicalFlags: {
      hasChronicDiseases: true,
      chronicDiseasesNotes: 'Hypertension',
      hasMedications: false,
      hasAllergies: true,
      allergiesNotes: 'Peanut allergy',
      isPregnantOrLactating: false,
    },
    sections: {
      dietaryHabits: { mealsPerDay: 3, waterLitersPerDay: 2.5 },
    },
    rawUnmappedQuestions: [],
    syncStatus: {
      mariadb: { status: 'synced' },
      erpnext_assessment: { status: 'synced' },
      erpnext_vitals: { status: 'synced' },
    },
    erpnextAssessmentName: 'CLIN-ASM-001',
    erpnextVitalsName: 'VIT-001',
    staffNotes: 'Great adherence to low-sodium diet',
    reviewedBy: 'Dr. Nouran',
    reviewedAt: '2026-11-10T10:00:00Z',
    version: 1,
    submittedAt: '2026-11-09T08:00:00Z',
    createdAt: '2026-11-09T08:00:00Z',
    updatedAt: '2026-11-10T10:00:00Z',
    ...overrides,
  };
}

describe('PatientAssessmentsViews (3 View Modes)', () => {
  const mockEntries = [
    createMockEntry({
      id: 'e1',
      assessmentType: 'intake',
      submittedAt: '2026-10-01T10:00:00Z',
      vitals: { weightKg: 90.0, heightCm: 170, bmi: 31.1 },
      sections: {
        dietaryHabits: { mealsPerDay: 3, waterLitersPerDay: 2.5 },
        sectionAiAnalysis: {
          dietary_habits: {
            sectionId: 'dietary_habits',
            pros: [],
            cons: [{ textAr: 'تخطي وجبة الإفطار بشكل متكرر', fieldIds: [] }],
            suggestedActions: [{ textAr: 'تثبيت وجبة إفطار غنية بالبروتين', fieldIds: [] }],
            highlights: [],
            recommendations: [],
            matchedFields: [],
          },
        },
      },
    }),
    createMockEntry({
      id: 'e2',
      assessmentType: 'monthly_reassessment',
      submittedAt: '2026-11-01T10:00:00Z',
      vitals: { weightKg: 85.0, heightCm: 170, bmi: 29.4 },
      sections: {
        aiAnalysisMeta: {
          priorityActions: ['متابعة قياسات المحيط الأسبوعية'],
        },
        sectionAiAnalysis: {
          symptoms_overview: {
            sectionId: 'symptoms_overview',
            pros: [],
            cons: [{ textAr: 'إجهاد ملحوظ في منتصف اليوم', fieldIds: [] }],
            suggestedActions: [{ textAr: 'زيادة شرب الماء إلى 2.5 لتر', fieldIds: [] }],
            highlights: [],
            recommendations: [],
            matchedFields: [],
          },
        },
      },
    }),
  ];

  const mockAppointments: AppointmentDoc[] = [
    {
      name: 'HLC-APP-001',
      patient: 'PAT-001',
      appointment_date: '2026-11-01',
      appointment_time: '18:00:00',
      appointment_type: 'متابعة أونلاين',
      practitioner_name: 'Dr. Nouran',
      status: 'Closed',
    },
  ];

  it('renders Mode 1: Cards View collapsed by default and displays collective Cons and Suggested Actions when expanded', () => {
    const enriched = calculateAssessmentTrajectories(mockEntries, 'ar', undefined, mockAppointments);
    const defaultHtml = renderToString(
      <PatientAssessmentsCardsView assessments={enriched} locale="ar" />
    );
    expect(defaultHtml).toContain('تقييم حالة التغذية الأساسي');
    expect(defaultHtml).toContain('aria-expanded="false"');
    expect(defaultHtml).not.toContain('تخطي وجبة الإفطار بشكل متكرر');

    const html = renderToString(
      <PatientAssessmentsCardsView assessments={enriched} locale="ar" initialExpandedAll />
    );

    expect(html).toContain('تقييم حالة التغذية الأساسي');
    expect(html).toContain('التحديات والسلبيات');
    expect(html).toContain('الإجراءات المقترحة');
    expect(html).toContain('تخطي وجبة الإفطار بشكل متكرر');
    expect(html).toContain('متابعة قياسات المحيط الأسبوعية');
    expect(html).not.toContain('الوزن الحالي');
    expect(html).not.toContain('مؤشر كتلة الجسم');
    expect(html).not.toContain('الطول المسجل');
    expect(html).toContain('Hypertension');
    expect(html).toContain('Peanut allergy');
    expect(html).toContain('الموعد المرتبط');
    expect(html).toContain('01/11/2026');
  });

  it('renders Mode 2: Ledger Matrix View with dense EMR table columns and appointment info', () => {
    const enriched = calculateAssessmentTrajectories(mockEntries, 'ar', undefined, mockAppointments);
    const html = renderToString(
      <PatientAssessmentsLedgerView assessments={enriched} locale="ar" />
    );

    expect(html).toContain('الاستمارة ونوع التقييم');
    expect(html).toContain('التاريخ والموعد');
    expect(html).toContain('Dr. Nouran');
    expect(html).toContain('متابعة أونلاين');
  });

  it('renders Mode 3: Day-Grouped Vertical Timeline View with default-collapsed days/cards, distinct day header tones, dashed dividers, progress text buttons, and day icon buttons', () => {
    const ref = new Date('2026-12-02T14:00:00+02:00');
    const timelineEntries = [
      createMockEntry({
        id: 'e-intake-old',
        assessmentType: 'intake',
        submittedAt: '2026-10-01 10:00:00',
        vitals: { weightKg: 90.0, heightCm: 170, bmi: 31.1 },
      }),
      createMockEntry({
        id: 'e-reassess',
        assessmentType: 'monthly_reassessment',
        submittedAt: '2026-12-01 20:42:04',
        vitals: { weightKg: 85.0, heightCm: 170, bmi: 29.4 },
        sections: {
          sectionAiAnalysis: {
            dietary_habits: {
              sectionId: 'dietary_habits',
              pros: [],
              cons: [{ textAr: 'ضعف تناول البروتين مساءً', fieldIds: [] }],
              suggestedActions: [{ textAr: 'إضافة مصدر بروتين خفيف بالعشاء', fieldIds: [] }],
              highlights: [],
              recommendations: [],
              matchedFields: [],
            },
          },
        },
      }),
      createMockEntry({
        id: 'e-recall-yest',
        formId: 'nutrishift-food-recall-72h',
        assessmentType: 'food_recall',
        submittedAt: '2026-12-01 20:45:33',
        vitals: { weightKg: null, heightCm: null, bmi: null },
      }),
    ];
    const enriched = calculateAssessmentTrajectories(timelineEntries, 'ar', undefined, mockAppointments);
    const overallSummary = computeOverallWeightSummary(enriched);

    // Default initial render: ALL day groups & form cards collapsed by default
    const defaultHtml = renderToString(
      <PatientAssessmentsJourneyView
        assessments={enriched}
        overallWeightSummary={overallSummary}
        locale="ar"
        referenceDate={ref}
        onArchiveToggle={vi.fn()}
      />
    );

    expect(defaultHtml).toContain('أمس');
    expect(defaultHtml).toContain('01/12/2026');
    expect(defaultHtml).toContain('01/10/2026');
    expect(defaultHtml).toContain('text-sm font-black');
    expect(defaultHtml).toContain('2 نماذج');
    expect(defaultHtml).toContain('-5 كجم إجمالي');
    // Top progress header text buttons
    expect(defaultHtml).toContain('توسيع الكل');
    expect(defaultHtml).toContain('طي الكل');
    // Day header icon buttons
    expect(defaultHtml).toContain('aria-label="توسيع كافة نماذج اليوم"');
    expect(defaultHtml).toContain('aria-label="طي كافة نماذج اليوم"');
    // Rotating distinct day header background tones & dashed vertical line after each day
    expect(defaultHtml).toContain('bg-emerald-50/90');
    expect(defaultHtml).toContain('bg-amber-50/90');
    expect(defaultHtml).toContain('data-testid="timeline-day-dashed-divider"');
    expect(defaultHtml).toContain('border-dashed');
    // Collapsed by default -> cards hidden until expanded
    expect(defaultHtml).toContain('aria-expanded="false"');
    expect(defaultHtml).not.toContain('ضعف تناول البروتين مساءً');

    // Expanding only day 2026-12-01 reveals its collapsed form headers (cards remain collapsed by default)
    const dayOnlyHtml = renderToString(
      <PatientAssessmentsJourneyView
        assessments={enriched}
        overallWeightSummary={overallSummary}
        locale="ar"
        referenceDate={ref}
        initialExpandedDays={['2026-12-01']}
        onArchiveToggle={vi.fn()}
      />
    );
    expect(dayOnlyHtml).toContain('aria-expanded="true"');
    expect(dayOnlyHtml).toContain('الموعد المرتبط');
    expect(dayOnlyHtml).not.toContain('ضعف تناول البروتين مساءً');

    // Expanding all days & forms shows full summary columns, tabs, and actions
    const expandedAllHtml = renderToString(
      <PatientAssessmentsJourneyView
        assessments={enriched}
        overallWeightSummary={overallSummary}
        locale="ar"
        referenceDate={ref}
        initialExpandedAll
        onArchiveToggle={vi.fn()}
      />
    );
    expect(expandedAllHtml).toContain('التحديات والسلبيات');
    expect(expandedAllHtml).toContain('الإجراءات المقترحة');
    expect(expandedAllHtml).toContain('ضعف تناول البروتين مساءً');
    expect(expandedAllHtml).toContain('إضافة مصدر بروتين خفيف بالعشاء');
    expect(expandedAllHtml).not.toContain('مؤشر كتلة الجسم');
    expect(expandedAllHtml).not.toContain('الطول المسجل');
    expect(expandedAllHtml).not.toContain('المشرف الطبي:');
    expect(expandedAllHtml).toContain('الملخص الإكلينيكي');
    expect(expandedAllHtml).toContain('عرض الإجابات');
    expect(expandedAllHtml).toContain('أرشفة');
  });

  it('renders 2 header tabs (Summary default & View Responses) and single Google Docs link in card header', () => {
    const entryWithDoc = createMockEntry({
      id: 'e-doc-1',
      sections: {
        dietaryHabits: { mealsPerDay: 3 },
        aiAnalysisMeta: {
          googleDocUrl: 'https://docs.google.com/document/d/CARD-HEADER-DOC/edit',
        },
      },
    });
    const enriched = calculateAssessmentTrajectories([entryWithDoc], 'ar');
    const html = renderToString(
      <PatientAssessmentsCardsView assessments={enriched} locale="ar" />
    );

    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('الملخص الإكلينيكي');
    expect(html).toContain('عرض الإجابات');
    expect(html).toContain('فتح التقرير في Google Docs');
    expect(
      html.match(/https:\/\/docs\.google\.com\/document\/d\/CARD-HEADER-DOC\/edit/g) ?? []
    ).toHaveLength(1);
  });

  it('renders DynamicFormSchemaRenderer in compact density without repeating Google Docs link per column', () => {
    const sections: readonly InternalFormSection[] = [
      {
        id: 'dietary_habits',
        titleAr: 'العادات الغذائية',
        titleEn: 'Dietary Habits',
        fields: [
          {
            id: 'mealsPerDay',
            labelAr: 'عدد الوجبات',
            labelEn: 'Meals Per Day',
            type: 'number',
            required: false,
          },
        ],
      },
    ];

    const html = renderToString(
      <DynamicFormSchemaRenderer
        sections={sections}
        allSectionsData={{
          dietaryHabits: { mealsPerDay: 3 },
          aiAnalysisMeta: {
            googleDocUrl: 'https://docs.google.com/document/d/SHOULD-NOT-REPEAT/edit',
          },
        }}
        locale="ar"
        density="compact"
      />
    );

    expect(html).toContain('text-xs md:text-sm');
    expect(html).toContain('text-[11px] font-semibold text-slate-600');
    expect(html).not.toContain('text-base md:text-lg');
    expect(html).not.toContain('SHOULD-NOT-REPEAT');
  });
});
