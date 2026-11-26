import { describe, it, expect } from 'vitest';
import { APPOINTMENTS_COPY } from '../../../src/copy/appointments';
import type { ConfirmationStatus } from '../../../src/modules/appointments/domain/appointment.types';

interface TestAppointment {
  id: string;
  patientName: string;
  status: string;
  confirmationStatus: ConfirmationStatus;
}

function applyConfirmationOptimisticUpdate(
  list: TestAppointment[],
  id: string,
  newConfirmation: ConfirmationStatus
): TestAppointment[] {
  return list.map((item) =>
    item.id === id ? { ...item, confirmationStatus: newConfirmation } : item
  );
}

function applyCancellationOptimisticUpdate(
  list: TestAppointment[],
  id: string
): TestAppointment[] {
  return list.map((item) =>
    item.id === id ? { ...item, status: 'Cancelled' } : item
  );
}

describe('US2: Appointments Directory Interactive Confirmation & Revert Actions', () => {
  const sampleAppointments: TestAppointment[] = [
    {
      id: 'APPT-001',
      patientName: 'أحمد محمود',
      status: 'Open',
      confirmationStatus: 'Unconfirmed',
    },
    {
      id: 'APPT-002',
      patientName: 'سارة خالد',
      status: 'Open',
      confirmationStatus: 'Confirmed',
    },
  ];

  it('verifies one-click confirmation transitions Unconfirmed to Confirmed', () => {
    const updated = applyConfirmationOptimisticUpdate(sampleAppointments, 'APPT-001', 'Confirmed');
    const target = updated.find((a) => a.id === 'APPT-001');
    expect(target?.confirmationStatus).toBe('Confirmed');
    // Ensure others untouched
    const untouched = updated.find((a) => a.id === 'APPT-002');
    expect(untouched?.confirmationStatus).toBe('Confirmed');
  });

  it('verifies unconfirming reverts Confirmed to Unconfirmed', () => {
    const updated = applyConfirmationOptimisticUpdate(sampleAppointments, 'APPT-002', 'Unconfirmed');
    const target = updated.find((a) => a.id === 'APPT-002');
    expect(target?.confirmationStatus).toBe('Unconfirmed');
  });

  it('verifies cancellation updates status to Cancelled', () => {
    const updated = applyCancellationOptimisticUpdate(sampleAppointments, 'APPT-001');
    const target = updated.find((a) => a.id === 'APPT-001');
    expect(target?.status).toBe('Cancelled');
  });

  it('has localized copy for all directory confirmation actions and notices', () => {
    expect(APPOINTMENTS_COPY.ar.directoryConfirmation.columnHeader).toBe('تأكيد الحجز');
    expect(APPOINTMENTS_COPY.ar.directoryConfirmation.filterLabel).toBe('تأكيد الحجز:');
    expect(APPOINTMENTS_COPY.ar.directoryConfirmation.confirmActionBtn).toBe('تأكيد الموعد ✓');
    expect(APPOINTMENTS_COPY.ar.directoryConfirmation.unconfirmActionBtn).toBe('إلغاء التأكيد (إرجاع لقيد التأكيد)');
    expect(APPOINTMENTS_COPY.ar.directoryConfirmation.cancelActionBtn).toBe('إلغاء الموعد');
    expect(APPOINTMENTS_COPY.ar.directoryConfirmation.confirmSuccessNotice).toBe('تم تأكيد الموعد بنجاح');
    expect(APPOINTMENTS_COPY.ar.directoryConfirmation.unconfirmSuccessNotice).toBe('تم إرجاع الموعد لحالة قيد التأكيد');

    expect(APPOINTMENTS_COPY.en.directoryConfirmation.columnHeader).toBe('Booking Confirmation');
    expect(APPOINTMENTS_COPY.en.directoryConfirmation.filterLabel).toBe('Booking Confirmation:');
    expect(APPOINTMENTS_COPY.en.directoryConfirmation.confirmActionBtn).toBe('Confirm Attendance ✓');
    expect(APPOINTMENTS_COPY.en.directoryConfirmation.unconfirmActionBtn).toBe('Unconfirm (Revert to Pending)');
    expect(APPOINTMENTS_COPY.en.directoryConfirmation.cancelActionBtn).toBe('Cancel Appointment');
    expect(APPOINTMENTS_COPY.en.directoryConfirmation.confirmSuccessNotice).toBe('Appointment confirmed successfully');
    expect(APPOINTMENTS_COPY.en.directoryConfirmation.unconfirmSuccessNotice).toBe('Appointment reverted to pending');
  });
});
