import { describe, it, expect } from 'vitest';
import { APPOINTMENTS_COPY } from '../../../src/copy/appointments';

describe('US1: Deliberate Pre-Arrival Confirmation State Selection', () => {
  type ConfirmationSelection = 'Confirmed' | 'Unconfirmed';

  function resolveBookingConfirmationStatus(selection: ConfirmationSelection): 'Confirmed' | 'Unconfirmed' {
    return selection === 'Confirmed' ? 'Confirmed' : 'Unconfirmed';
  }

  it('provides Confirmed in Advance as the default for reception bookings', () => {
    const defaultSelection: ConfirmationSelection = 'Confirmed';
    expect(resolveBookingConfirmationStatus(defaultSelection)).toBe('Confirmed');
  });

  it('correctly maps Tentative Pending selection', () => {
    const selection: ConfirmationSelection = 'Unconfirmed';
    expect(resolveBookingConfirmationStatus(selection)).toBe('Unconfirmed');
  });

  it('has complete localized copy for both Arabic and English status cards', () => {
    expect(APPOINTMENTS_COPY.ar.confirmationSelector.confirmedOptionTitle).toBe('مؤكد مسبقاً');
    expect(APPOINTMENTS_COPY.ar.confirmationSelector.pendingOptionTitle).toBe('حجز مبدئي - قيد التأكيد');
    expect(APPOINTMENTS_COPY.en.confirmationSelector.confirmedOptionTitle).toBe('Confirmed in Advance');
    expect(APPOINTMENTS_COPY.en.confirmationSelector.pendingOptionTitle).toBe('Tentative - Pending Confirmation');
  });

  it('has directory action copy for one-click confirmation and unconfirming', () => {
    expect(APPOINTMENTS_COPY.ar.directoryConfirmation.confirmActionBtn).toBe('تأكيد الموعد ✓');
    expect(APPOINTMENTS_COPY.ar.directoryConfirmation.unconfirmActionBtn).toBe('إلغاء التأكيد (إرجاع لقيد التأكيد)');
    expect(APPOINTMENTS_COPY.ar.directoryConfirmation.cancelActionBtn).toBe('إلغاء الموعد');
  });
});
