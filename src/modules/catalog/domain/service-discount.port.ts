import type { SaveServiceDiscountInput, ServiceDiscountRule } from './discount.types';

/**
 * Port interface isolating temporary service discount persistence from ERPNext Pricing Rule.
 */
export interface ServiceDiscountPort {
  listRules(): Promise<ServiceDiscountRule[]>;
  getRuleById(id: string): Promise<ServiceDiscountRule | null>;
  saveRule(input: SaveServiceDiscountInput): Promise<ServiceDiscountRule>;
  setRuleActive(
    id: string,
    isActive: boolean,
    expectedModified?: string
  ): Promise<ServiceDiscountRule>;
  deleteRule(id: string): Promise<void>;
}
