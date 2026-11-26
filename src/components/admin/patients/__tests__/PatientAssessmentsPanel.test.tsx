import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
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

    const html = renderToString(
      <PatientAssessmentsPanel
        patientId="PAT-2026-00008"
        patientName="cre vira"
        patientPhone={null}
        assessments={[mockAssessment]}
        dispatches={mockDispatches}
        locale="ar"
      />
    );

    expect(html).toContain('سجل التقييمات الإكلينيكية للمريض');
    expect(html).toContain('سجل إرسال روابط التقييم قبل الجلسات');
    expect(html).toContain('HLC-APP-2026-00063');
    expect(html).toContain('تقييم حالة التغذية الأساسي');
    expect(html).toContain('استمارة خارجية');
    expect(html).toContain('بطاقات المؤشرات الحيوية');
    expect(html).toContain('جدول البيانات الطبي (EMR)');
    expect(html).toContain('مسار الرحلة والتحول');
    expect(html).toContain('115');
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
      />
    );

    expect(htmlEn).toContain('Archive');
    expect(htmlEn).toContain('Restore');
  });
});
