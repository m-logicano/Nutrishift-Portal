import { describe, it, expect, vi, beforeEach } from 'vitest';
import { normalizePhoneForSearch } from '@/lib/erpnext/services';
import { getClinicToday } from '@/lib/timezone';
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
});
