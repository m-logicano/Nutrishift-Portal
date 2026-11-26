import type { PatientClinicalProfile } from '@/config/clinical-profile';
import type {
  ClinicalActionRule,
  ConditionRuleLogic,
  ProposedClinicalAction,
  MedicalDossierSectionKey,
} from '../domain/clinical-action.types';

function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current === undefined || current === null || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

function evaluateSingleCondition(actual: unknown, logic: ConditionRuleLogic): boolean {
  const { operator, value: expected } = logic;

  switch (operator) {
    case 'truthy': {
      if (actual === undefined || actual === null) return false;
      if (typeof actual === 'string') return actual.trim().length > 0 && actual.toLowerCase() !== 'no' && actual.toLowerCase() !== 'false';
      if (typeof actual === 'boolean') return actual;
      if (typeof actual === 'number') return actual > 0;
      if (Array.isArray(actual)) return actual.length > 0;
      return Boolean(actual);
    }

    case 'eq': {
      if (typeof actual === 'string' && typeof expected === 'string') {
        return actual.trim().toLowerCase() === expected.trim().toLowerCase();
      }
      return actual === expected;
    }

    case 'neq': {
      if (typeof actual === 'string' && typeof expected === 'string') {
        return actual.trim().toLowerCase() !== expected.trim().toLowerCase();
      }
      return actual !== expected;
    }

    case 'gt': {
      const a = typeof actual === 'number' ? actual : parseFloat(String(actual));
      const b = typeof expected === 'number' ? expected : parseFloat(String(expected));
      return !isNaN(a) && !isNaN(b) && a > b;
    }

    case 'gte': {
      const a = typeof actual === 'number' ? actual : parseFloat(String(actual));
      const b = typeof expected === 'number' ? expected : parseFloat(String(expected));
      return !isNaN(a) && !isNaN(b) && a >= b;
    }

    case 'lt': {
      const a = typeof actual === 'number' ? actual : parseFloat(String(actual));
      const b = typeof expected === 'number' ? expected : parseFloat(String(expected));
      return !isNaN(a) && !isNaN(b) && a < b;
    }

    case 'lte': {
      const a = typeof actual === 'number' ? actual : parseFloat(String(actual));
      const b = typeof expected === 'number' ? expected : parseFloat(String(expected));
      return !isNaN(a) && !isNaN(b) && a <= b;
    }

    case 'contains': {
      if (Array.isArray(actual)) {
        const needle = String(expected || '').trim().toLowerCase();
        return actual.some((item) => String(item).trim().toLowerCase() === needle);
      }
      if (typeof actual === 'string') {
        const needle = String(expected || '').trim().toLowerCase();
        return actual.toLowerCase().includes(needle);
      }
      return false;
    }

    case 'in': {
      if (Array.isArray(expected)) {
        const needle = String(actual || '').trim().toLowerCase();
        return expected.some((item) => String(item).trim().toLowerCase() === needle);
      }
      return false;
    }

    default:
      return false;
  }
}

export function resolveTargetSection(rule: ClinicalActionRule): MedicalDossierSectionKey {
  for (const cond of rule.conditionLogic) {
    const f = cond.field.toLowerCase();
    if (f.startsWith('eatingbehavior.') || f === 'earlyhungerflag') return 'eatingBehavior';
    if (f.startsWith('dietarypreferences.')) return 'dietaryPreferences';
    if (f.startsWith('weighthistory.') || f.startsWith('latestvitals.') || f === 'targetweightkg') return 'weightHistory';
    if (f.startsWith('lifestyleactivity.')) return 'lifestyleActivity';
    if (f.startsWith('familyhistory.')) return 'familyHistory';
  }

  switch (rule.category) {
    case 'eating_behavior':
      return 'eatingBehavior';
    case 'anthropometry':
      return 'weightHistory';
    case 'lifestyle':
      return 'lifestyleActivity';
    case 'allergy':
    case 'medical_condition':
    default:
      return 'clinical';
  }
}

export function filterActionsForSection(
  actions: ProposedClinicalAction[],
  section: MedicalDossierSectionKey
): ProposedClinicalAction[] {
  return actions.filter((act) => {
    if (act.targetSection) {
      return act.targetSection === section;
    }
    switch (section) {
      case 'clinical':
        return act.category === 'medical_condition' || act.category === 'allergy';
      case 'eatingBehavior':
        return act.category === 'eating_behavior';
      case 'dietaryPreferences':
        return act.matchedCondition.startsWith('DIET_');
      case 'weightHistory':
        return act.category === 'anthropometry' || act.matchedCondition.startsWith('WEIGHT_');
      case 'lifestyleActivity':
        return act.category === 'lifestyle';
      case 'familyHistory':
        return act.matchedCondition.startsWith('FAMILY_');
      default:
        return false;
    }
  });
}

export function evaluateClinicalActions(
  profile: PatientClinicalProfile,
  rules: ClinicalActionRule[]
): ProposedClinicalAction[] {
  const actions: ProposedClinicalAction[] = [];

  const activeRules = rules.filter((r) => r.isActive);

  for (const rule of activeRules) {
    let allMatched = true;

    for (const cond of rule.conditionLogic) {
      const actualVal = getNestedValue(profile as unknown as Record<string, unknown>, cond.field);
      const isMatched = evaluateSingleCondition(actualVal, cond);
      if (!isMatched) {
        allMatched = false;
        break;
      }
    }

    if (allMatched) {
      actions.push({
        ruleId: rule.id,
        ruleName: rule.ruleName,
        category: rule.category,
        actionType: rule.actionType,
        titleAr: rule.actionTitleAr,
        titleEn: rule.actionTitleEn,
        descriptionAr: rule.actionDescriptionAr,
        descriptionEn: rule.actionDescriptionEn,
        dietaryTags: rule.dietaryTags,
        severity: rule.severity,
        matchedCondition: rule.targetConditionCode,
        targetSection: resolveTargetSection(rule),
      });
    }
  }

  // Sort by severity (critical first) then priority (ascending)
  const severityRank: Record<string, number> = {
    critical: 0,
    important: 1,
    advisory: 2,
  };

  return actions.sort((a, b) => {
    const sDiff = (severityRank[a.severity] ?? 2) - (severityRank[b.severity] ?? 2);
    if (sDiff !== 0) return sDiff;
    return 0;
  });
}
