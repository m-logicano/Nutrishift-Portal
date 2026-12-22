import { formulaRegistry } from '../domain/formulas/formula-registry';
import { registerBodyCompositionFormulas } from '../domain/formulas/body-composition.calc';
import type { ServiceReportTemplate } from '../domain/service-report-template.types';
import { ensureSyncAdaptersRegistered } from '../infrastructure/sync-adapters/register-adapters';
import { syncAdapterRegistry } from '../infrastructure/sync-adapter-registry';
import { INBODY_H30_BASIC_TEMPLATE } from './inbody-h30-basic.template';
import { INBODY_H40_BASIC_TEMPLATE } from './inbody-h40-basic.template';
import { OMRON_BF511_TEMPLATE } from './omron-bf511.template';
import { serviceReportTemplateRegistry } from './template-registry';

function validateTemplateFormulas(template: ServiceReportTemplate): void {
  for (const field of template.fields) {
    if (field.computedFormula && !formulaRegistry.has(field.computedFormula)) {
      throw new Error(
        `Template "${template.templateId}" field "${field.key}" references unregistered formula "${field.computedFormula}".`
      );
    }
  }
}

function validateTemplateSyncRules(
  template: ServiceReportTemplate,
  fieldKeys: ReadonlySet<string>,
  targetChecker?: { readonly has: (targetId: string) => boolean }
): void {
  for (const rule of template.syncRules) {
    if (targetChecker && !targetChecker.has(rule.targetId)) {
      throw new Error(
        `Template "${template.templateId}" references unregistered sync target "${rule.targetId}".`
      );
    }
    for (const sourceFieldKey of Object.values(rule.fieldMapping)) {
      if (sourceFieldKey && !fieldKeys.has(sourceFieldKey)) {
        throw new Error(
          `Template "${template.templateId}" sync rule "${rule.targetId}" maps unknown field "${sourceFieldKey}".`
        );
      }
    }
  }
}

/**
 * Validates that every computedFormula, syncRules[].targetId, and fieldMapping entry
 * on a template resolves strictly against registered formulas, sync adapters, and fields.
 */
export function validateTemplateInvariants(
  template: ServiceReportTemplate,
  targetChecker?: { readonly has: (targetId: string) => boolean }
): void {
  const fieldKeys = new Set(template.fields.map((field) => field.key));
  validateTemplateFormulas(template);
  validateTemplateSyncRules(template, fieldKeys, targetChecker);
}

/**
 * Startup registration guard verifying every template in a registry has valid formulas,
 * valid field mappings, and a matching ISyncAdapter registered for every syncRule targetId.
 */
export function validateRegisteredTemplatesAgainstAdapters(
  templates: readonly ServiceReportTemplate[] = serviceReportTemplateRegistry.listAll(),
  targetChecker: { readonly has: (targetId: string) => boolean } = syncAdapterRegistry
): void {
  for (const template of templates) {
    validateTemplateInvariants(template, targetChecker);
  }
}

/**
 * Bootstraps formulas, adapters, and built-in diagnostic service templates once,
 * enforcing full template-to-adapter invariant verification at startup.
 */
export function ensureServiceReportTemplatesRegistered(): void {
  registerBodyCompositionFormulas();
  ensureSyncAdaptersRegistered();
  validateTemplateInvariants(INBODY_H30_BASIC_TEMPLATE, syncAdapterRegistry);
  validateTemplateInvariants(INBODY_H40_BASIC_TEMPLATE, syncAdapterRegistry);
  validateTemplateInvariants(OMRON_BF511_TEMPLATE, syncAdapterRegistry);
  serviceReportTemplateRegistry.register(INBODY_H30_BASIC_TEMPLATE);
  serviceReportTemplateRegistry.register(INBODY_H40_BASIC_TEMPLATE);
  serviceReportTemplateRegistry.register(OMRON_BF511_TEMPLATE);
  validateRegisteredTemplatesAgainstAdapters(
    serviceReportTemplateRegistry.listAll(),
    syncAdapterRegistry
  );
}
