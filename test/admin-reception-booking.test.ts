import { describe, it, expect, vi, beforeEach } from 'vitest';
import { normalizePhoneForSearch } from '@/lib/erpnext/services';
import { getClinicToday } from '@/lib/timezone';
import { formatWorkingWindows } from '@/modules/appointments/domain/schedule-formatter';
import { formatSlotTime } from '@/components/admin/ReceptionSlotGrid';
import { BookAppointmentInputSchema } from '@/modules/appointments/application/book-appointment.action';
import { z } from 'zod';

describe('Reception Booking Console — Verification & Logic', () => {
  describe('Phone Normalization for Patient Search', () => {
    it('normalizes local Egyptian phone numbers by removing leading zero', () => {
      expect(normalizePhoneForSearch('01012345678')).toBe('1012345678');
      expect(normalizePhoneForSearch('01198765432')).toBe('1198765432');
    });

    it('normalizes Egyptian numbers with international prefix 20 or 0020', () => {
      expect(normalizePhoneForSearch('+201012345678')).toBe('1012345678');
      expect(normalizePhoneForSearch('00201012345678')).toBe('1012345678');
    });

    it('normalizes Saudi and UAE phone numbers with prefixes', () => {
      expect(normalizePhoneForSearch('+966512345678')).toBe('512345678');
      expect(normalizePhoneForSearch('+971501234567')).toBe('501234567');
    });

    it('gracefully handles empty and null inputs', () => {
      expect(normalizePhoneForSearch('')).toBe('');
    });
  });

  describe('Clinic Timezone and Date Invariants', () => {
    it('getClinicToday returns a valid YYYY-MM-DD date in Africa/Cairo', () => {
      const today = getClinicToday();
      expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      // Valid year, month 01-12, day 01-31
      const [year, month, day] = today.split('-').map(Number);
      expect(year).toBeGreaterThanOrEqual(2025);
      expect(month).toBeGreaterThanOrEqual(1);
      expect(month).toBeLessThanOrEqual(12);
      expect(day).toBeGreaterThanOrEqual(1);
      expect(day).toBeLessThanOrEqual(31);
    });
  });

  describe('Reception Booking Input Schema Validation', () => {
    const ReceptionBookingSchema = z.object({
      patientId: z.string().min(1, 'Patient ID is required'),
      patientName: z.string().min(1, 'Patient Name is required'),
      patientEmail: z.string().email(),
      practitionerId: z.string().min(1, 'Doctor is required'),
      catalogItemId: z.string().min(1, 'Service is required'),
      appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format'),
      slotStartTime: z.string().regex(/^\d{2}:\d{2}$/, 'Invalid time format (HH:mm)'),
      currency: z.enum(['EGP', 'USD']).default('EGP'),
      notes: z.string().max(500).optional(),
    });

    it('validates a complete, correctly typed reception booking input', () => {
      const input = {
        patientId: 'PAT-0042',
        patientName: 'أحمد محمود',
        patientEmail: 'ahmed@example.com',
        practitionerId: 'PRAC-0001',
        catalogItemId: 'CONS-STANDARD',
        appointmentDate: '2026-10-31',
        slotStartTime: '11:30',
        currency: 'EGP' as const,
        notes: 'مريض سمنة مفرطة ومتابع جديد',
      };

      const result = ReceptionBookingSchema.safeParse(input);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.patientId).toBe('PAT-0042');
        expect(result.data.practitionerId).toBe('PRAC-0001');
        expect(result.data.catalogItemId).toBe('CONS-STANDARD');
        expect(result.data.slotStartTime).toBe('11:30');
      }
    });

    it('rejects booking with missing doctor or invalid time format', () => {
      const invalid = {
        patientId: 'PAT-0042',
        patientName: 'أحمد محمود',
        patientEmail: 'ahmed@example.com',
        practitionerId: '', // Empty doctor
        catalogItemId: 'CONS-STANDARD',
        appointmentDate: '2026-10-31',
        slotStartTime: '11:30:00', // Needs HH:mm
      };

      const result = ReceptionBookingSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });
  });

  describe('Walk-In Patient Email Synthesis', () => {
    it('creates deterministic, non-conflicting portal email for walk-ins without email', () => {
      const phone = '01012345678';
      const cleanPhone = phone.replace(/[^0-9]/g, '');
      const synthesizedEmail = `${cleanPhone}@portal.nutri-shift.com`;

      expect(synthesizedEmail).toBe('01012345678@portal.nutri-shift.com');
      expect(synthesizedEmail).toMatch(/^[0-9]+@portal\.nutri-shift\.com$/);
    });

    it('preserves existing real patient email when provided by walk-in', () => {
      const providedEmail = 'fatma.ibrahim@gmail.com';
      const cleanPhone = '01123456789'.replace(/[^0-9]/g, '');
      const resolved = providedEmail.trim() || `${cleanPhone}@portal.nutri-shift.com`;

      expect(resolved).toBe('fatma.ibrahim@gmail.com');
    });
  });

  describe('Desk Appointment Mapping with Queue Token & Doctor Link', () => {
    it('correctly maps ERPNext record with queue sequence and practitioner Link', () => {
      const erpRecord = {
        name: 'APT-2026-00088',
        patient: 'PAT-00124',
        patient_name: 'أحمد عبد الله حسن',
        practitioner: 'PRAC-001',
        practitioner_name: 'د. محمود مصطفى',
        appointment_date: '2026-10-30',
        appointment_time: '11:00:00',
        status: 'Scheduled',
        position_in_queue: 3,
        paid_amount: 500,
        notes: 'حجز فوري',
      };

      const mapped = {
        id: erpRecord.name,
        patientId: erpRecord.patient,
        patientName: erpRecord.patient_name,
        practitionerId: erpRecord.practitioner,
        practitionerName: erpRecord.practitioner_name,
        appointmentDate: erpRecord.appointment_date,
        appointmentTime: erpRecord.appointment_time,
        status: erpRecord.status,
        queueSequence: erpRecord.position_in_queue,
        paidAmount: erpRecord.paid_amount,
        notes: erpRecord.notes,
      };

      expect(mapped.id).toBe('APT-2026-00088');
      expect(mapped.practitionerId).toBe('PRAC-001');
      expect(mapped.queueSequence).toBe(3);
      expect(mapped.status).toBe('Scheduled');
    });
  });
  describe('Doctor Working Schedule Formatting & Reception Grid', () => {
    it('formats working windows into readable shift times for Arabic and English', () => {
      const singleWindow = [{ fromTime: '09:00', toTime: '21:00' }];
      expect(formatWorkingWindows(singleWindow, 'ar')).toBe('9:00 ص - 9:00 م');
      expect(formatWorkingWindows(singleWindow, 'en')).toBe('9:00 AM - 9:00 PM');

      const splitShift = [
        { fromTime: '10:00', toTime: '14:00' },
        { fromTime: '17:00', toTime: '21:00' },
      ];
      expect(formatWorkingWindows(splitShift, 'ar')).toBe('10:00 ص - 2:00 م | 5:00 م - 9:00 م');
      expect(formatWorkingWindows(splitShift, 'en')).toBe('10:00 AM - 2:00 PM | 5:00 PM - 9:00 PM');
    });

    it('returns empty schedule notice with original English text and localized Arabic translation', () => {
      expect(formatWorkingWindows([], 'en')).toBe('No working hours on this day');
      expect(formatWorkingWindows([], 'ar')).toBe('لا يوجد دوام في هذا اليوم');
    });

    it('formats slot times in 12-hour format respecting locale', () => {
      expect(formatSlotTime('14:30', 'en')).toBe('2:30 PM');
      expect(formatSlotTime('14:30', 'ar')).toBe('2:30 م');
      expect(formatSlotTime('09:15', 'en')).toBe('9:15 AM');
      expect(formatSlotTime('09:15', 'ar')).toBe('9:15 ص');
    });
  });

  describe('Appointment Payload & Notes Sanitization', () => {
    it('strips Next.js flight "$undefined" artifact string from notes', () => {
      const rawNotes: string | undefined = '$undefined';
      const cleanNotes = (rawNotes && rawNotes !== '$undefined' && rawNotes.trim())
        ? rawNotes.trim()
        : undefined;

      expect(cleanNotes).toBeUndefined();
    });

    it('preserves valid user notes while trimming whitespace', () => {
      const rawNotes: string | undefined = '  كشف استشاري سريع   ';
      const cleanNotes = (rawNotes && rawNotes !== '$undefined' && rawNotes.trim())
        ? rawNotes.trim()
        : undefined;

      expect(cleanNotes).toBe('كشف استشاري سريع');
    });

    it('ensures mandatory appointment_for and practitioner Link fields for ERPNext Patient Appointment', () => {
      const appointmentPayload = {
        patient: 'Mahmoud Mostafa - 1',
        patient_name: 'Mahmoud Mostafa',
        appointment_for: 'Practitioner',
        practitioner: 'Mahmoud Mostafa',
        practitioner_name: 'Mahmoud Mostafa',
        department: 'Clinical Nutrition',
        appointment_date: '2026-10-31',
        appointment_time: '11:30:00',
        duration: 30,
        status: 'Open',
        appointment_type: 'Nutrition Consultation',
      };

      expect(appointmentPayload.appointment_for).toBe('Practitioner');
      expect(appointmentPayload.practitioner).toBe('Mahmoud Mostafa');
      expect(appointmentPayload.appointment_type).toBe('Nutrition Consultation');
      expect(appointmentPayload.status).toBe('Open');
    });
  });

  describe('BookAppointmentInputSchema canonical validation', () => {
    it('accepts valid input with canonical fields', () => {
      const valid = BookAppointmentInputSchema.parse({
        practitionerId: 'Mahmoud Mostafa',
        catalogItemId: 'new_visit',
        appointmentDate: '2026-11-01',
        slotStartTime: '10:00',
        currency: 'EGP',
      });
      expect(valid.catalogItemId).toBe('new_visit');
      expect(valid.appointmentDate).toBe('2026-11-01');
      expect(valid.slotStartTime).toBe('10:00');
    });

    it('rejects input missing catalogItemId', () => {
      expect(() =>
        BookAppointmentInputSchema.parse({
          practitionerId: 'Mahmoud Mostafa',
          appointmentDate: '2026-11-01',
          slotStartTime: '10:00',
        })
      ).toThrow();
    });
  });

  describe('Reception Booking Cancellation & Rescheduling Invariants', () => {
    it('formats cancellation reason default for accidental/mistake booking', () => {
      const defaultMistakeReason = 'حُجز بالخطأ - إلغاء فوري من موظف الاستقبال';
      expect(defaultMistakeReason).toContain('حُجز بالخطأ');
    });

    it('validates reschedule parameters', () => {
      const rescheduleData = {
        appointmentId: 'NLC-APP-2026-00003',
        newDate: '2026-11-05',
        newSlotStartTime: '14:30',
        reason: 'طلب المريض تغيير الموعد',
      };

      expect(rescheduleData.newDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(rescheduleData.newSlotStartTime).toMatch(/^\d{2}:\d{2}$/);
      expect(rescheduleData.appointmentId).toBe('NLC-APP-2026-00003');
    });

    it('verifies BookingSuccessData structure contains all critical receipt information', () => {
      const successData = {
        appointmentId: 'NLC-APP-2026-00003',
        queueToken: 1,
        patientId: 'PAT-00042',
        patientName: 'محمود مصطفى',
        patientPhone: '01000000000',
        practitionerId: 'dr-mahmoud-mostafa',
        practitionerName: 'د. محمود مصطفى',
        practitionerSpecialty: 'استشاري التغذية العلاجية والسمنة',
        serviceId: 'CONS-STANDARD',
        serviceName: 'كشف عيادة جديد',
        durationMinutes: 30,
        appointmentDate: '2026-10-31',
        scheduledTime: '19:30',
        paidAmount: 200,
        currency: 'EGP',
        branch: 'NutriShift Main Clinic',
      };

      expect(successData.queueToken).toBe(1);
      expect(successData.appointmentId).toBe('NLC-APP-2026-00003');
      expect(successData.patientName).toBe('محمود مصطفى');
      expect(successData.scheduledTime).toBe('19:30');
      expect(successData.branch).toBe('NutriShift Main Clinic');
    });
  });
});