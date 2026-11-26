import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import type { PatientAssessmentLedgerEntry } from '@/modules/assessments/domain/assessment.types';
import { calculateAssessmentTrajectories } from '../assessment-view-helpers';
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
    }),
    createMockEntry({
      id: 'e2',
      assessmentType: 'monthly_reassessment',
      submittedAt: '2026-11-01T10:00:00Z',
      vitals: { weightKg: 85.0, heightCm: 170, bmi: 29.4 },
    }),
  ];

  it('renders Mode 1: Cards View with human-readable form title and delta pills', () => {
    const enriched = calculateAssessmentTrajectories(mockEntries, 'ar');
    const html = renderToString(
      <PatientAssessmentsCardsView assessments={enriched} locale="ar" />
    );

    expect(html).toContain('تقييم حالة التغذية الأساسي');
    expect(html).toContain('85');
    expect(html).toContain('90');
    expect(html).toContain('Hypertension');
    expect(html).toContain('Peanut allergy');
  });

  it('renders Mode 2: Ledger Matrix View with dense EMR table columns', () => {
    const enriched = calculateAssessmentTrajectories(mockEntries, 'ar');
    const html = renderToString(
      <PatientAssessmentsLedgerView assessments={enriched} locale="ar" />
    );

    expect(html).toContain('الاستمارة ونوع التقييم');
    expect(html).toContain('التاريخ والموعد');
    expect(html).toContain('Dr. Nouran');
  });

  it('renders Mode 3: Journey Timeline View with milestones and progress calculation', () => {
    const enriched = calculateAssessmentTrajectories(mockEntries, 'ar');
    const html = renderToString(
      <PatientAssessmentsJourneyView assessments={enriched} locale="ar" />
    );

    expect(html).toContain('المحطة');
    expect(html).toContain('-5 كجم إجمالي');
  });
});
