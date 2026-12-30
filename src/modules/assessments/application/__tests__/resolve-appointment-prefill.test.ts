import { describe, it, expect, vi } from 'vitest';
import { resolveAppointmentAssessmentPrefill } from '../resolve-appointment-prefill';
import type { VitalSignsDoc } from '@/lib/erpnext/types';

describe('resolveAppointmentAssessmentPrefill', () => {
  it('loads vitals strictly from the target appointment and converts height from meters to cm', async () => {
    const mockApptVitals: VitalSignsDoc = {
      name: 'VS-2026-001',
      patient: 'PAT-001',
      appointment: 'APT-001',
      signs_date: '2026-11-25',
      signs_time: '12:00:00',
      weight: 82.5,
      height: 1.75,
      bmi: 26.9,
      bp_systolic: 120,
      bp_diastolic: 80,
      pulse: 74,
      rbs: 105,
    };

    const getAppointmentVitalSigns = vi.fn().mockResolvedValue(mockApptVitals);
    const getPatientProfile = vi.fn().mockResolvedValue({
      dob: '1994-05-10',
      sex: 'Female',
      email: 'patient@example.com',
      mobile: '01012345678',
      patient_name: 'سارة علي',
    });

    const res = await resolveAppointmentAssessmentPrefill(
      { appointmentId: 'APT-001', patientId: 'PAT-001' },
      { getAppointmentVitalSigns, getPatientProfile }
    );

    expect(getAppointmentVitalSigns).toHaveBeenCalledWith('APT-001');
    expect(res.patientEmail).toBe('patient@example.com');
    expect(res.vitals).toMatchObject({
      weightKg: 82.5,
      heightCm: 175,
      bmi: 26.9,
      bpSystolic: 120,
      bpDiastolic: 80,
      pulse: 74,
      rbs: 105,
      gender: 'Female',
    });
    expect(res.vitals?.age).toBeGreaterThanOrEqual(30);
  });

  it('does NOT fall back to historical patient vitals when current appointment has no vitals', async () => {
    const getAppointmentVitalSigns = vi.fn().mockResolvedValue(null);
    const getPatientProfile = vi.fn().mockResolvedValue({
      dob: null,
      sex: null,
      email: '201012345678@portal.nutri-shift.com',
    });

    const res = await resolveAppointmentAssessmentPrefill(
      { appointmentId: 'APT-NEW', patientId: 'PAT-001' },
      { getAppointmentVitalSigns, getPatientProfile }
    );

    expect(getAppointmentVitalSigns).toHaveBeenCalledWith('APT-NEW');
    expect(res.vitals).toBeNull();
    expect(res.patientEmail).toBeNull();
  });

  it('falls back to same-day unlinked patient vitals under same_day_unlinked policy', async () => {
    const getAppointmentVitalSigns = vi.fn().mockResolvedValue(null);
    const getPatientVitalSigns = vi.fn().mockResolvedValue([
      {
        name: 'VS-UNLINKED-TODAY',
        patient: 'PAT-001',
        appointment: null,
        signs_date: '2026-12-29',
        signs_time: '19:30:00',
        weight: 80.1,
        height: 1.6,
        bmi: 31.29,
      } satisfies VitalSignsDoc,
    ]);
    const getAppointmentDate = vi.fn().mockResolvedValue('2026-12-29');
    const getPatientProfile = vi.fn().mockResolvedValue({
      dob: '1995-01-01',
      sex: 'Female',
      email: null,
    });

    const res = await resolveAppointmentAssessmentPrefill(
      { appointmentId: 'APT-TODAY', patientId: 'PAT-001' },
      {
        getAppointmentVitalSigns,
        getPatientVitalSigns,
        getAppointmentDate,
        getPatientProfile,
        fallbackPolicy: 'same_day_unlinked',
      }
    );

    expect(getPatientVitalSigns).toHaveBeenCalledWith('PAT-001');
    expect(res.vitals).toMatchObject({
      weightKg: 80.1,
      heightCm: 160,
      bmi: 31.29,
      gender: 'Female',
    });
  });

  it('ignores previous-day unlinked vitals and prior-appointment vitals under same_day_unlinked policy', async () => {
    const getAppointmentVitalSigns = vi.fn().mockResolvedValue(null);
    const getPatientVitalSigns = vi.fn().mockResolvedValue([
      {
        name: 'VS-PRIOR-APPT',
        patient: 'PAT-001',
        appointment: 'APT-106',
        signs_date: '2026-12-29',
        weight: 81.3,
        height: 1.6,
      } satisfies VitalSignsDoc,
      {
        name: 'VS-YESTERDAY-UNLINKED',
        patient: 'PAT-001',
        appointment: null,
        signs_date: '2026-12-28',
        weight: 81.0,
        height: 1.6,
      } satisfies VitalSignsDoc,
    ]);
    const getAppointmentDate = vi.fn().mockResolvedValue('2026-12-29');
    const getPatientProfile = vi.fn().mockResolvedValue({ dob: null, sex: null, email: null });

    const res = await resolveAppointmentAssessmentPrefill(
      { appointmentId: 'APT-107', patientId: 'PAT-001' },
      {
        getAppointmentVitalSigns,
        getPatientVitalSigns,
        getAppointmentDate,
        getPatientProfile,
        fallbackPolicy: 'same_day_unlinked',
      }
    );

    expect(res.vitals).toBeNull();
  });
});
