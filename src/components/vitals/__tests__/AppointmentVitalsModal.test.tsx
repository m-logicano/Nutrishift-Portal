import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { AppointmentVitalsTrigger } from '../AppointmentVitalsTrigger';
import { AppointmentVitalsModal } from '../AppointmentVitalsModal';
import { PatientVitalSignsDialog } from '@/components/admin/care/PatientVitalSignsDialog';
import { PatientInBodyCaptureModal } from '@/components/admin/patients/inbody/PatientInBodyCaptureModal';

vi.mock('@/actions/care', () => ({
  getAppointmentVitalsAction: vi.fn().mockResolvedValue({
    success: true,
    data: {
      appointmentVitals: null,
      patientHistory: [],
    },
  }),
  recordQuickVitalsAction: vi.fn(),
}));

vi.mock('@/actions/inbody-capture', () => ({
  batchImportPatientInBodyAction: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock('@/components/admin/PatientSearchCombobox', () => ({
  PatientSearchCombobox: () => <div>PatientSearch</div>,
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

describe('US4: AppointmentVitalsTrigger & AppointmentVitalsModal Components', () => {
  describe('AppointmentVitalsTrigger', () => {
    it('renders unrecorded state with neutral styling when hasVitals is false', () => {
      const html = renderToStaticMarkup(
        <AppointmentVitalsTrigger
          appointmentId="APPT-2026-0001"
          hasVitals={false}
          locale="ar"
        />
      );

      expect(html).toContain('العلامات الحيوية');
      expect(html).toContain('bg-white');
      expect(html).not.toContain('bg-emerald-50');
    });

    it('renders recorded state with check icon and emerald styling when hasVitals is true', () => {
      const html = renderToStaticMarkup(
        <AppointmentVitalsTrigger
          appointmentId="APPT-2026-0001"
          hasVitals={true}
          locale="ar"
        />
      );

      expect(html).toContain('العلامات الحيوية');
      expect(html).toContain('bg-emerald-50');
    });

    it('renders English labels when locale is en', () => {
      const html = renderToStaticMarkup(
        <AppointmentVitalsTrigger
          appointmentId="APPT-2026-0001"
          hasVitals={false}
          locale="en"
        />
      );

      expect(html).toContain('Vital Signs');
    });
  });

  describe('AppointmentVitalsModal', () => {
    it('returns empty string when isOpen is false or target is null', () => {
      const htmlClosed = renderToStaticMarkup(
        <AppointmentVitalsModal
          target={{
            appointmentId: 'APPT-2026-0001',
            patientId: 'PAT-00001',
            patientName: 'سارة أحمد',
            appointmentDate: '2026-11-25',
          }}
          isOpen={false}
          onClose={() => {}}
        />
      );
      expect(htmlClosed).toBe('');

      const htmlNullTarget = renderToStaticMarkup(
        <AppointmentVitalsModal
          target={null}
          isOpen={true}
          onClose={() => {}}
        />
      );
      expect(htmlNullTarget).toBe('');
    });

    it('renders modal with patient details and appointment metadata when open', () => {
      const html = renderToStaticMarkup(
        <AppointmentVitalsModal
          target={{
            appointmentId: 'APPT-2026-0001',
            patientId: 'PAT-00001',
            patientName: 'سارة أحمد',
            appointmentDate: '2026-11-25',
            doctorName: 'د. منى الشريف',
          }}
          isOpen={true}
          onClose={() => {}}
          locale="ar"
        />
      );

      expect(html).toContain('العلامات الحيوية للموعد');
      expect(html).toContain('سارة أحمد');
      expect(html).toContain('PAT-00001');
      expect(html).toContain('2026-11-25');
      expect(html).toContain('د. منى الشريف');
    });

    it('renders back button in child PatientVitalSignsDialog when onBack is provided', () => {
      const html = renderToStaticMarkup(
        <PatientVitalSignsDialog
          isOpen={true}
          onClose={() => {}}
          onBack={() => {}}
          backLabel="رجوع لقياسات الموعد"
          patient={{ id: 'PAT-00001', name: 'سارة أحمد' }}
          locale="ar"
        />
      );

      expect(html).toContain('رجوع لقياسات الموعد');
    });

    it('renders back button in child PatientInBodyCaptureModal when onBack is provided', () => {
      const html = renderToStaticMarkup(
        <PatientInBodyCaptureModal
          patientId="PAT-00001"
          isOpen={true}
          onClose={() => {}}
          onBack={() => {}}
          backLabel="رجوع لقياسات الموعد"
          locale="ar"
        />
      );

      expect(html).toContain('رجوع لقياسات الموعد');
    });
  });
});
