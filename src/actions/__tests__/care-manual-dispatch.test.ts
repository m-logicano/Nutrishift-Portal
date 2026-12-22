import { describe, it, expect, vi, beforeEach } from 'vitest';
import { confirmManualAssessmentDispatchAction, undoManualAssessmentDispatchAction } from '../care';
import { assessmentDispatchRepository } from '@/modules/assessments/infrastructure/repositories/assessment-dispatch.repo';
import { requireStaff } from '@/lib/auth/guards';
import type { AppointmentAssessmentDispatch } from '@/modules/assessments/domain/assessment.types';

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: vi.fn().mockResolvedValue({
    email: 'dietitian@nutrishift.com',
    role: 'dietitian',
    facility: 'cairo-clinic',
  }),
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

describe('US1: confirmManualAssessmentDispatchAction (T002)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects missing or empty appointmentId/formId', async () => {
    const res = await confirmManualAssessmentDispatchAction({
      appointmentId: '',
      formId: 'form-1',
    });
    expect(res.success).toBe(false);
    expect(res.error).toBeDefined();
  });

  it('authenticates staff and marks existing dispatch record as sent', async () => {
    const mockDispatch: Partial<AppointmentAssessmentDispatch> = {
      id: 'disp-1',
      appointmentId: 'APT-100',
      formId: 'form-1',
      patientId: 'PAT-1',
      patientName: 'Test Patient',
      patientPhone: '+201277831932',
      dispatchStatus: 'pending',
    };

    vi.spyOn(assessmentDispatchRepository, 'findByAppointmentAndForm').mockResolvedValue(
      mockDispatch as AppointmentAssessmentDispatch
    );
    const markAttemptSpy = vi
      .spyOn(assessmentDispatchRepository, 'markAttemptOutcome')
      .mockResolvedValue({
        ...mockDispatch,
        dispatchStatus: 'sent',
      } as AppointmentAssessmentDispatch);

    const res = await confirmManualAssessmentDispatchAction({
      appointmentId: 'APT-100',
      formId: 'form-1',
    });

    expect(requireStaff).toHaveBeenCalledWith(
      'admin',
      'clinic_manager',
      'dietitian',
      'nurse',
      'receptionist'
    );
    expect(res.success).toBe(true);
    expect(res.dispatchStatus).toBe('sent');
    expect(markAttemptSpy).toHaveBeenCalledWith(
      'APT-100',
      'form-1',
      expect.objectContaining({
        dispatchStatus: 'sent',
        channelResults: expect.objectContaining({
          whatsapp: expect.objectContaining({
            status: 'sent',
            providerType: 'manual_staff',
          }),
        }),
      })
    );
  });

  it('undoManualAssessmentDispatchAction reverts status to pending', async () => {
    const mockDispatch: Partial<AppointmentAssessmentDispatch> = {
      id: 'disp-1',
      appointmentId: 'APT-100',
      formId: 'form-1',
      patientId: 'PAT-1',
      patientName: 'Test Patient',
      patientPhone: '+201277831932',
      dispatchStatus: 'sent',
    };

    vi.spyOn(assessmentDispatchRepository, 'findByAppointmentAndForm').mockResolvedValue(
      mockDispatch as AppointmentAssessmentDispatch
    );
    const markAttemptSpy = vi
      .spyOn(assessmentDispatchRepository, 'markAttemptOutcome')
      .mockResolvedValue({
        ...mockDispatch,
        dispatchStatus: 'pending',
      } as AppointmentAssessmentDispatch);

    const res = await undoManualAssessmentDispatchAction({
      appointmentId: 'APT-100',
      formId: 'form-1',
    });

    expect(requireStaff).toHaveBeenCalledWith(
      'admin',
      'clinic_manager',
      'dietitian',
      'nurse',
      'receptionist'
    );
    expect(res.success).toBe(true);
    expect(res.dispatchStatus).toBe('pending');
    expect(markAttemptSpy).toHaveBeenCalledWith(
      'APT-100',
      'form-1',
      expect.objectContaining({
        dispatchStatus: 'pending',
        channelResults: {},
        providerMessageId: null,
      })
    );
  });
});
