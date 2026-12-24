import { describe, expect, it, vi } from 'vitest';
import { emitExaminationCompletedEvent } from '../emit-examination-completed.service';
import { WORKFLOW_DOMAIN_EVENTS } from '@/config/workflows';

describe('emitExaminationCompletedEvent', () => {
  it('prefers visit custom_primary_goal, normalizes sex, computes weight delta, and sends dedupKey', async () => {
    const publishEvent = vi.fn().mockResolvedValue(['wfi_1']);

    const ids = await emitExaminationCompletedEvent(
      { tenantId: 'tenant_1', appointmentId: 'APT-100', examinationEndTime: '2026-12-24 15:00:00' },
      {
        loadAppointment: vi.fn().mockResolvedValue({
          name: 'APT-100',
          patient: 'PAT-1',
          patient_name: 'Omar',
          practitioner: 'DR-1',
          practitioner_name: 'Dr. Mahmoud',
          appointment_type: 'Follow Up',
          status: 'Closed',
          custom_primary_goal: 'weight_loss',
        }),
        loadPatient: vi.fn().mockResolvedValue({
          name: 'PAT-1',
          patient_name: 'Omar',
          mobile: ' +201001234567 ',
          email: '   ',
          sex: 'Male',
          status: 'Active',
          custom_subscription_tier: 'free',
          custom_primary_goal: 'maintenance',
          custom_target_weight_kg: 75,
          custom_clinical_condition_tags: 'IR, PCOS',
        }),
        loadVitals: vi.fn().mockResolvedValue([{ name: 'VS-1', patient: 'PAT-1', signs_date: '2026-12-24', weight: 92 }]),
        publishEvent,
      }
    );

    expect(ids).toEqual(['wfi_1']);
    expect(publishEvent).toHaveBeenCalledWith(
      WORKFLOW_DOMAIN_EVENTS.APPOINTMENT_EXAMINATION_COMPLETED,
      expect.objectContaining({
        appointmentId: 'APT-100',
        patientId: 'PAT-1',
        patientPhone: '+201001234567',
        patientEmail: null,
        patientSex: 'male',
        primaryGoal: 'weight_loss',
        targetWeightKg: 75,
        currentWeightKg: 92,
        weightDeltaKg: 17,
        inferredGoal: 'weight_loss',
        clinicalConditionTags: ['IR', 'PCOS'],
      }),
      'tenant_1',
      { dedupKey: 'exam_completed:APT-100' }
    );
  });

  it('falls back to patient primary goal and handles missing sex/vitals cleanly', async () => {
    const publishEvent = vi.fn().mockResolvedValue([]);

    await emitExaminationCompletedEvent(
      { tenantId: 'tenant_1', appointmentId: 'APT-200' },
      {
        loadAppointment: vi.fn().mockResolvedValue({
          name: 'APT-200',
          patient: 'PAT-2',
          status: 'Closed',
          custom_primary_goal: null,
        }),
        loadPatient: vi.fn().mockResolvedValue({
          name: 'PAT-2',
          patient_name: 'Sara',
          mobile: '',
          sex: null,
          status: 'Active',
          custom_subscription_tier: 'free',
          custom_primary_goal: 'healthy_lifestyle',
        }),
        loadVitals: vi.fn().mockResolvedValue([]),
        publishEvent,
      }
    );

    expect(publishEvent).toHaveBeenCalledWith(
      WORKFLOW_DOMAIN_EVENTS.APPOINTMENT_EXAMINATION_COMPLETED,
      expect.objectContaining({
        patientPhone: null,
        patientSex: null,
        primaryGoal: 'healthy_lifestyle',
        targetWeightKg: null,
        currentWeightKg: null,
        weightDeltaKg: null,
        inferredGoal: null,
      }),
      'tenant_1',
      { dedupKey: 'exam_completed:APT-200' }
    );
  });
});
