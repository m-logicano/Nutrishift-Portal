import type {
  AppliedDiscountSummary,
  DiscountRuleStatus,
  DiscountValue,
  ServiceDiscountResolution,
  ServiceDiscountRule,
} from './discount.types';

/**
 * Computes the lifecycle status of a discount rule relative to a Cairo clinic date (YYYY-MM-DD).
 */
export function getDiscountRuleStatus(
  rule: Pick<ServiceDiscountRule, 'is_active' | 'valid_from' | 'valid_upto'>,
  todayIso: string
): DiscountRuleStatus {
  if (!rule.is_active) return 'disabled';
  if (todayIso < rule.valid_from) return 'scheduled';
  if (todayIso > rule.valid_upto) return 'expired';
  return 'active';
}

/**
 * Computes a clamped, rounded currency discount amount for a given base rate.
 */
export function computeDiscountAmount(baseRate: number, discount: DiscountValue): number {
  const safeBase = Math.max(0, baseRate);
  if (safeBase === 0) return 0;

  if (discount.kind === 'percent') {
    const pct = Math.min(100, Math.max(0, discount.value));
    return Math.min(safeBase, Math.round((safeBase * pct) / 100));
  }

  return Math.min(safeBase, Math.max(0, Math.round(discount.value)));
}

interface ScoredCandidate {
  rule: ServiceDiscountRule;
  discountAmount: number;
}

function compareCandidates(a: ScoredCandidate, b: ScoredCandidate): number {
  if (b.rule.priority !== a.rule.priority) {
    return b.rule.priority - a.rule.priority;
  }
  if (b.discountAmount !== a.discountAmount) {
    return b.discountAmount - a.discountAmount;
  }
  return a.rule.valid_upto.localeCompare(b.rule.valid_upto);
}

function matchesTargetService(
  rule: ServiceDiscountRule,
  serviceId: string,
  itemCode?: string
): boolean {
  if (rule.service_codes.includes(serviceId)) return true;
  if (itemCode && rule.service_codes.includes(itemCode)) return true;
  return false;
}

/**
 * Resolves the single winning temporary discount for a service on a target clinic date.
 * Overlap policy: highest priority wins -> largest discount amount -> earliest valid_upto.
 */
export function resolveServiceDiscount(params: {
  serviceId: string;
  itemCode?: string;
  baseRate: number;
  currency: 'EGP' | 'USD';
  targetDate: string;
  rules: readonly ServiceDiscountRule[];
}): ServiceDiscountResolution {
  const originalUnitRate = Math.max(0, params.baseRate);
  if (originalUnitRate === 0 || params.rules.length === 0) {
    return { originalUnitRate, discountAmount: 0, finalUnitRate: originalUnitRate };
  }

  const eligible = params.rules
    .filter((rule) => rule.currency === params.currency)
    .filter((rule) => getDiscountRuleStatus(rule, params.targetDate) === 'active')
    .filter((rule) => matchesTargetService(rule, params.serviceId, params.itemCode))
    .map((rule) => ({
      rule,
      discountAmount: computeDiscountAmount(originalUnitRate, rule.discount),
    }))
    .filter((candidate) => candidate.discountAmount > 0);

  if (eligible.length === 0) {
    return { originalUnitRate, discountAmount: 0, finalUnitRate: originalUnitRate };
  }

  eligible.sort(compareCandidates);
  const winner = eligible[0];
  const appliedDiscount: AppliedDiscountSummary = {
    rule_id: winner.rule.id,
    title: winner.rule.title,
    kind: winner.rule.discount.kind,
    value: winner.rule.discount.value,
    valid_upto: winner.rule.valid_upto,
    discount_amount: winner.discountAmount,
  };

  return {
    originalUnitRate,
    discountAmount: winner.discountAmount,
    finalUnitRate: Math.max(0, originalUnitRate - winner.discountAmount),
    appliedDiscount,
  };
}
