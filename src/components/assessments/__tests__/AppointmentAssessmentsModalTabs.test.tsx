import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AppointmentAssessmentsModal } from '../AppointmentAssessmentsModal';
import type { AppointmentAssessmentsModalPayload } from '@/modules/assessments/domain/assessment.types';

vi.mock('@/actions/care', () => ({
  getAppointmentAssessmentFormsAction: vi.fn(),
  assignAssessmentFormAction: vi.fn(),
  dispatchAssessmentFormAction: vi.fn(),
  confirmManualAssessmentDispatchAction: vi.fn(),
  undoManualAssessmentDispatchAction: vi.fn(),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children: React.ReactNode; open: boolean }) =>
    open ? <div role="dialog">{children}</div> : null,
  DialogContent: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
  DialogHeader: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
  DialogTitle: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
  DialogDescription: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
}));

describe('US2 & US3: AppointmentAssessmentsModal Tabs & Completed Details (T012)', () => {
  const mockPayload: AppointmentAssessmentsModalPayload = {
    appointmentId: 'APT-100',
    appointmentStatus: 'Scheduled',
    patientId: 'PAT-1',
    patientName: 'محمود أحمد',
    patientPhone: '+201277831932',
    pendingForms: [
      {
        formId: 'form-pending-1',
        formKind: 'external',
        formTitleAr: 'استمارة التغذية السريرية',
        formTitleEn: 'Clinical Nutrition Intake',
        formDescriptionAr: 'استبيان أولي لتقييم العادات الغذائية',
        platform: 'fillout',
        assignmentSource: 'rule_auto',
        assignmentRuleId: null,
        assignedBy: null,
        assessmentUrl: 'https://forms.nutri-shift.com/f/pending1',
        dispatchStatus: 'pending',
        primaryChannel: 'whatsapp',
        attemptCount: 0,
        lastError: null,
        lastDispatchedAt: null,
        submittedAssessmentId: null,
        submissionStatus: null,
        submittedAt: null,
        completenessScore: null,
      },
    ],
    completedForms: [
      {
        formId: 'form-completed-1',
        formKind: 'external',
        formTitleAr: 'التقييم الشامل المكتمل',
        formTitleEn: 'Completed Comprehensive Form',
        formDescriptionAr: null,
        platform: 'fillout',
        assignmentSource: 'rule_auto',
        assignmentRuleId: null,
        assignedBy: null,
        assessmentUrl: 'https://forms.nutri-shift.com/f/completed1',
        dispatchStatus: 'sent',
        primaryChannel: 'whatsapp',
        attemptCount: 1,
        lastError: null,
        lastDispatchedAt: '2026-11-14 10:00:00',
        submittedAssessmentId: 'SUB-ASSESS-99',
        submissionStatus: 'Submitted',
        submittedAt: '2026-11-14 11:30:00',
        completenessScore: 100,
      },
    ],
    assignableForms: [],
  };

  it('renders dual tabs with count badges in header for pending and completed forms', () => {
    const html = renderToStaticMarkup(
      <AppointmentAssessmentsModal
        appointmentId="APT-100"
        isOpen={true}
        onClose={vi.fn()}
        initialPayload={mockPayload}
        locale="ar"
      />
    );

    // Tab headers
    expect(html).toContain('بانتظار التعبئة');
    expect(html).toContain('المكتملة');
    // Numbers in headers
    expect(html).toContain('>1<');
  });

  it('renders manual confirmation button on pending form cards', () => {
    const html = renderToStaticMarkup(
      <AppointmentAssessmentsModal
        appointmentId="APT-100"
        isOpen={true}
        onClose={vi.fn()}
        initialPayload={mockPayload}
        locale="ar"
      />
    );

    expect(html).toContain('تأكيد الإرسال يدوياً');
  });

  it('renders completed form submission date and new-tab target link when completed tab is active', () => {
    // Payload with only completed forms to activate completed tab on initial load
    const completedOnlyPayload: AppointmentAssessmentsModalPayload = {
      ...mockPayload,
      pendingForms: [],
    };

    const html = renderToStaticMarkup(
      <AppointmentAssessmentsModal
        appointmentId="APT-100"
        isOpen={true}
        onClose={vi.fn()}
        initialPayload={completedOnlyPayload}
        locale="ar"
      />
    );

    // Submission timestamp displayed
    expect(html).toContain('تاريخ الإكمال:');
    expect(html).toContain('2026-11-14 11:30:00');

    // Button to open results in new tab
    expect(html).toContain('فتح النتائج في نافذة جديدة');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('/admin/online-care/assessments/SUB-ASSESS-99');
  });

  it('renders undo button when a card is manually confirmed and hides confirm send button', () => {
    const confirmedPayload: AppointmentAssessmentsModalPayload = {
      ...mockPayload,
      pendingForms: [
        {
          ...mockPayload.pendingForms[0],
          isManualConfirmed: true,
          dispatchStatus: 'sent',
        },
      ],
    };

    const html = renderToStaticMarkup(
      <AppointmentAssessmentsModal
        appointmentId="APT-100"
        isOpen={true}
        onClose={vi.fn()}
        initialPayload={confirmedPayload}
        locale="ar"
      />
    );

    expect(html).toContain('تراجع عن تأكيد الإرسال');
    expect(html).not.toContain('تأكيد الإرسال يدوياً');
  });

  it('renders separator between pending forms and assign section when assignable forms exist', () => {
    const payloadWithAssignable: AppointmentAssessmentsModalPayload = {
      ...mockPayload,
      assignableForms: [
        {
          formId: 'form-extra-1',
          titleAr: 'استمارة إضافية',
          titleEn: 'Extra Form',
          formKind: 'external',
          platform: 'fillout',
        },
      ],
    };

    const html = renderToStaticMarkup(
      <AppointmentAssessmentsModal
        appointmentId="APT-100"
        isOpen={true}
        onClose={vi.fn()}
        initialPayload={payloadWithAssignable}
        locale="ar"
      />
    );

    expect(html).toContain('أو قم بإسناد نموذج إضافي لهذا الموعد');
    expect(html).toContain('اضافة نموذج اخر للمريض ليقوم بملئه');
    expect(html).toContain('نماذج بانتظار التعبئة');
    const expandedCount = (html.match(/aria-expanded="true"/g) || []).length;
    expect(expandedCount).toBeGreaterThanOrEqual(2);
    expect(html).toContain('استمارة إضافية');
  });
});
