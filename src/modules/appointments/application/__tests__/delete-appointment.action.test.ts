import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  erpGet: vi.fn(),
  erpDelete: vi.fn(),
  redisGet: vi.fn(),
  redisSet: vi.fn(),
  redisDel: vi.fn(),
  redisZrem: vi.fn(),
  queueAdd: vi.fn(),
  logAudit: vi.fn(),
  revalidateTag: vi.fn(),
  findSummariesByAppointmentIds: vi.fn(),
  deleteUnsubmittedByAppointmentId: vi.fn(),
  getAppointmentPaymentProof: vi.fn(),
  deleteAppointmentPaymentProof: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidateTag: mocks.revalidateTag }));
vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: mocks.erpGet,
    delete: mocks.erpDelete,
  },
}));
vi.mock('@/lib/redis/client', () => ({
  redis: {
    get: mocks.redisGet,
    set: mocks.redisSet,
    del: mocks.redisDel,
    zrem: mocks.redisZrem,
  },
}));
vi.mock('@/lib/queue/client', () => ({
  getAppointmentQueue: () => ({ add: mocks.queueAdd }),
}));
vi.mock('@/lib/audit/logger', () => ({
  logAudit: mocks.logAudit,
}));
vi.mock('@/modules/assessments/infrastructure/repositories/assessment-dispatch.repo', () => ({
  assessmentDispatchRepository: {
    findSummariesByAppointmentIds: mocks.findSummariesByAppointmentIds,
    deleteUnsubmittedByAppointmentId: mocks.deleteUnsubmittedByAppointmentId,
  },
}));
vi.mock('@/modules/appointments/infrastructure/payment-proof.repo', () => ({
  getAppointmentPaymentProof: mocks.getAppointmentPaymentProof,
  deleteAppointmentPaymentProof: mocks.deleteAppointmentPaymentProof,
}));

import { deleteAppointment } from '../delete-appointment.action';

const baseAppointment = {
  name: 'APT-001',
  patient: 'PAT-001',
  practitioner: 'DOC-001',
  appointment_date: '2026-12-28',
  status: 'Scheduled',
  custom_clinical_status: null,
  ref_sales_invoice: null,
  invoiced: 0,
  paid_amount: 0,
  custom_payment_status: 'Unpaid',
  custom_price_snapshot: null,
};

describe('deleteAppointment', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.erpGet.mockImplementation((endpoint: string) => {
      if (endpoint.includes('Patient%20Encounter') || endpoint.includes('Vital%20Signs')) {
        return Promise.resolve([]);
      }
      return Promise.resolve(baseAppointment);
    });
    mocks.erpDelete.mockResolvedValue({ message: 'ok' });
    mocks.findSummariesByAppointmentIds.mockResolvedValue({
      'APT-001': { completedCount: 0 },
    });
    mocks.deleteUnsubmittedByAppointmentId.mockResolvedValue(undefined);
    mocks.getAppointmentPaymentProof.mockResolvedValue(null);
    mocks.deleteAppointmentPaymentProof.mockResolvedValue(undefined);
    mocks.redisGet.mockResolvedValue(null);
    mocks.redisSet.mockResolvedValue('OK');
    mocks.queueAdd.mockResolvedValue(undefined);
    mocks.logAudit.mockResolvedValue(undefined);
  });

  it('deletes a clean Scheduled appointment, cleans local orphans, logs audit, and revalidates tags', async () => {
    const res = await deleteAppointment({
      appointmentId: 'APT-001',
      reason: 'Created by mistake',
      actorEmail: 'rec@clinic.com',
      actorRole: 'receptionist',
    });

    expect(res).toEqual({ success: true });
    expect(mocks.erpDelete).toHaveBeenCalledWith(
      '/api/resource/Patient Appointment/APT-001',
      expect.anything()
    );
    expect(mocks.deleteUnsubmittedByAppointmentId).toHaveBeenCalledWith('APT-001');
    expect(mocks.deleteAppointmentPaymentProof).toHaveBeenCalledWith('APT-001');
    expect(mocks.logAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'appointment.delete',
        targetId: 'APT-001',
        actorRole: 'receptionist',
      })
    );
    expect(mocks.revalidateTag).toHaveBeenCalledWith('doctype-appointment', { expire: 0 });
    expect(mocks.revalidateTag).toHaveBeenCalledWith('patient-PAT-001', { expire: 0 });
  });

  it('restores package quota when deleting a Scheduled package appointment, but not when already Cancelled', async () => {
    const snapshot = JSON.stringify({
      snapshot_id: 'SNAP-1',
      practitioner_id: 'DOC-001',
      appointment_date: '2026-12-28',
      slot_start_time: '10:00',
      package_subscription_id: 'SUB-1',
      total_duration_minutes: 30,
      total_amount_egp: 0,
      total_amount_usd: 0,
      has_practitioner_overrides: false,
      snapshot_at: '2026-12-27T10:00:00Z',
      lines: [
        {
          service_id: 'SVC-1',
          service_name: 'Consultation',
          quantity: 1,
          unit_rate_egp: 0,
          unit_duration_minutes: 30,
          total_duration_minutes: 30,
          is_primary: true,
        },
      ],
    });
    const entitlements = JSON.stringify([
      {
        id: 'SUB-1',
        patient_id: 'PAT-001',
        package_id: 'PKG-1',
        package_name: 'Package',
        status: 'exhausted',
        purchased_at: '2026-01-01T00:00:00Z',
        expires_at: '2027-01-01T00:00:00Z',
        initial_quotas: { 'SVC-1': 1 },
        remaining_quotas: { 'SVC-1': 0 },
      },
    ]);

    mocks.redisGet.mockResolvedValue(entitlements);
    mocks.erpGet.mockImplementation((endpoint: string) => {
      if (endpoint.includes('Patient%20Encounter') || endpoint.includes('Vital%20Signs')) {
        return Promise.resolve([]);
      }
      return Promise.resolve({ ...baseAppointment, custom_price_snapshot: snapshot });
    });

    await deleteAppointment({
      appointmentId: 'APT-001',
      actorEmail: 'rec@clinic.com',
      actorRole: 'receptionist',
    });
    expect(mocks.redisSet).toHaveBeenCalledTimes(1);

    vi.clearAllMocks();
    mocks.erpGet.mockImplementation((endpoint: string) => {
      if (endpoint.includes('Patient%20Encounter') || endpoint.includes('Vital%20Signs')) {
        return Promise.resolve([]);
      }
      return Promise.resolve({
        ...baseAppointment,
        status: 'Cancelled',
        custom_price_snapshot: snapshot,
      });
    });
    mocks.findSummariesByAppointmentIds.mockResolvedValue({ 'APT-001': { completedCount: 0 } });
    mocks.getAppointmentPaymentProof.mockResolvedValue(null);
    mocks.erpDelete.mockResolvedValue({ message: 'ok' });
    mocks.deleteUnsubmittedByAppointmentId.mockResolvedValue(undefined);
    mocks.deleteAppointmentPaymentProof.mockResolvedValue(undefined);

    await deleteAppointment({
      appointmentId: 'APT-001',
      actorEmail: 'rec@clinic.com',
      actorRole: 'receptionist',
    });
    expect(mocks.redisSet).not.toHaveBeenCalled();
  });

  it('refuses deletion when appointment is invoiced, has clinical encounter, vitals, completed assessments, or pending proof', async () => {
    mocks.erpGet.mockImplementation((endpoint: string) => {
      if (endpoint.includes('Patient%20Encounter') || endpoint.includes('Vital%20Signs')) {
        return Promise.resolve([]);
      }
      return Promise.resolve({ ...baseAppointment, invoiced: 1 });
    });
    await expect(
      deleteAppointment({ appointmentId: 'APT-001', actorEmail: 'a@b.com', actorRole: 'admin' })
    ).rejects.toThrow();
    expect(mocks.erpDelete).not.toHaveBeenCalled();

    mocks.erpGet.mockImplementation((endpoint: string) => {
      if (endpoint.includes('Patient%20Encounter')) return Promise.resolve([{ name: 'ENC-1' }]);
      if (endpoint.includes('Vital%20Signs')) return Promise.resolve([]);
      return Promise.resolve(baseAppointment);
    });
    await expect(
      deleteAppointment({ appointmentId: 'APT-001', actorEmail: 'a@b.com', actorRole: 'admin' })
    ).rejects.toThrow();
    expect(mocks.erpDelete).not.toHaveBeenCalled();

    mocks.erpGet.mockImplementation((endpoint: string) => {
      if (endpoint.includes('Patient%20Encounter')) return Promise.resolve([]);
      if (endpoint.includes('Vital%20Signs')) return Promise.resolve([{ name: 'VS-1' }]);
      return Promise.resolve(baseAppointment);
    });
    await expect(
      deleteAppointment({ appointmentId: 'APT-001', actorEmail: 'a@b.com', actorRole: 'admin' })
    ).rejects.toThrow();
    expect(mocks.erpDelete).not.toHaveBeenCalled();

    mocks.erpGet.mockImplementation((endpoint: string) => {
      if (endpoint.includes('Patient%20Encounter') || endpoint.includes('Vital%20Signs')) {
        return Promise.resolve([]);
      }
      return Promise.resolve(baseAppointment);
    });
    mocks.findSummariesByAppointmentIds.mockResolvedValue({ 'APT-001': { completedCount: 1 } });
    await expect(
      deleteAppointment({ appointmentId: 'APT-001', actorEmail: 'a@b.com', actorRole: 'admin' })
    ).rejects.toThrow();
    expect(mocks.erpDelete).not.toHaveBeenCalled();

    mocks.findSummariesByAppointmentIds.mockResolvedValue({ 'APT-001': { completedCount: 0 } });
    mocks.getAppointmentPaymentProof.mockResolvedValue({ status: 'pending_review' });
    await expect(
      deleteAppointment({ appointmentId: 'APT-001', actorEmail: 'a@b.com', actorRole: 'admin' })
    ).rejects.toThrow();
    expect(mocks.erpDelete).not.toHaveBeenCalled();
  });

  it('fails loudly when ERPNext rejects DELETE (never falls back to Cancelled)', async () => {
    mocks.erpDelete.mockRejectedValue(new Error('ERPNext API Error [417]: LinkExistsError'));
    await expect(
      deleteAppointment({ appointmentId: 'APT-001', actorEmail: 'a@b.com', actorRole: 'admin' })
    ).rejects.toThrow('LinkExistsError');
    expect(mocks.deleteUnsubmittedByAppointmentId).not.toHaveBeenCalled();
  });
});
