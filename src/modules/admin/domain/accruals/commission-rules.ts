import {
  CommissionRule,
  CommissionScheme,
} from './accrual-types';

export interface ResolvedRule {
  scheme: CommissionScheme;
  rate: number;
}

/**
 * Resolves the applicable commission scheme and rate for a given catalog item.
 * Evaluates item-specific overrides first before falling back to the doctor's default rate.
 */
export function resolveItemCommissionRule(
  rule: CommissionRule,
  itemCode: string
): ResolvedRule {
  const override = rule.itemOverrides[itemCode];
  if (override) {
    return {
      scheme: override.scheme,
      rate: override.rate,
    };
  }

  return {
    scheme: rule.defaultScheme,
    rate: rule.defaultRate,
  };
}

/**
 * Creates a standard fallback commission contract for a practitioner.
 */
export function createDefaultCommissionRule(
  practitionerId: string,
  practitionerName: string,
  defaultRate = 50,
  defaultScheme: CommissionScheme = 'percentage'
): CommissionRule {
  return {
    practitionerId,
    practitionerName,
    defaultScheme,
    defaultRate,
    itemOverrides: {},
    isActive: true,
    notes: null,
  };
}
