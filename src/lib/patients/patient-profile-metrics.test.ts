import { describe, expect, it } from 'vitest';
import type { AppointmentDoc, PatientDoc } from '@/lib/erpnext/types';
import {
  computeClinicalFlags,
  computePatientAge,
  computeSubscriptionExpirySnapshot,
  computeVisitKpis,
} from './patient-profile-metrics';

const BASE_PATIENT: PatientDoc = {
  name: 'PAT-001',
  patient_name: 'Nourhan Ali',
  status: 'Active',
  custom_subscription_tier: 'free',
};

describe('patient-profile-metrics', () => {
  describe('computePatientAge', () => {
    const refDate = new Date('2026-11-18T10:00:00Z');

    it('returns exact age when birthday has already passed this year', () => {
      expect(computePatientAge('1994-05-10', refDate)).toBe(32);
    });

    it('subtracts 1 year when birthday has not yet occurred this year', () => {
      expect(computePatientAge('1994-12-20', refDate)).toBe(31);
    });

    it('handles ISO timestamp strings gracefully', () => {
      expect(computePatientAge('2000-11-18T00:00:00.000Z', refDate)).toBe(26);
    });

    it('returns null for missing, malformed, future, or out-of-bounds DOBs', () => {
      expect(computePatientAge(null, refDate)).toBeNull();
      expect(computePatientAge('', refDate)).toBeNull();
      expect(computePatientAge('not-a-date', refDate)).toBeNull();
      expect(computePatientAge('2030-01-01', refDate)).toBeNull();
      expect(computePatientAge('1850-01-01', refDate)).toBeNull();
    });
  });

  describe('computeSubscriptionExpirySnapshot', () => {
    const refDate = new Date('2026-11-18T10:00:00Z');

    it('classifies free tier cleanly regardless of expiry date', () => {
      const snap = computeSubscriptionExpirySnapshot('free', '2026-11-20', refDate);
      expect(snap).toEqual({
        tier: 'free',
        state: 'free',
        expiresAt: null,
        daysRemaining: null,
        isExpiringSoon: false,
        isExpired: false,
      });
    });

    it('classifies paid tier with missing expiry as no_expiry', () => {
      const snap = computeSubscriptionExpirySnapshot('vip', null, refDate);
      expect(snap.state).toBe('no_expiry');
      expect(snap.daysRemaining).toBeNull();
      expect(snap.isExpiringSoon).toBe(false);
      expect(snap.isExpired).toBe(false);
    });

    it('classifies paid tier expiring within 7 days as expiring_soon', () => {
      const snap = computeSubscriptionExpirySnapshot('elite', '2026-11-22', refDate);
      expect(snap.state).toBe('expiring_soon');
      expect(snap.daysRemaining).toBe(4);
      expect(snap.isExpiringSoon).toBe(true);
      expect(snap.isExpired).toBe(false);
    });

    it('classifies paid tier with >7 days remaining as active', () => {
      const snap = computeSubscriptionExpirySnapshot('vip', '2026-12-20', refDate);
      expect(snap.state).toBe('active');
      expect(snap.daysRemaining).toBe(32);
      expect(snap.isExpiringSoon).toBe(false);
      expect(snap.isExpired).toBe(false);
    });

    it('classifies past expiry date as expired', () => {
      const snap = computeSubscriptionExpirySnapshot('starter', '2026-11-10', refDate);
      expect(snap.state).toBe('expired');
      expect(snap.daysRemaining).toBe(-8);
      expect(snap.isExpired).toBe(true);
      expect(snap.isExpiringSoon).toBe(false);
    });
  });

  describe('computeVisitKpis', () => {
    const refDate = new Date('2026-11-18T10:00:00Z');

    it('aggregates counts, earliest upcoming visit, and latest completed visit accurately', () => {
      const appointments: AppointmentDoc[] = [
        {
          name: 'APT-1',
          patient: 'PAT-001',
          appointment_date: '2026-10-05',
          appointment_time: '10:00:00',
          practitioner_name: 'Dr. Sara',
          appointment_type: 'Follow-up',
          status: 'Closed',
        },
        {
          name: 'APT-2',
          patient: 'PAT-001',
          appointment_date: '2026-11-01',
          appointment_time: '12:00:00',
          practitioner_name: 'Dr. Sara',
          appointment_type: 'Follow-up',
          status: 'Closed',
        },
        {
          name: 'APT-3',
          patient: 'PAT-001',
          appointment_date: '2026-11-25',
          appointment_time: '15:00:00',
          practitioner_name: 'Dr. Mona',
          appointment_type: 'InBody Review',
          status: 'Scheduled',
        },
        {
          name: 'APT-4',
          patient: 'PAT-001',
          appointment_date: '2026-11-20',
          appointment_time: '09:30:00',
          practitioner_name: 'Dr. Ahmed',
          appointment_type: 'Initial Visit',
          status: 'Scheduled',
        },
        {
          name: 'APT-5',
          patient: 'PAT-001',
          appointment_date: '2026-10-20',
          appointment_time: '14:00:00',
          status: 'No-Show',
        },
      ];

      const kpis = computeVisitKpis(appointments, refDate);
      expect(kpis.totalVisits).toBe(5);
      expect(kpis.completedVisits).toBe(2);
      expect(kpis.upcomingVisits).toBe(2);
      expect(kpis.cancelledOrNoShowVisits).toBe(1);
      expect(kpis.lastCompletedDate).toBe('2026-11-01');
      expect(kpis.nextAppointment).toEqual({
        id: 'APT-4',
        date: '2026-11-20',
        time: '09:30:00',
        practitionerName: 'Dr. Ahmed',
        appointmentType: 'Initial Visit',
        status: 'Scheduled',
      });
    });

    it('returns zeroed KPIs for empty appointment arrays', () => {
      const kpis = computeVisitKpis([], refDate);
      expect(kpis).toEqual({
        totalVisits: 0,
        completedVisits: 0,
        upcomingVisits: 0,
        cancelledOrNoShowVisits: 0,
        nextAppointment: null,
        lastCompletedDate: null,
      });
    });
  });

  describe('computeClinicalFlags', () => {
    it('detects allergies, medical history, insurance, and family linkage after trimming whitespace', () => {
      const richPatient: PatientDoc = {
        ...BASE_PATIENT,
        allergies: '  Peanuts, Shellfish  ',
        medical_history: 'Hypothyroidism',
        custom_insurance_company: 'Bupa Egypt',
        custom_primary_patient: 'PAT-000',
      };

      expect(computeClinicalFlags(richPatient)).toEqual({
        hasAllergies: true,
        allergiesText: 'Peanuts, Shellfish',
        hasMedicalHistory: true,
        medicalHistoryText: 'Hypothyroidism',
        hasInsurance: true,
        hasFamilyLinkage: true,
      });
    });

    it('treats whitespace-only optional fields as absent', () => {
      const emptyPatient: PatientDoc = {
        ...BASE_PATIENT,
        allergies: '   ',
        medical_history: '',
        custom_insurance_company: '  ',
        custom_family_role: ' ',
      };

      expect(computeClinicalFlags(emptyPatient)).toEqual({
        hasAllergies: false,
        allergiesText: null,
        hasMedicalHistory: false,
        medicalHistoryText: null,
        hasInsurance: false,
        hasFamilyLinkage: false,
      });
    });
  });
});
