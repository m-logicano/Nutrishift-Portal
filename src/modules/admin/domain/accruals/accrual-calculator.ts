import {
  CommissionRule,
  AccrualLineItem,
  PractitionerAccrualSummary,
  AccrualsOverviewMetrics,
} from './accrual-types';
import { resolveItemCommissionRule } from './commission-rules';

export interface SplitResult {
  appliedScheme: 'percentage' | 'fixed_fee';
  appliedRate: number;
  doctorShare: number;
  clinicMargin: number;
}

/**
 * Rounds a number to exactly two decimal places.
 */
function roundCurrency(val: number): number {
  return Math.round(val * 100) / 100;
}

/**
 * Pure calculation for fixed fee splits.
 */
function computeFixedSplit(amount: number, rate: number): number {
  if (amount >= 0) {
    return Math.min(amount, rate);
  }
  return Math.max(amount, -rate);
}

/**
 * Pure domain function calculating the split for an individual item.
 */
export function calculateItemSplit(
  item: { itemCode: string; amount: number },
  rule: CommissionRule
): SplitResult {
  const { scheme, rate } = resolveItemCommissionRule(rule, item.itemCode);

  const rawDoctorShare = scheme === 'percentage'
    ? (item.amount * rate) / 100
    : computeFixedSplit(item.amount, rate);

  const doctorShare = roundCurrency(rawDoctorShare);
  const clinicMargin = roundCurrency(item.amount - doctorShare);

  return {
    appliedScheme: scheme,
    appliedRate: rate,
    doctorShare,
    clinicMargin,
  };
}

/**
 * Pure helper initializing a practitioner summary accumulator.
 */
function createSummaryAccumulator(
  practitionerId: string,
  practitionerName: string,
  specialty?: string
): PractitionerAccrualSummary {
  return {
    practitionerId,
    practitionerName,
    specialty,
    totalEncounters: 0,
    grossCollected: 0,
    totalDoctorShare: 0,
    totalClinicMargin: 0,
    pendingDoctorShare: 0,
    settledDoctorShare: 0,
    effectiveCommissionRate: 0,
    payoutSupplierName: `${practitionerName} (Practitioner)`,
  };
}

/**
 * Aggregates a single line item into the summary accumulator.
 */
function accumulateSummaryItem(
  summary: PractitionerAccrualSummary,
  item: AccrualLineItem
): void {
  summary.totalEncounters += item.isReturn ? 0 : 1;
  summary.grossCollected = roundCurrency(summary.grossCollected + item.collectedAmount);
  summary.totalDoctorShare = roundCurrency(summary.totalDoctorShare + item.doctorShare);
  summary.totalClinicMargin = roundCurrency(summary.totalClinicMargin + item.clinicMargin);

  if (item.status === 'settled') {
    summary.settledDoctorShare = roundCurrency(summary.settledDoctorShare + item.doctorShare);
  } else {
    summary.pendingDoctorShare = roundCurrency(summary.pendingDoctorShare + item.doctorShare);
  }

  summary.effectiveCommissionRate = summary.grossCollected > 0
    ? roundCurrency((summary.totalDoctorShare / summary.grossCollected) * 100)
    : 0;
}

/**
 * Pure domain function aggregating line items into overview metrics and practitioner summaries.
 */
export function aggregateAccruals(
  lineItems: AccrualLineItem[],
  period: { startDate: string; endDate: string },
  activePractitioners: Array<{ id: string; name: string; specialty?: string }> = []
): {
  metrics: AccrualsOverviewMetrics;
  summaries: PractitionerAccrualSummary[];
} {
  const summaryMap = new Map<string, PractitionerAccrualSummary>();

  for (const doc of activePractitioners) {
    summaryMap.set(doc.id, createSummaryAccumulator(doc.id, doc.name, doc.specialty));
  }

  let totalGross = 0;
  let totalDoctor = 0;
  let totalClinic = 0;

  for (const item of lineItems) {
    totalGross += item.collectedAmount;
    totalDoctor += item.doctorShare;
    totalClinic += item.clinicMargin;

    let s = summaryMap.get(item.practitionerId);
    if (!s) {
      s = createSummaryAccumulator(item.practitionerId, item.practitionerName);
      summaryMap.set(item.practitionerId, s);
    }
    accumulateSummaryItem(s, item);
  }

  const summaries = Array.from(summaryMap.values());
  const pendingDisbursementsCount = summaries.filter((s) => s.pendingDoctorShare > 0).length;

  const totalGrossRevenue = roundCurrency(totalGross);
  const totalDoctorAccruals = roundCurrency(totalDoctor);
  const totalClinicMargin = roundCurrency(totalClinic);

  const averageCommissionSplitPercent = totalGrossRevenue > 0
    ? roundCurrency((totalDoctorAccruals / totalGrossRevenue) * 100)
    : 0;

  const metrics: AccrualsOverviewMetrics = {
    period,
    totalGrossRevenue,
    totalDoctorAccruals,
    totalClinicMargin,
    averageCommissionSplitPercent,
    activePractitionersCount: summaryMap.size,
    pendingDisbursementsCount,
    currency: 'EGP',
  };

  return { metrics, summaries };
}
