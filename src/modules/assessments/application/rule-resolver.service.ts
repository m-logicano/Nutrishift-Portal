import { assessmentAssignmentRuleRepository } from '../infrastructure/repositories/assessment-assignment-rule.repo';
import { assessmentFormCatalogRepository } from '../infrastructure/repositories/assessment-form-catalog.repo';
import type {
  IAssessmentAssignmentRuleRepository,
  IAssessmentFormCatalogRepository,
} from './ports/assessment.ports';
import type {
  AssessmentFormDefinition,
  AssignmentMode,
  DispatchChannel,
  RuleMatchScope,
} from '../domain/assessment.types';

export interface ResolveAppointmentRulesInput {
  serviceId?: string | null;
  serviceType?: string | null;
  serviceTypes?: string[];
  modality?: string | null;
  appointmentType?: string | null;
}

export interface ResolvedFormAssignment {
  formId: string;
  ruleId: string;
  ruleName: string;
  assignmentMode: AssignmentMode;
  dispatchChannels: DispatchChannel[];
  priority: number;
  baseUrl?: string;
  urlParams?: AssessmentFormDefinition['urlParams'];
  formSchema?: AssessmentFormDefinition['formSchema'];
}

export class AssessmentRuleResolverService {
  constructor(
    private readonly ruleRepository: IAssessmentAssignmentRuleRepository = assessmentAssignmentRuleRepository,
    private readonly formCatalogRepository: IAssessmentFormCatalogRepository = assessmentFormCatalogRepository
  ) {}

  /**
   * Resolves all active assignment rules matching the given appointment parameters.
   * Deduplicates by formId keeping the rule with highest priority (lowest priority number),
   * skips inactive forms, and returns matching assignments sorted by priority ASC.
   */
  async resolveFormsForAppointment(
    input: ResolveAppointmentRulesInput
  ): Promise<ResolvedFormAssignment[]> {
    const [activeRules, activeForms] = await Promise.all([
      this.ruleRepository.listAll({ activeOnly: true }),
      this.formCatalogRepository.listAll({ activeOnly: true }),
    ]);

    if (activeRules.length === 0 || activeForms.length === 0) {
      return [];
    }

    const formDefMap = new Map<string, AssessmentFormDefinition>(
      activeForms.map((f: AssessmentFormDefinition) => [f.formId, f])
    );

    // Normalize input modality
    const rawModality = input.modality?.toLowerCase().trim();
    const normalizedModality =
      rawModality === 'online' || rawModality === 'online-care'
        ? 'online-care'
        : rawModality === 'clinic' || rawModality === 'physical-clinic'
        ? 'physical-clinic'
        : rawModality;

    const matchedAssignments: ResolvedFormAssignment[] = [];

    for (const rule of activeRules) {
      const formDef = formDefMap.get(rule.formId);
      if (!rule.isActive || !formDef) {
        continue;
      }

      const isMatch = this.evaluateMatch(rule.matchScope, rule.matchValue, input, normalizedModality);
      if (isMatch) {
        matchedAssignments.push({
          formId: rule.formId,
          ruleId: rule.id,
          ruleName: rule.ruleName,
          assignmentMode: rule.assignmentMode,
          dispatchChannels: rule.dispatchChannels,
          priority: rule.priority,
          baseUrl: formDef.baseUrl,
          urlParams: formDef.urlParams,
          formSchema: formDef.formSchema,
        });
      }
    }

    // Deduplicate by formId keeping lowest priority number (highest precedence)
    const formMap = new Map<string, ResolvedFormAssignment>();
    for (const item of matchedAssignments) {
      const existing = formMap.get(item.formId);
      if (!existing || item.priority < existing.priority) {
        formMap.set(item.formId, item);
      }
    }

    // Sort by priority ASC
    return Array.from(formMap.values()).sort((a, b) => a.priority - b.priority);
  }

  private evaluateMatch(
    scope: RuleMatchScope,
    matchValue: string | null | undefined,
    input: ResolveAppointmentRulesInput,
    normalizedModality?: string
  ): boolean {
    if (scope === 'all_appointments') {
      return true;
    }

    const targetVal = matchValue?.toLowerCase().trim();
    if (!targetVal) return false;

    if (scope === 'service_type') {
      if (input.serviceType && input.serviceType.toLowerCase().trim() === targetVal) {
        return true;
      }
      if (input.serviceTypes && input.serviceTypes.some((s) => s.toLowerCase().trim() === targetVal)) {
        return true;
      }
      return false;
    }

    if (scope === 'service_id') {
      return Boolean(input.serviceId && input.serviceId.toLowerCase().trim() === targetVal);
    }

    if (scope === 'appointment_modality') {
      return Boolean(normalizedModality && normalizedModality === targetVal);
    }

    if (scope === 'appointment_type') {
      return Boolean(input.appointmentType && input.appointmentType.toLowerCase().trim() === targetVal);
    }

    return false;
  }
}

export const assessmentRuleResolverService = new AssessmentRuleResolverService();
