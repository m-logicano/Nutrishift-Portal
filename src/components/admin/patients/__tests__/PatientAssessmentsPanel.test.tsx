import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';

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

import { PatientAssessmentsPanel } from '../PatientAssessmentsPanel';

describe('PatientAssessmentsPanel', () => {
  it('renders correctly with real patient data from PAT-2026-00008', () => {
    const mockAssessment = {
      id: "89a2a7ab-3213-4f02-9acf-82694f244def",
      externalSubmissionId: "811b1207-d236-4529-84f2-ade3b3d6b37b",
      formId: "evu5SnvQzaus",
      appointmentId: "HLC-APP-2026-00063",
      dispatchId: "127c3f4a-c9c2-43e1-9cba-0157a4b90ca1",
      patientId: "PAT-2026-00008",
      patientNameSubmitted: "cre vira",
      patientPhoneSubmitted: "+201012864466",
      patientEmailSubmitted: "mahmoud.mostafa20132013@yahoo.com",
      status: "Submitted" as const,
      modality: "unassigned" as const,
      assessmentType: "intake" as const,
      identityTier: "RESOLVED_EXACT_CODE",
      conflictReason: null,
      warnings: [],
      vitals: {
        weightKg: 115,
        heightCm: 160,
        bmi: 44.9,
        age: null,
        gender: null,
      },
      clinicalFlags: {
        hasChronicDiseases: true,
        hasMedications: true,
        hasAllergies: false,
        isPregnantOrLactating: false,
      },
      sections: {},
      rawUnmappedQuestions: [],
      syncStatus: {
        mariadb: { status: "synced" as const },
        erpnext_assessment: { status: "pending" as const },
        erpnext_vitals: { status: "pending" as const },
      },
      erpnextAssessmentName: null,
      erpnextVitalsName: "HLC-VTS-2026-00007",
      staffNotes: null,
      reviewedBy: null,
      reviewedAt: null,
      version: 2,
      submittedAt: "2026-11-17 21:36:24",
      createdAt: "2026-11-17 21:36:37",
      updatedAt: "2026-11-18 21:15:45",
    };

    const mockDispatches = [
      {
        id: "ddbb042d-76a0-4495-bff0-ef8429bcb9a1",
        appointmentId: "HLC-APP-2026-00056",
        patientId: "PAT-2026-00008",
        patientName: "cre vira",
        patientPhone: null,
        patientEmail: "crevira1@gmail.com",
        formId: "evu5SnvQzaus",
        assignmentSource: "rule_auto" as const,
        assignmentRuleId: null,
        assignedBy: null,
        assessmentUrl: "https://forms.fillout.com/t/evu5SnvQzaus?code=PAT-2026-00008&appointment=HLC-APP-2026-00056&phone=&name=cre+vira",
        primaryChannel: "whatsapp" as const,
        dispatchStatus: "skipped_no_provider" as const,
        channelResults: {
          whatsapp: {
            status: "skipped_no_destination" as const,
          },
        },
        providerMessageId: null,
        attemptCount: 1,
        lastError: null,
        submittedAssessmentId: null,
        lastDispatchedAt: "2026-11-15T01:32:25.000Z",
        createdAt: "2026-11-15T01:32:25.000Z",
        updatedAt: "2026-11-15T01:32:25.000Z",
      },
      {
        id: "127c3f4a-c9c2-43e1-9cba-0157a4b90ca1",
        appointmentId: "HLC-APP-2026-00063",
        patientId: "PAT-2026-00008",
        patientName: "cre vira",
        patientPhone: null,
        patientEmail: "crevira1@gmail.com",
        formId: "evu5SnvQzaus",
        assignmentSource: "rule_auto" as const,
        assignmentRuleId: null,
        assignedBy: null,
        assessmentUrl: "https://forms.fillout.com/t/evu5SnvQzaus?code=PAT-2026-00008&appointment=HLC-APP-2026-00063&phone=&name=cre+vira",
        primaryChannel: "whatsapp" as const,
        dispatchStatus: "skipped_no_provider" as const,
        channelResults: {
          whatsapp: {
            status: "skipped_no_destination" as const,
          },
        },
        providerMessageId: null,
        attemptCount: 1,
        lastError: null,
        submittedAssessmentId: "89a2a7ab-3213-4f02-9acf-82694f244def",
        lastDispatchedAt: "2026-11-17T21:16:58.000Z",
        createdAt: "2026-11-17T21:16:58.000Z",
        updatedAt: "2026-11-17T21:36:37.000Z",
      },
    ];

    const mockAppointments = [
      {
        name: 'HLC-APP-2026-00063',
        patient: 'PAT-2026-00008',
        appointment_date: '2026-11-17',
        appointment_time: '18:00:00',
        appointment_type: 'كشف عيادة',
        practitioner_name: 'د. نوران',
        status: 'Closed',
      },
    ];

    const defaultCollapsedHtml = renderToString(
      <PatientAssessmentsPanel
        patientId="PAT-2026-00008"
        patientName="cre vira"
        patientPhone={null}
        assessments={[mockAssessment]}
        dispatches={mockDispatches}
        appointments={mockAppointments}
        locale="ar"
      />
    );

    // Top-level section headers are highlighted accordions and start collapsed by default
    expect(defaultCollapsedHtml).toContain('سجل التقييمات الإكلينيكية للمريض');
    expect(defaultCollapsedHtml).toContain('سجل إرسال روابط التقييم قبل الجلسات');
    expect(defaultCollapsedHtml).toContain('bg-gradient-to-r');
    expect(defaultCollapsedHtml).toContain('border-s-4');
    expect(defaultCollapsedHtml).toContain('border-s-indigo-600');
    expect(defaultCollapsedHtml).toContain('border-s-[#1C3B2B]');
    expect(defaultCollapsedHtml).toContain('aria-expanded="false"');
    expect(defaultCollapsedHtml).not.toContain('توسيع الكل');
    expect(defaultCollapsedHtml).not.toContain('HLC-APP-2026-00056');
    expect(defaultCollapsedHtml).not.toContain('التحديات والسلبيات');

    const ledgerOpenTimelineCollapsedHtml = renderToString(
      <PatientAssessmentsPanel
        patientId="PAT-2026-00008"
        patientName="cre vira"
        patientPhone={null}
        assessments={[mockAssessment]}
        dispatches={mockDispatches}
        appointments={mockAppointments}
        locale="ar"
        initialLedgerExpanded
      />
    );

    expect(ledgerOpenTimelineCollapsedHtml).toContain('توسيع الكل');
    expect(ledgerOpenTimelineCollapsedHtml).toContain('طي الكل');
    expect(ledgerOpenTimelineCollapsedHtml).toContain('aria-expanded="false"');
    expect(ledgerOpenTimelineCollapsedHtml).toContain('border-dashed');
    expect(ledgerOpenTimelineCollapsedHtml).not.toContain('التحديات والسلبيات');

    const html = renderToString(
      <PatientAssessmentsPanel
        patientId="PAT-2026-00008"
        patientName="cre vira"
        patientPhone={null}
        assessments={[mockAssessment]}
        dispatches={mockDispatches}
        appointments={mockAppointments}
        locale="ar"
        initialLedgerExpanded
        initialDispatchesExpanded
        initialTimelineExpanded
      />
    );

    expect(html).toContain('سجل التقييمات الإكلينيكية للمريض');
    expect(html).toContain('سجل إرسال روابط التقييم قبل الجلسات');
    expect(html).toContain('HLC-APP-2026-00063');
    expect(html).toContain('17/11/2026');
    expect(html).toContain('كشف عيادة');
    expect(html).toContain('د. نوران');
    expect(html).toContain('تقييم حالة التغذية الأساسي');
    expect(html).toContain('استمارة خارجية');
    expect(html).toContain('بطاقات المؤشرات الحيوية');
    expect(html).toContain('جدول البيانات الطبي (EMR)');
    expect(html).toContain('مسار الرحلة والتحول');
    expect(html).toContain('التحديات والسلبيات');
    expect(html).toContain('الإجراءات المقترحة');
    expect(html).not.toContain('الوزن الحالي');
    expect(html).not.toContain('الطول المسجل');
    expect(html).toContain('6 / صفحة');
    expect(html).toContain('المرتبطة بآخر موعد');
    // Default timeline mode should be selected (bg-[#1C3B2B] on timeline button)
    expect(html).toMatch(/bg-\[#1C3B2B\][^"]*[^>]*>.*?مسار الرحلة والتحول/);
  });

  it('paginates to 6 items per page by default and surfaces appointmentsError loudly', () => {
    const manyAssessments = Array.from({ length: 8 }, (_, idx) => ({
      id: `entry-page-${idx + 1}`,
      externalSubmissionId: `sub-${idx + 1}`,
      formId: 'evu5SnvQzaus',
      appointmentId: 'HLC-APP-2026-00063',
      dispatchId: null,
      patientId: 'PAT-2026-00009',
      patientNameSubmitted: 'Patient Nine',
      patientPhoneSubmitted: null,
      patientEmailSubmitted: null,
      status: 'Submitted' as const,
      modality: 'online-care' as const,
      assessmentType: 'intake' as const,
      identityTier: 'RESOLVED_EXACT_CODE',
      conflictReason: null,
      warnings: [],
      vitals: { weightKg: 80, heightCm: 170, bmi: 27.7, age: null, gender: null },
      clinicalFlags: {
        hasChronicDiseases: false,
        hasMedications: false,
        hasAllergies: false,
        isPregnantOrLactating: false,
      },
      sections: {},
      rawUnmappedQuestions: [],
      syncStatus: {
        mariadb: { status: 'synced' as const },
        erpnext_assessment: { status: 'pending' as const },
        erpnext_vitals: { status: 'pending' as const },
      },
      erpnextAssessmentName: null,
      erpnextVitalsName: null,
      staffNotes: `unique-note-${idx + 1}`,
      reviewedBy: null,
      reviewedAt: null,
      version: 1,
      submittedAt: `2026-11-${String(20 - idx).padStart(2, '0')} 10:00:00`,
      createdAt: `2026-11-${String(20 - idx).padStart(2, '0')} 10:00:00`,
      updatedAt: `2026-11-${String(20 - idx).padStart(2, '0')} 10:00:00`,
    }));

    const html = renderToString(
      <PatientAssessmentsPanel
        patientId="PAT-2026-00009"
        assessments={manyAssessments}
        dispatches={[]}
        appointments={[]}
        appointmentsError="ERPNext timeout"
        locale="ar"
        initialLedgerExpanded
        initialTimelineExpanded
      />
    );

    expect(html).toContain('عرض 1–6 من إجمالي 8');
    expect(html).toContain('صفحة 1 من 2');
    expect(html).toContain('unique-note-1');
    expect(html).toContain('unique-note-6');
    expect(html).not.toContain('unique-note-7');
    expect(html).toContain('تعذر تحميل بيانات المواعيد المرتبطة حالياً');
  });

  it('renders localized empty state when patient has no assessments', () => {
    const html = renderToString(
      <PatientAssessmentsPanel
        patientId="PAT-EMPTY"
        patientName="Empty Patient"
        patientPhone={null}
        assessments={[]}
        dispatches={[]}
        locale="ar"
        initialLedgerExpanded
        initialDispatchesExpanded
      />
    );

    expect(html).toContain('لا توجد استمارات تقييم مسجلة');
    expect(html).toContain('لم يتم إرسال أي روابط تقييم قبل الجلسات لهذا المريض بعد');
  });

  it('renders archive action button for active assessments and restore for archived assessments', () => {
    const activeAssessment = {
      id: "test-active-1",
      externalSubmissionId: "sub-1",
      formId: "evu5SnvQzaus",
      appointmentId: "HLC-APP-2026-00063",
      dispatchId: null,
      patientId: "PAT-2026-00008",
      patientNameSubmitted: "cre vira",
      patientPhoneSubmitted: null,
      patientEmailSubmitted: null,
      status: "Submitted" as const,
      modality: "unassigned" as const,
      assessmentType: "intake" as const,
      identityTier: "RESOLVED_EXACT_CODE",
      conflictReason: null,
      warnings: [],
      vitals: { weightKg: 80, heightCm: 170, bmi: 27.7, age: null, gender: null },
      clinicalFlags: { hasChronicDiseases: false, hasMedications: false, hasAllergies: false, isPregnantOrLactating: false },
      sections: {},
      rawUnmappedQuestions: [],
      syncStatus: { mariadb: { status: "synced" as const }, erpnext_assessment: { status: "pending" as const }, erpnext_vitals: { status: "pending" as const } },
      erpnextAssessmentName: null,
      erpnextVitalsName: null,
      staffNotes: null,
      reviewedBy: null,
      reviewedAt: null,
      version: 1,
      submittedAt: "2026-11-17 20:00:00",
      createdAt: "2026-11-17 20:00:00",
      updatedAt: "2026-11-17 20:00:00",
    };

    const archivedAssessment = {
      ...activeAssessment,
      id: "test-archived-2",
      status: "Archived" as const,
    };

    const htmlAr = renderToString(
      <PatientAssessmentsPanel
        patientId="PAT-2026-00008"
        assessments={[activeAssessment, archivedAssessment]}
        dispatches={[]}
        locale="ar"
        initialLedgerExpanded
        initialTimelineExpanded
      />
    );

    expect(htmlAr).toContain('أرشفة');
    expect(htmlAr).toContain('استعادة');

    const htmlEn = renderToString(
      <PatientAssessmentsPanel
        patientId="PAT-2026-00008"
        assessments={[activeAssessment, archivedAssessment]}
        dispatches={[]}
        locale="en"
        initialLedgerExpanded
        initialTimelineExpanded
      />
    );

    expect(htmlEn).toContain('Archive');
    expect(htmlEn).toContain('Restore');
  });
});
