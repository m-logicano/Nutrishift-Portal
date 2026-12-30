import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { AppointmentVitalsTrigger } from '../AppointmentVitalsTrigger';
import { AppointmentVitalsModal } from '../AppointmentVitalsModal';
import {
  PatientVitalSignsDialog,
  buildInitialVitalsFormState,
  submitVitalSignsPayload,
} from '@/components/admin/care/PatientVitalSignsDialog';
import type { VitalSignsRecord } from '@/modules/care/domain/vitals.types';
import { PatientInBodyCaptureModal } from '@/components/admin/patients/inbody/PatientInBodyCaptureModal';

vi.mock('@/actions/care', () => ({
  recordQuickVitalsAction: vi.fn(),
  updateQuickVitalsAction: vi.fn(),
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

    it('pre-populates PatientVitalSignsDialog fields when initialVitals is provided', () => {
      const existingVitals: VitalSignsRecord = {
        id: 'VS-2026-00042',
        patientId: 'PAT-00001',
        patientName: 'سارة أحمد',
        appointmentId: 'APPT-2026-0001',
        recordedDate: '2026-11-25',
        source: 'physical-clinic',
        weightKg: 78.5,
        heightCm: 168,
        bmi: 27.8,
        upperWaistCm: 84,
        lowerWaistCm: 94,
        midWaistCm: 89,
        bpSystolic: 125,
        bpDiastolic: 82,
        pulse: 74,
        spo2: 98,
        respiratoryRate: 16,
        temperature: 36.7,
        rbs: 108,
        notes: 'ملاحظة سابقة محفوظة',
        inbodyAttachmentUrl: 'https://example.com/inbody.pdf',
      };

      const html = renderToStaticMarkup(
        <PatientVitalSignsDialog
          isOpen={true}
          onClose={() => {}}
          patient={{ id: 'PAT-00001', name: 'سارة أحمد' }}
          appointmentId="APPT-2026-0001"
          initialVitals={existingVitals}
          locale="ar"
        />
      );

      expect(html).toContain('value="78.5"');
      expect(html).toContain('value="168"');
      expect(html).toContain('value="84"');
      expect(html).toContain('value="94"');
      expect(html).toContain('value="89"');
      expect(html).toContain('value="125"');
      expect(html).toContain('value="82"');
      expect(html).toContain('value="74"');
      expect(html).toContain('value="98"');
      expect(html).toContain('value="16"');
      expect(html).toContain('value="36.7"');
      expect(html).toContain('value="108"');
      expect(html).toContain('ملاحظة سابقة محفوظة');
      expect(html).toContain('value="https://example.com/inbody.pdf"');
      expect(html.indexOf('تشبع الأكسجين (SpO₂)')).toBeGreaterThan(-1);
      expect(html.indexOf('معدل التنفس (RR)')).toBeGreaterThan(-1);
      expect(html.indexOf('تشبع الأكسجين (SpO₂)')).toBeLessThan(
        html.indexOf('معدل التنفس (RR)')
      );
      expect(html).toContain('تعديل القياسات الحيوية');
      expect(html).toContain('تحديث القياسات');
    });

    it('renders create-mode title and save button when initialVitals is null', () => {
      const html = renderToStaticMarkup(
        <PatientVitalSignsDialog
          isOpen={true}
          onClose={() => {}}
          patient={{ id: 'PAT-00001', name: 'سارة أحمد' }}
          appointmentId="APPT-2026-0001"
          initialVitals={null}
          locale="ar"
        />
      );

      expect(html).toContain('تسجيل قياسات حيوية سريعة');
      expect(html).toContain('حفظ القياسات في الملف');
    });
  });

  describe('submitVitalSignsPayload', () => {
    it('invokes updateQuickVitalsAction with vitalSignsId and expectedModified in edit mode (never recordQuickVitalsAction)', async () => {
      const record = vi.fn();
      const update = vi.fn().mockResolvedValue({ success: true });

      const existingVitals: VitalSignsRecord = {
        id: 'HLC-VTS-2026-00039',
        patientId: 'PAT-00001',
        patientName: 'سارة أحمد',
        appointmentId: 'APPT-2026-0001',
        recordedDate: '2026-12-29',
        source: 'physical-clinic',
        weightKg: 81,
        heightCm: 160,
        modified: '2026-12-29 19:18:41.000000',
      };

      await submitVitalSignsPayload(
        {
          patientId: 'PAT-00001',
          appointmentId: 'APPT-2026-0001',
          weightKg: 79.5,
          heightCm: 160,
        },
        existingVitals,
        { record, update }
      );

      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({
          vitalSignsId: 'HLC-VTS-2026-00039',
          expectedModified: '2026-12-29 19:18:41.000000',
          weightKg: 79.5,
          heightCm: 160,
        })
      );
      expect(record).not.toHaveBeenCalled();
    });

    it('invokes recordQuickVitalsAction in create mode (never updateQuickVitalsAction)', async () => {
      const record = vi.fn().mockResolvedValue({ success: true });
      const update = vi.fn();

      await submitVitalSignsPayload(
        {
          patientId: 'PAT-00001',
          appointmentId: 'APPT-2026-0001',
          weightKg: 79.5,
          heightCm: 160,
        },
        null,
        { record, update }
      );

      expect(record).toHaveBeenCalledTimes(1);
      expect(update).not.toHaveBeenCalled();
    });
  });

  describe('buildInitialVitalsFormState', () => {
    it('leaves manualMidWaistCm empty when midWaistCm matches auto-calculated average', () => {
      const state = buildInitialVitalsFormState({
        id: 'VS-1',
        patientId: 'PAT-1',
        patientName: 'Test',
        recordedDate: '2026-11-25',
        source: 'physical-clinic',
        upperWaistCm: 80,
        lowerWaistCm: 90,
        midWaistCm: 85,
      });

      expect(state.upperWaistCm).toBe('80');
      expect(state.lowerWaistCm).toBe('90');
      expect(state.manualMidWaistCm).toBe('');
    });

    it('leaves manualMidWaistCm empty when only a single waist bound was recorded and copied into midWaistCm', () => {
      const upperOnly = buildInitialVitalsFormState({
        id: 'VS-4',
        patientId: 'PAT-1',
        patientName: 'Test',
        recordedDate: '2026-11-25',
        source: 'physical-clinic',
        upperWaistCm: 80,
        midWaistCm: 80,
      });
      expect(upperOnly.upperWaistCm).toBe('80');
      expect(upperOnly.manualMidWaistCm).toBe('');

      const lowerOnly = buildInitialVitalsFormState({
        id: 'VS-5',
        patientId: 'PAT-1',
        patientName: 'Test',
        recordedDate: '2026-11-25',
        source: 'physical-clinic',
        lowerWaistCm: 92,
        midWaistCm: 92,
      });
      expect(lowerOnly.lowerWaistCm).toBe('92');
      expect(lowerOnly.manualMidWaistCm).toBe('');
    });

    it('clears auto-generated summary boilerplate from notes while preserving custom clinical notes', () => {
      const autoSummary = buildInitialVitalsFormState({
        id: 'VS-6',
        patientId: 'PAT-1',
        patientName: 'Test',
        recordedDate: '2026-11-25',
        source: 'physical-clinic',
        notes: 'خصر علوي: 80 | متوسط: 85 | سفلي: 90 سم | ضغط: 120/80 | نبض: 72 | سكر: - | حرارة: - | تصنيف: Overweight',
      });
      expect(autoSummary.notes).toBe('');

      const customNote = buildInitialVitalsFormState({
        id: 'VS-7',
        patientId: 'PAT-1',
        patientName: 'Test',
        recordedDate: '2026-11-25',
        source: 'physical-clinic',
        notes: 'المريضة صائمة 8 ساعات',
      });
      expect(customNote.notes).toBe('المريضة صائمة 8 ساعات');
    });

    it('preserves manualMidWaistCm when it differs from auto-calculated average or bounds are missing', () => {
      const overridden = buildInitialVitalsFormState({
        id: 'VS-2',
        patientId: 'PAT-1',
        patientName: 'Test',
        recordedDate: '2026-11-25',
        source: 'physical-clinic',
        upperWaistCm: 80,
        lowerWaistCm: 90,
        midWaistCm: 88,
      });
      expect(overridden.manualMidWaistCm).toBe('88');

      const midOnly = buildInitialVitalsFormState({
        id: 'VS-3',
        patientId: 'PAT-1',
        patientName: 'Test',
        recordedDate: '2026-11-25',
        source: 'physical-clinic',
        midWaistCm: 86,
      });
      expect(midOnly.manualMidWaistCm).toBe('86');
    });

    it('returns all empty strings when initialVitals is null or undefined', () => {
      const empty = buildInitialVitalsFormState(null);
      expect(Object.values(empty).every((v) => v === '')).toBe(true);
    });
  });
});
