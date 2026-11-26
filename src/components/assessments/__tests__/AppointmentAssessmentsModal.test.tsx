import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { AppointmentAssessmentsModal } from '../AppointmentAssessmentsModal';
import { AppointmentAssessmentsTrigger } from '../AppointmentAssessmentsTrigger';

vi.mock('@/actions/care', () => ({
  getAppointmentAssessmentFormsAction: vi.fn(),
  assignAssessmentFormAction: vi.fn(),
  dispatchAssessmentFormAction: vi.fn(),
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

describe('US2: AppointmentAssessmentsModal & Trigger Components (T016)', () => {
  it('exports AppointmentAssessmentsModal function component and renders modal header when open', () => {
    expect(typeof AppointmentAssessmentsModal).toBe('function');
    const html = renderToStaticMarkup(
      <AppointmentAssessmentsModal
        appointmentId="APT-100"
        isOpen={true}
        onClose={() => {}}
      />
    );
    expect(html).toContain('نماذج واستبيانات التقييم');
  });

  it('renders pending forms with reusable WhatsAppSendButton for patient with phone', () => {
    const html = renderToStaticMarkup(
      <AppointmentAssessmentsModal
        appointmentId="APT-100"
        isOpen={true}
        onClose={() => {}}
        initialPayload={{
          appointmentId: 'APT-100',
          appointmentStatus: 'Scheduled',
          patientId: 'PAT-001',
          patientName: 'أحمد محمود',
          patientPhone: '01012345678',
          pendingForms: [
            {
              formId: 'FORM-INTAKE',
              formKind: 'internal',
              formTitleAr: 'استمارة التقييم الأولية',
              formTitleEn: 'Initial Assessment',
              formDescriptionAr: 'بيانات التاريخ المرضي والغذائي',
              platform: 'internal',
              assignmentSource: 'rule_auto',
              assessmentUrl: 'https://nutrishift.app/assessments/intake?token=test',
              dispatchStatus: 'pending',
              primaryChannel: 'whatsapp',
              attemptCount: 0,
            },
          ],
          completedForms: [],
          assignableForms: [],
        }}
      />
    );

    expect(html).toContain('استمارة التقييم الأولية');
    expect(html).toContain('إرسال عبر واتساب');
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain('border-amber-300');
    expect(html).toContain('لم يُرسل بعد');
  });

  it('renders reusable WhatsAppSendButton in disabled state with reason when patient has no phone', () => {
    const html = renderToStaticMarkup(
      <AppointmentAssessmentsModal
        appointmentId="APT-100"
        isOpen={true}
        onClose={() => {}}
        initialPayload={{
          appointmentId: 'APT-100',
          appointmentStatus: 'Scheduled',
          patientId: 'PAT-002',
          patientName: 'سارة علي',
          patientPhone: null,
          pendingForms: [
            {
              formId: 'FORM-INTAKE',
              formKind: 'external',
              formTitleAr: 'استمارة التقييم الأولية',
              formTitleEn: 'Initial Assessment',
              formDescriptionAr: null,
              platform: 'fillout',
              assignmentSource: 'manual_staff',
              assessmentUrl: 'https://nutrishift.app/assessments/intake?token=test2',
              dispatchStatus: 'pending',
              primaryChannel: 'whatsapp',
              attemptCount: 0,
            },
          ],
          completedForms: [],
          assignableForms: [],
        }}
      />
    );

    expect(html).toContain('استمارة التقييم الأولية');
    expect(html).toContain('disabled=""');
    expect(html).toContain('opacity-50 cursor-not-allowed');
    expect(html).toContain('title="لا يوجد رقم هاتف مسجل"');
  });

  it('renders resend label when pending form dispatchStatus is sent', () => {
    const html = renderToStaticMarkup(
      <AppointmentAssessmentsModal
        appointmentId="APT-100"
        isOpen={true}
        onClose={() => {}}
        initialPayload={{
          appointmentId: 'APT-100',
          appointmentStatus: 'Scheduled',
          patientId: 'PAT-003',
          patientName: 'مريم حسن',
          patientPhone: '01098765432',
          pendingForms: [
            {
              formId: 'FORM-INTAKE',
              formKind: 'internal',
              formTitleAr: 'استمارة التقييم الأولية',
              formTitleEn: 'Initial Assessment',
              formDescriptionAr: null,
              platform: 'internal',
              assignmentSource: 'rule_auto',
              assessmentUrl: 'https://nutrishift.app/assessments/intake?token=test3',
              dispatchStatus: 'sent',
              primaryChannel: 'whatsapp',
              attemptCount: 1,
            },
          ],
          completedForms: [],
          assignableForms: [],
        }}
      />
    );

    expect(html).toContain('إعادة الإرسال');
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain('border-emerald-400');
    expect(html).toContain('shadow-[0_0_12px_rgba(16,185,129,0.35)]');
    expect(html).toContain('تم الإرسال عبر واتساب');
  });

  it('renders numbered sequence indicators for multiple forms in priority order', () => {
    const html = renderToStaticMarkup(
      <AppointmentAssessmentsModal
        appointmentId="APT-100"
        isOpen={true}
        onClose={() => {}}
        initialPayload={{
          appointmentId: 'APT-100',
          appointmentStatus: 'Scheduled',
          patientId: 'PAT-001',
          patientName: 'أحمد محمود',
          patientPhone: '01012345678',
          pendingForms: [
            {
              formId: 'evu5SnvQzaus',
              formKind: 'external',
              formTitleAr: 'استبيان تقييم حالة التغذية الأولي',
              formTitleEn: 'Primary Nutritional Assessment',
              formDescriptionAr: null,
              platform: 'fillout',
              sortOrder: 10,
              assignmentSource: 'rule_auto',
              assessmentUrl: 'https://forms.fillout.com/t/evu5SnvQzaus',
              dispatchStatus: 'pending',
              primaryChannel: 'whatsapp',
              attemptCount: 0,
            },
            {
              formId: 'nutrishift-food-recall-72h',
              formKind: 'external',
              formTitleAr: 'جدول تذكر الاكل في 3 ايام ماضية',
              formTitleEn: 'Dietary Food Recall',
              formDescriptionAr: null,
              platform: 'google_forms',
              sortOrder: 20,
              assignmentSource: 'rule_auto',
              assessmentUrl: 'https://docs.google.com/forms/...',
              dispatchStatus: 'pending',
              primaryChannel: 'whatsapp',
              attemptCount: 0,
            },
            {
              formId: 'aevNFNY2Gcus',
              formKind: 'external',
              formTitleAr: 'استمارة الأعراض والشكاوى الرئيسية',
              formTitleEn: 'Symptoms Intake',
              formDescriptionAr: null,
              platform: 'fillout',
              sortOrder: 30,
              assignmentSource: 'rule_auto',
              assessmentUrl: 'https://forms.fillout.com/t/aevNFNY2Gcus',
              dispatchStatus: 'pending',
              primaryChannel: 'whatsapp',
              attemptCount: 0,
            },
          ],
          completedForms: [],
          assignableForms: [],
        }}
      />
    );

    expect(html).toContain('title="أولوية الاستمارة: #1"');
    expect(html).toContain('title="أولوية الاستمارة: #2"');
    expect(html).toContain('title="أولوية الاستمارة: #3"');
  });

  it('AppointmentAssessmentsTrigger renders progress and localized label for unassigned', () => {
    const htmlUnassigned = renderToStaticMarkup(
      <AppointmentAssessmentsTrigger appointmentId="APT-1" summary={null} />
    );
    expect(htmlUnassigned).toContain('نماذج التقييم');
    expect(htmlUnassigned).not.toContain('0/0');
  });

  it('AppointmentAssessmentsTrigger renders partial and completed progress badges', () => {
    const htmlPartial = renderToStaticMarkup(
      <AppointmentAssessmentsTrigger
        appointmentId="APT-2"
        summary={{
          appointmentId: 'APT-2',
          totalForms: 2,
          completedCount: 1,
          pendingUnsentCount: 1,
          sentAwaitingCount: 0,
          failedCount: 0,
          statusTone: 'partial',
        }}
      />
    );
    expect(htmlPartial).toContain('1/2');

    const htmlComplete = renderToStaticMarkup(
      <AppointmentAssessmentsTrigger
        appointmentId="APT-3"
        summary={{
          appointmentId: 'APT-3',
          totalForms: 2,
          completedCount: 2,
          pendingUnsentCount: 0,
          sentAwaitingCount: 0,
          failedCount: 0,
          statusTone: 'completed',
        }}
      />
    );
    expect(htmlComplete).toContain('2/2');
  });
});
