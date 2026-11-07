import { describe, it, expect } from 'vitest';
import { BookAppointmentInputSchema } from '../../../src/modules/appointments/application/book-appointment.action';

describe('US1: Receptionist Confirmation Toggle Specification', () => {
  describe('BookAppointmentInputSchema validation', () => {
    it('defaults custom_confirmation_status to Unconfirmed when omitted', () => {
      const parsed = BookAppointmentInputSchema.parse({
        practitionerId: 'dr-mahmoud-mostafa',
        catalogItemId: 'srv-consultation',
        appointmentDate: '2026-11-10',
        slotStartTime: '10:00',
      });

      expect(parsed.custom_confirmation_status).toBe('Unconfirmed');
    });

    it('accepts Confirmed status explicitly', () => {
      const parsed = BookAppointmentInputSchema.parse({
        practitionerId: 'dr-mahmoud-mostafa',
        catalogItemId: 'srv-consultation',
        appointmentDate: '2026-11-10',
        slotStartTime: '10:00',
        custom_confirmation_status: 'Confirmed',
      });

      expect(parsed.custom_confirmation_status).toBe('Confirmed');
    });

    it('accepts Unconfirmed status explicitly', () => {
      const parsed = BookAppointmentInputSchema.parse({
        practitionerId: 'dr-mahmoud-mostafa',
        catalogItemId: 'srv-consultation',
        appointmentDate: '2026-11-10',
        slotStartTime: '10:00',
        custom_confirmation_status: 'Unconfirmed',
      });

      expect(parsed.custom_confirmation_status).toBe('Unconfirmed');
    });

    it('rejects invalid confirmation statuses', () => {
      expect(() => {
        BookAppointmentInputSchema.parse({
          practitionerId: 'dr-mahmoud-mostafa',
          catalogItemId: 'srv-consultation',
          appointmentDate: '2026-11-10',
          slotStartTime: '10:00',
          custom_confirmation_status: 'InvalidStatus',
        });
      }).toThrow();
    });
  });

  describe('Reception Booking Confirmation Mapping Logic', () => {
    function resolveConfirmationStatus(isConfirmed?: boolean): 'Confirmed' | 'Unconfirmed' {
      return isConfirmed !== false ? 'Confirmed' : 'Unconfirmed';
    }

    it('defaults to Confirmed when isConfirmed is omitted (receptionist default)', () => {
      expect(resolveConfirmationStatus(undefined)).toBe('Confirmed');
    });

    it('returns Confirmed when isConfirmed is true', () => {
      expect(resolveConfirmationStatus(true)).toBe('Confirmed');
    });

    it('returns Unconfirmed when isConfirmed is false (receptionist toggled OFF)', () => {
      expect(resolveConfirmationStatus(false)).toBe('Unconfirmed');
    });
  });
});
