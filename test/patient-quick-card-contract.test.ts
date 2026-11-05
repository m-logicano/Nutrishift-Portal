import { describe, it, expect } from 'vitest';
import {
  PatientQuickCardDataSchema,
  PatientQuickCardPropsSchema,
  AppointmentStatusSchema,
} from '../specs/015-quick-medical-card-redesign/contracts/patient-quick-card.contract';
import { PATIENT_QUICK_CARD_CONFIG } from '../src/config/patient-quick-card';

describe('Patient Quick Card Contract & Config Validation', () => {
  it('validates a valid patient quick card payload', () => {
    const validData = {
      patientId: 'PT-2026-0842',
      patientName: 'سارة أحمد النجار',
      phone: '01098765432',
      age: 34,
      sex: 'Female',
      subscriptionTier: 'VIP',
      insuranceCompany: 'بوبا للتأمين الطبي',
      insurancePolicyNo: 'POL-9921',
      currentAppointment: {
        id: 'APT-2026-0042',
        date: '2026-11-04',
        time: '11:00:00',
        queueSequence: 3,
        status: 'Checked In',
        practitionerName: 'د. سارة عثمان',
        serviceName: 'كشف تغذية إكلينيكية',
        checkInTimestamp: '2026-11-04 10:45:12',
      },
      lifetimeStats: {
        totalAppointmentsCount: 8,
        totalSpendEGP: 4200,
        outstandingBalanceEGP: 0,
        hasOutstandingDebt: false,
        recentInvoices: [
          {
            name: 'ACC-SINV-2026-0842',
            postingDate: '2026-10-15',
            grandTotal: 500,
            outstandingAmount: 0,
          },
        ],
      },
    };

    const parsed = PatientQuickCardDataSchema.safeParse(validData);
    expect(parsed.success).toBe(true);
  });

  it('rejects invalid appointment status', () => {
    const invalidStatus = 'Random Unknown Status';
    const parsed = AppointmentStatusSchema.safeParse(invalidStatus);
    expect(parsed.success).toBe(false);
  });

  it('validates props schema correctly', () => {
    const validProps = {
      open: true,
      patientId: 'PT-1234',
      appointmentId: 'APT-5678',
    };
    expect(PatientQuickCardPropsSchema.safeParse(validProps).success).toBe(true);

    const nullPatientProps = {
      open: false,
      patientId: null,
    };
    expect(PatientQuickCardPropsSchema.safeParse(nullPatientProps).success).toBe(true);
  });

  it('verifies centralized configuration conforms to Rule §2 (No Hardcoded Values)', () => {
    expect(PATIENT_QUICK_CARD_CONFIG.layout.modalMaxWidth).toContain('max-w-5xl');
    expect(PATIENT_QUICK_CARD_CONFIG.copy.tabs.overview).toBe('إجراءات الكشف والمسار السريري');
    expect(PATIENT_QUICK_CARD_CONFIG.copy.tabs.financial).toBe('المعاملات المالية والتحصيل');
    expect(PATIENT_QUICK_CARD_CONFIG.statusMap['Checked In'].label).toBe('حاضر بالعيادة');
    expect(PATIENT_QUICK_CARD_CONFIG.statusMap['In Examination'].label).toBe('داخل غرفة الكشف');
  });
});
