import type { ITemplateUsageProvider } from '@/modules/communications/domain/contracts/template-usage.port';
import type { TemplateUsageReferenceDTO } from '@/modules/communications/domain/templates/message-template.types';
import { templateUsageRegistry } from '@/modules/communications/infrastructure/templates/template-usage.registry';
import { assessmentFormCatalogRepository } from '@/modules/assessments/infrastructure/repositories/assessment-form-catalog.repo';
import { registeredAssetRepo } from '@/modules/resources/infrastructure/repos/registered-asset.repo';
import { workflowDefinitionRepo } from '@/modules/workflows/infrastructure/repos/workflow-definition.repo';

let bootstrapped = false;

const workflowTemplateUsageProvider: ITemplateUsageProvider = {
  providerId: 'workflows',
  async findUsages(tenantId, template): Promise<TemplateUsageReferenceDTO[]> {
    const defs = await workflowDefinitionRepo.listAll(tenantId).catch(() => []);
    const refs: TemplateUsageReferenceDTO[] = [];
    for (const wf of defs) {
      const ast = wf.ast_definition;
      const nodes = Array.isArray(ast?.nodes) ? ast.nodes : [];
      const matches = nodes.some((node: unknown) => {
        const data = (node as { data?: { params?: Record<string, unknown>; resourceId?: string; providerKey?: string } }).data;
        if (!data) return false;
        if (data.providerKey === 'message_template' && (data.resourceId === template.id || data.resourceId === template.slug)) {
          return true;
        }
        const tplRef = data.params?.templateKeyOrId ?? data.params?.templateKey;
        return (
          typeof tplRef === 'string' &&
          (tplRef === template.id || tplRef === template.slug || (template.templateKey && tplRef === template.templateKey))
        );
      });
      if (matches) {
        refs.push({
          sourceType: 'workflow',
          id: wf.id,
          name: wf.name,
          isActive: Boolean(wf.is_active),
        });
      }
    }
    return refs;
  },
};

const registeredAssetUsageProvider: ITemplateUsageProvider = {
  providerId: 'registered_assets',
  async findUsages(tenantId, template): Promise<TemplateUsageReferenceDTO[]> {
    const assets = await registeredAssetRepo.list(tenantId).catch(() => []);
    return assets
      .filter((a) => a.defaultTemplateId === template.id)
      .map((a) => ({
        sourceType: 'registered_asset',
        id: a.id,
        name: a.titleEn || a.titleAr,
        isActive: a.isActive,
        detail: a.slug,
      }));
  },
};

const assessmentFormUsageProvider: ITemplateUsageProvider = {
  providerId: 'assessment_forms',
  async findUsages(_tenantId, template): Promise<TemplateUsageReferenceDTO[]> {
    const forms = await assessmentFormCatalogRepository.listAll().catch(() => []);
    return forms
      .filter((f) => f.defaultTemplateId === template.id)
      .map((f) => ({
        sourceType: 'assessment_form',
        id: f.formId,
        name: f.titleEn || f.titleAr,
        isActive: f.isActive,
        detail: f.formId,
      }));
  },
};

/**
 * Registers cross-module template usage providers once at startup.
 * Keeps `src/modules/communications` strictly isolated from external modules.
 */
export function ensureTemplateUsageProvidersBootstrapped(): void {
  if (bootstrapped) return;
  templateUsageRegistry.register(workflowTemplateUsageProvider);
  templateUsageRegistry.register(registeredAssetUsageProvider);
  templateUsageRegistry.register(assessmentFormUsageProvider);
  bootstrapped = true;
}

export function resetTemplateUsageProvidersForTests(): void {
  templateUsageRegistry.clear();
  bootstrapped = false;
}
