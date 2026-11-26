import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children: React.ReactNode; open: boolean }) =>
    open ? <div>{children}</div> : null,
  DialogContent: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
  DialogFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import type { PatientAssessmentLedgerEntry } from '@/modules/assessments/domain/assessment.types';
import { calculateAssessmentTrajectories } from '../assessment-view-helpers';
import { AssessmentPeekDialog } from '../AssessmentPeekDialog';

describe('AssessmentPeekDialog', () => {
  const mockEntry: PatientAssessmentLedgerEntry = {
    id: 'peek-test-id',
    externalSubmissionId: 'ext-sub-123',
    formId: 'evu5SnvQzaus',
    appointmentId: 'HLC-APP-0099',
    dispatchId: null,
    patientId: 'PAT-0099',
    patientNameSubmitted: 'Sara Test',
    patientPhoneSubmitted: '01011111111',
    patientEmailSubmitted: null,
    status: 'Approved',
    modality: 'online-care',
    assessmentType: 'intake',
    identityTier: 'RESOLVED_EXACT_CODE',
    conflictReason: null,
    warnings: [],
    vitals: {
      weightKg: 82.5,
      heightCm: 165,
      bmi: 30.3,
      age: 28,
      gender: 'Female',
    },
    clinicalFlags: {
      hasChronicDiseases: true,
      chronicDiseasesNotes: 'Asthma',
      hasMedications: false,
      hasAllergies: false,
      isPregnantOrLactating: false,
    },
    sections: {
      dietaryHabits: { waterIntake: '2L' },
    },
    rawUnmappedQuestions: [],
    syncStatus: {
      mariadb: { status: 'synced' },
      erpnext_assessment: { status: 'synced' },
      erpnext_vitals: { status: 'synced' },
    },
    erpnextAssessmentName: 'CLIN-ASM-099',
    erpnextVitalsName: 'VIT-099',
    staffNotes: 'Patient doing great with water intake',
    reviewedBy: 'Dr. Nouran',
    reviewedAt: '2026-11-12T10:00:00Z',
    version: 1,
    submittedAt: '2026-11-12T09:00:00Z',
    createdAt: '2026-11-12T09:00:00Z',
    updatedAt: '2026-11-12T10:00:00Z',
  };

  it('renders modal dialog content when open is true', () => {
    const [enriched] = calculateAssessmentTrajectories([mockEntry], 'ar');
    const html = renderToString(
      <AssessmentPeekDialog
        assessment={enriched}
        open={true}
        onOpenChange={vi.fn()}
        locale="ar"
      />
    );

    expect(html).toContain('تقييم حالة التغذية الأساسي');
    expect(html).toContain('82.5 kg');
    expect(html).toContain('Asthma');
    expect(html).toContain('Dr. Nouran');
    expect(html).toContain('المراجعة الطبية الكاملة');
  });

  it('renders null when assessment is null', () => {
    const html = renderToString(
      <AssessmentPeekDialog
        assessment={null}
        open={true}
        onOpenChange={vi.fn()}
        locale="ar"
      />
    );

    expect(html).toBe('');
  });
});
