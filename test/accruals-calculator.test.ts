import { describe, it, expect } from 'vitest';
import {
  calculateItemSplit,
  aggregateAccruals,
} from '@/modules/admin/domain/accruals/accrual-calculator';
import {
  CommissionRule,
  AccrualLineItem,
} from '@/modules/admin/domain/accruals/accrual-types';

describe('Accrual Calculator - calculateItemSplit', () => {
  const baseRule: CommissionRule = {
    practitionerId: 'doc_1',
    practitionerName: 'Dr. Nada Ahmed',
    defaultScheme: 'percentage',
    defaultRate: 60,
    itemOverrides: {
      inbody_test: {
        itemCode: 'inbody_test',
        itemName: 'InBody Analysis',
        scheme: 'percentage',
        rate: 30,
      },
      fixed_consult: {
        itemCode: 'fixed_consult',
        itemName: 'Fixed Consultation',
        scheme: 'fixed_fee',
        rate: 200,
      },
    },
    isActive: true,
  };

  it('calculates standard percentage split correctly', () => {
    const result = calculateItemSplit({ itemCode: 'general_consult', amount: 500 }, baseRule);
    expect(result.appliedScheme).toBe('percentage');
    expect(result.appliedRate).toBe(60);
    expect(result.doctorShare).toBe(300);
    expect(result.clinicMargin).toBe(200);
  });

  it('applies item override with different percentage rate', () => {
    const result = calculateItemSplit({ itemCode: 'inbody_test', amount: 300 }, baseRule);
    expect(result.appliedScheme).toBe('percentage');
    expect(result.appliedRate).toBe(30);
    expect(result.doctorShare).toBe(90);
    expect(result.clinicMargin).toBe(210);
  });

  it('applies fixed fee item override correctly', () => {
    const result = calculateItemSplit({ itemCode: 'fixed_consult', amount: 500 }, baseRule);
    expect(result.appliedScheme).toBe('fixed_fee');
    expect(result.appliedRate).toBe(200);
    expect(result.doctorShare).toBe(200);
    expect(result.clinicMargin).toBe(300);
  });

  it('handles fixed fee greater than collection amount gracefully', () => {
    const result = calculateItemSplit({ itemCode: 'fixed_consult', amount: 150 }, baseRule);
    expect(result.doctorShare).toBe(150);
    expect(result.clinicMargin).toBe(0);
  });

  it('handles percentage refund reversal correctly with negative values', () => {
    const result = calculateItemSplit({ itemCode: 'general_consult', amount: -500 }, baseRule);
    expect(result.doctorShare).toBe(-300);
    expect(result.clinicMargin).toBe(-200);
  });

  it('handles fixed fee refund reversal correctly with negative values', () => {
    const result = calculateItemSplit({ itemCode: 'fixed_consult', amount: -500 }, baseRule);
    expect(result.doctorShare).toBe(-200);
    expect(result.clinicMargin).toBe(-300);
  });

  it('handles zero-amount transaction correctly', () => {
    const result = calculateItemSplit({ itemCode: 'general_consult', amount: 0 }, baseRule);
    expect(result.doctorShare).toBe(0);
    expect(result.clinicMargin).toBe(0);
  });
});

describe('Accrual Calculator - aggregateAccruals', () => {
  const lineItems: AccrualLineItem[] = [
    {
      id: 'inv1-item1',
      postingDate: '2026-11-01',
      invoiceId: 'ACC-SINV-001',
      patientName: 'Ahmed Ali',
      practitionerId: 'doc_1',
      practitionerName: 'Dr. Nada Ahmed',
      itemCode: 'general_consult',
      itemName: 'Consultation',
      collectedAmount: 500,
      paymentMode: 'Cash',
      appliedScheme: 'percentage',
      appliedRate: 60,
      doctorShare: 300,
      clinicMargin: 200,
      isReturn: false,
      status: 'pending',
    },
    {
      id: 'inv2-item1',
      postingDate: '2026-11-01',
      invoiceId: 'ACC-SINV-002',
      patientName: 'Mona Zaki',
      practitionerId: 'doc_1',
      practitionerName: 'Dr. Nada Ahmed',
      itemCode: 'general_consult',
      itemName: 'Consultation',
      collectedAmount: 500,
      paymentMode: 'Credit Card',
      appliedScheme: 'percentage',
      appliedRate: 60,
      doctorShare: 300,
      clinicMargin: 200,
      isReturn: false,
      status: 'settled',
    },
    {
      id: 'inv3-item1',
      postingDate: '2026-11-01',
      invoiceId: 'ACC-SINV-003',
      patientName: 'Tarek Omar',
      practitionerId: 'doc_2',
      practitionerName: 'Dr. Mahmoud Mostafa',
      itemCode: 'vip_consult',
      itemName: 'VIP Session',
      collectedAmount: 1000,
      paymentMode: 'InstaPay',
      appliedScheme: 'percentage',
      appliedRate: 50,
      doctorShare: 500,
      clinicMargin: 500,
      isReturn: false,
      status: 'pending',
    },
    {
      id: 'inv4-refund',
      postingDate: '2026-11-02',
      invoiceId: 'ACC-SINV-004-RET',
      patientName: 'Ahmed Ali',
      practitionerId: 'doc_1',
      practitionerName: 'Dr. Nada Ahmed',
      itemCode: 'general_consult',
      itemName: 'Consultation Refund',
      collectedAmount: -500,
      paymentMode: 'Cash',
      appliedScheme: 'percentage',
      appliedRate: 60,
      doctorShare: -300,
      clinicMargin: -200,
      isReturn: true,
      status: 'pending',
    },
  ];

  it('aggregates total metrics and practitioner balances correctly with refund netting', () => {
    const period = { startDate: '2026-11-01', endDate: '2026-11-30' };
    const { metrics, summaries } = aggregateAccruals(lineItems, period, [
      { id: 'doc_1', name: 'Dr. Nada Ahmed' },
      { id: 'doc_2', name: 'Dr. Mahmoud Mostafa' },
    ]);

    // Total gross: 500 + 500 + 1000 - 500 = 1500
    expect(metrics.totalGrossRevenue).toBe(1500);
    // Total doctor: 300 + 300 + 500 - 300 = 800
    expect(metrics.totalDoctorAccruals).toBe(800);
    // Total clinic: 200 + 200 + 500 - 200 = 700
    expect(metrics.totalClinicMargin).toBe(700);
    expect(metrics.averageCommissionSplitPercent).toBeCloseTo(53.33, 1);

    const doc1 = summaries.find((s) => s.practitionerId === 'doc_1');
    expect(doc1).toBeDefined();
    // Gross: 500 + 500 - 500 = 500
    expect(doc1?.grossCollected).toBe(500);
    // Doctor share: 300 + 300 - 300 = 300
    expect(doc1?.totalDoctorShare).toBe(300);
    // Pending: 300 - 300 = 0
    expect(doc1?.pendingDoctorShare).toBe(0);
    // Settled: 300
    expect(doc1?.settledDoctorShare).toBe(300);

    const doc2 = summaries.find((s) => s.practitionerId === 'doc_2');
    expect(doc2).toBeDefined();
    expect(doc2?.grossCollected).toBe(1000);
    expect(doc2?.totalDoctorShare).toBe(500);
    expect(doc2?.pendingDoctorShare).toBe(500);
  });
});
