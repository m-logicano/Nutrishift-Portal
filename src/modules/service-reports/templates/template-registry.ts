import {
  DocumentCategorySchema,
  type ITemplateRegistry,
  type ServiceReportTemplate,
} from '../domain/service-report-template.types';

/**
 * Thrown when querying an unknown diagnostic service report template.
 */
export class UnknownServiceReportTemplateError extends Error {
  constructor(identifier: string) {
    super(`ServiceReportTemplateRegistry: no template found for "${identifier}".`);
    this.name = 'UnknownServiceReportTemplateError';
  }
}

/**
 * Open/Closed registry storing validated ServiceReportTemplate definitions.
 */
class ServiceReportTemplateRegistryImpl implements ITemplateRegistry {
  private readonly byTemplateId = new Map<string, ServiceReportTemplate>();
  private readonly byServiceCode = new Map<string, ServiceReportTemplate>();

  /** Validates and registers a template by both templateId and serviceCode. */
  register(template: ServiceReportTemplate): void {
    const parsedCategory = DocumentCategorySchema.safeParse(template.documentCategory);
    if (!parsedCategory.success) {
      throw new Error(
        `Invalid documentCategory "${template.documentCategory}" on template "${template.templateId}".`
      );
    }
    if (template.fields.length === 0) {
      throw new Error(`Template "${template.templateId}" must define at least one field.`);
    }
    this.byTemplateId.set(template.templateId, template);
    this.byServiceCode.set(template.serviceCode, template);
  }

  /** Looks up a template by templateId, failing loud if unregistered. */
  getByTemplateId(templateId: string): ServiceReportTemplate {
    const found = this.byTemplateId.get(templateId);
    if (!found) {
      throw new UnknownServiceReportTemplateError(templateId);
    }
    return found;
  }

  /** Finds a template mapped to an ERPNext service item code, or null if unmapped. */
  getByServiceCode(serviceCode: string): ServiceReportTemplate | null {
    return this.byServiceCode.get(serviceCode) ?? null;
  }

  /** Returns all currently registered service report templates. */
  listAll(): readonly ServiceReportTemplate[] {
    return Array.from(this.byTemplateId.values());
  }
}

export const serviceReportTemplateRegistry: ITemplateRegistry =
  new ServiceReportTemplateRegistryImpl();
