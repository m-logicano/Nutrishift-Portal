import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  listByPatient: vi.fn(),
  getById: vi.fn(),
  getSummaryByAppointments: vi.fn(),
  listByInstance: vi.fn(),
}));

vi.mock('@/modules/workflows/infrastructure/repos/workflow-instance.repo', () => ({
  workflowInstanceRepo: {
    listByPatient: mocks.listByPatient,
    getById: mocks.getById,
    getSummaryByAppointments: mocks.getSummaryByAppointments,
  },
}));

vi.mock('@/modules/workflows/infrastructure/repos/workflow-step-log.repo', () => ({
  workflowStepLogRepo: {
    listByInstance: mocks.listByInstance,
  },
}));

import {
  getWorkflowInstanceStepTrace,
  listPatientWorkflowInstances,
} from '../patient-workflows.service';

describe('patient-workflows.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists tenant-scoped workflow runs with readable names and duration', async () => {
    mocks.listByPatient.mockResolvedValue([
      {
        id: 'wfi_1',
        workflow_id: 'wf_tips',
        workflow_name: '25 Tips Before Diet',
        trigger_event: 'appointment.examination_completed',
        status: 'COMPLETED',
        subject_appointment_id: 'APT-1',
        subject_patient_id: 'PAT-1',
        error_message: null,
        started_at: '2026-12-24 15:00:00',
        completed_at: '2026-12-24 15:00:02',
      },
    ]);

    const result = await listPatientWorkflowInstances({
      tenantId: 'tenant_1',
      patientId: 'PAT-1',
      appointmentId: 'APT-1',
    });

    expect(result).toHaveLength(1);
    expect(result[0].workflowName).toBe('25 Tips Before Diet');
    expect(result[0].durationMs).toBe(2000);
  });

  it('sanitizes sensitive keys in step traces and returns null for cross-tenant instances', async () => {
    mocks.getById.mockResolvedValueOnce(null);
    expect(
      await getWorkflowInstanceStepTrace({ tenantId: 'tenant_other', instanceId: 'wfi_1' })
    ).toBeNull();

    mocks.getById.mockResolvedValueOnce({ id: 'wfi_1', tenant_id: 'tenant_1' });
    mocks.listByInstance.mockResolvedValue([
      {
        id: 'wsl_1',
        node_id: 'n1',
        node_type: 'action',
        action_id: 'communications.send_whatsapp',
        status: 'COMPLETED',
        input_data: { recipientPhone: '+2010', apiKey: 'super-secret' },
        output_data: { messageId: 'm1', accessToken: 'tok-xyz' },
        error_details: null,
        duration_ms: 120,
        attempt_count: 1,
        executed_at: '2026-12-24 15:00:01',
      },
    ]);

    const steps = await getWorkflowInstanceStepTrace({
      tenantId: 'tenant_1',
      instanceId: 'wfi_1',
    });

    expect(steps?.[0].inputData).toEqual({ recipientPhone: '+2010', apiKey: '[REDACTED]' });
    expect(steps?.[0].outputData).toEqual({ messageId: 'm1', accessToken: '[REDACTED]' });
  });
});
