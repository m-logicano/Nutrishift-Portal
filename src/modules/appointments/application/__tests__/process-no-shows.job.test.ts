import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  erpGet: vi.fn(),
  erpPut: vi.fn(),
  logAudit: vi.fn(),
  notifQueueAdd: vi.fn(),
  apptQueueAdd: vi.fn(),
  getClinicToday: vi.fn(() => '2026-12-26'),
}));

vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: mocks.erpGet,
    put: mocks.erpPut,
  },
}));
vi.mock('@/lib/audit/logger', () => ({
  logAudit: mocks.logAudit,
}));
vi.mock('@/lib/queue/client', () => ({
  getNotificationQueue: () => ({ add: mocks.notifQueueAdd }),
  getAppointmentQueue: () => ({ add: mocks.apptQueueAdd }),
}));
vi.mock('@/lib/timezone', () => ({
  getClinicToday: () => mocks.getClinicToday(),
}));
vi.mock('@/config/communications', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/communications')>();
  return {
    ...actual,
    getRequiredDefaultTenantId: () => 'tenant-1',
  };
});

import { processEndOfDayNoShows } from '../process-no-shows.job';

describe('processEndOfDayNoShows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getClinicToday.mockReturnValue('2026-12-26');
    mocks.erpPut.mockResolvedValue({ name: 'APT-1', status: 'No-Show' });
  });

  it('queries overdue appointments strictly before clinic today when targetDate is omitted and notifies only yesterday with real email', async () => {
    mocks.erpGet.mockImplementation(async (url: string) => {
      if (url.includes('/api/resource/Patient Appointment')) {
        return [
          {
            name: 'APT-OLD',
            patient: 'PAT-OLD',
            patient_name: 'Old Patient',
            practitioner: 'PRAC-1',
            appointment_date: '2026-11-23',
            appointment_time: '10:00:00',
            status: 'Checked In',
          },
          {
            name: 'APT-YESTERDAY-REAL',
            patient: 'PAT-REAL',
            patient_name: 'Real Email Patient',
            practitioner: 'PRAC-1',
            appointment_date: '2026-12-25',
            appointment_time: '11:00:00',
            status: 'Open',
          },
          {
            name: 'APT-YESTERDAY-SYNTH',
            patient: 'PAT-SYNTH',
            patient_name: 'Synthetic Patient',
            practitioner: 'PRAC-2',
            appointment_date: '2026-12-25',
            appointment_time: '12:00:00',
            status: 'Scheduled',
          },
        ];
      }
      if (url.includes('/api/resource/Patient/PAT-REAL')) {
        return { email: 'patient@example.com' };
      }
      if (url.includes('/api/resource/Patient/PAT-SYNTH')) {
        return { email: 'pat-synth@portal.nutri-shift.com' };
      }
      return {};
    });

    const result = await processEndOfDayNoShows();

    expect(result.targetDate).toBe('before:2026-12-26');
    expect(result.processedCount).toBe(3);
    expect(result.appointmentIds).toEqual(['APT-OLD', 'APT-YESTERDAY-REAL', 'APT-YESTERDAY-SYNTH']);

    const listUrl = decodeURIComponent(mocks.erpGet.mock.calls[0][0]);
    expect(listUrl).toContain('["appointment_date","<","2026-12-26"]');
    expect(listUrl).toContain('"Open"');

    // Only yesterday's appointment with a real non-synthetic email gets notified
    expect(mocks.notifQueueAdd).toHaveBeenCalledTimes(1);
    expect(mocks.notifQueueAdd).toHaveBeenCalledWith(
      'appointment_no_show',
      expect.objectContaining({
        to: 'patient@example.com',
        channel: 'email',
      })
    );

    // Queue recalculation runs once per unique (practitionerId, appointmentDate)
    expect(mocks.apptQueueAdd).toHaveBeenCalledTimes(3);
    expect(mocks.apptQueueAdd).toHaveBeenCalledWith(
      'recalculate-queue',
      { practitionerId: 'PRAC-1', date: '2026-11-23' },
      expect.any(Object)
    );
    expect(mocks.apptQueueAdd).toHaveBeenCalledWith(
      'recalculate-queue',
      { practitionerId: 'PRAC-1', date: '2026-12-25' },
      expect.any(Object)
    );
    expect(mocks.apptQueueAdd).toHaveBeenCalledWith(
      'recalculate-queue',
      { practitionerId: 'PRAC-2', date: '2026-12-25' },
      expect.any(Object)
    );
  });

  it('uses exact equality filter when targetDate is explicitly passed', async () => {
    mocks.erpGet.mockResolvedValue([]);

    const result = await processEndOfDayNoShows('2026-12-20', 'admin@nutri-shift.com');

    expect(result).toEqual({
      targetDate: '2026-12-20',
      processedCount: 0,
      appointmentIds: [],
    });

    const listUrl = decodeURIComponent(mocks.erpGet.mock.calls[0][0]);
    expect(listUrl).toContain('["appointment_date","=","2026-12-20"]');
  });
});
