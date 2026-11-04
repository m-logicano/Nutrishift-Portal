import 'server-only';
import {
  CommissionRule,
} from '../../domain/accruals/accrual-types';
import { createDefaultCommissionRule } from '../../domain/accruals/commission-rules';
import {
  getClinicDefaults,
  updateClinicDefaults,
} from '../../clinic-settings';

export interface ICommissionRuleRepository {
  getAllRules(): Promise<Map<string, CommissionRule>>;
  getRuleByPractitionerId(practitionerId: string): Promise<CommissionRule>;
  saveRules(
    rules: Record<string, CommissionRule>,
    actor: { email: string; role: string }
  ): Promise<void>;
}

export class CommissionRulesRepository implements ICommissionRuleRepository {
  async getAllRules(): Promise<Map<string, CommissionRule>> {
    const defaults = await getClinicDefaults();
    const storedRules = defaults.practitionerCommissionRules || {};
    const rulesMap = new Map<string, CommissionRule>();

    for (const doc of defaults.activePractitioners) {
      if (!doc.active) continue;

      const rule = storedRules[doc.id] || createDefaultCommissionRule(doc.id, doc.name);
      rulesMap.set(doc.id, rule);
    }

    return rulesMap;
  }

  async getRuleByPractitionerId(practitionerId: string): Promise<CommissionRule> {
    const defaults = await getClinicDefaults();
    const storedRules = defaults.practitionerCommissionRules || {};

    if (storedRules[practitionerId]) {
      return storedRules[practitionerId];
    }

    const doc = defaults.activePractitioners.find((p) => p.id === practitionerId);
    return createDefaultCommissionRule(
      practitionerId,
      doc ? doc.name : practitionerId
    );
  }

  async saveRules(
    rules: Record<string, CommissionRule>,
    actor: { email: string; role: string }
  ): Promise<void> {
    const defaults = await getClinicDefaults();
    const merged = {
      ...defaults.practitionerCommissionRules,
      ...rules,
    };

    await updateClinicDefaults(
      { practitionerCommissionRules: merged },
      actor
    );
  }
}

export const commissionRulesRepo = new CommissionRulesRepository();
