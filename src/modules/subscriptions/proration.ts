import { differenceInDays, parseISO } from 'date-fns';

export interface ProrationInput {
  currentPlanPriceEGP: number;
  currentPlanPriceUSD: number;
  newPlanPriceEGP: number;
  newPlanPriceUSD: number;
  cycleStartDate: string | Date;
  cycleEndDate: string | Date;
  upgradeDate?: string | Date;
}

export interface ProrationResult {
  totalCycleDays: number;
  usedDays: number;
  remainingDays: number;
  unusedValueEGP: number;
  unusedValueUSD: number;
  amountDueEGP: number;
  amountDueUSD: number;
  isUpgrade: boolean;
  creditAppliedEGP: number;
  creditAppliedUSD: number;
}

function toDate(d: string | Date): Date {
  return typeof d === 'string' ? parseISO(d) : d;
}

/**
 * Computes proration credit and amount due for subscription changes.
 * Pure function: deterministic calculation based on active cycle days.
 */
export function computeProration(input: ProrationInput): ProrationResult {
  const {
    currentPlanPriceEGP,
    currentPlanPriceUSD,
    newPlanPriceEGP,
    newPlanPriceUSD,
    cycleStartDate,
    cycleEndDate,
    upgradeDate = new Date(),
  } = input;

  const start = toDate(cycleStartDate);
  const end = toDate(cycleEndDate);
  const now = toDate(upgradeDate);

  const totalCycleDays = differenceInDays(end, start);
  if (totalCycleDays <= 0) {
    throw new Error('Invalid cycle boundaries: cycleEndDate must be after cycleStartDate');
  }

  const usedDays = Math.max(0, Math.min(totalCycleDays, differenceInDays(now, start)));
  const remainingDays = Math.max(0, differenceInDays(end, now));

  // Compute prorated unused value from the current plan
  const dailyRateEGP = currentPlanPriceEGP / totalCycleDays;
  const dailyRateUSD = currentPlanPriceUSD / totalCycleDays;

  const unusedValueEGP = Math.round(dailyRateEGP * remainingDays);
  const unusedValueUSD = Math.round(dailyRateUSD * remainingDays);

  const amountDueEGP = Math.max(0, newPlanPriceEGP - unusedValueEGP);
  const amountDueUSD = Math.max(0, newPlanPriceUSD - unusedValueUSD);

  const creditAppliedEGP = Math.min(newPlanPriceEGP, unusedValueEGP);
  const creditAppliedUSD = Math.min(newPlanPriceUSD, unusedValueUSD);

  const isUpgrade = newPlanPriceEGP >= currentPlanPriceEGP;

  return {
    totalCycleDays,
    usedDays,
    remainingDays,
    unusedValueEGP,
    unusedValueUSD,
    amountDueEGP,
    amountDueUSD,
    isUpgrade,
    creditAppliedEGP,
    creditAppliedUSD,
  };
}
