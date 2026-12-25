import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WORKFLOW_DOMAIN_EVENTS } from '@/config/workflows';
import { registerAllResourceProviders } from '@/lib/bootstrap/register-resource-providers';
import { registeredAssetRepo } from '@/modules/resources/infrastructure/repos/registered-asset.repo';
import { resourceCategoryRepo } from '@/modules/resources/infrastructure/repos/resource-category.repo';
import { resourceProviderRegistry } from '@/modules/resources/infrastructure/resource-provider.registry';
import { validateWorkflowAst } from '../../domain/ast-validator';
import { workflowDefinitionRepo } from '../../infrastructure/repos/workflow-definition.repo';
import { workflowInstanceRepo } from '../../infrastructure/repos/workflow-instance.repo';
import { workflowStepLogRepo } from '../../infrastructure/repos/workflow-step-log.repo';
import { WorkflowEngineService } from '../workflow-engine.service';
import { WorkflowRegistryService } from '../workflow-registry.service';
import { z } from 'zod';

const TENANT_ID = 'tenant_wf_test';

vi.mock('@/lib/queue/client', () => ({
  workflowQueue: {
    add: vi.fn().mockResolvedValue({ id: 'job_1' }),
  },
}));

describe('Workflow ResourceNode & Manual Trigger', () => {
  let registry: WorkflowRegistryService;
  let engine: WorkflowEngineService;

  beforeEach(() => {
    resourceProviderRegistry.clear();
    registerAllResourceProviders(resourceProviderRegistry);
    resourceCategoryRepo.clear();
    registeredAssetRepo.clear();
    workflowDefinitionRepo.clearInMemoryStore();
    workflowInstanceRepo.clearInMemoryStore();
    registry = new WorkflowRegistryService();
    engine = new WorkflowEngineService(
      workflowInstanceRepo,
      workflowDefinitionRepo,
      workflowStepLogRepo,
      undefined,
      registry
    );
  });

  it('rejects duplicate outputNamespace across ResourceNodes in AST validation', () => {
    const result = validateWorkflowAst({
      nodes: [
        { id: 't1', type: 'trigger', position: { x: 0, y: 0 }, data: { event: 'ev' } },
        {
          id: 'r1',
          type: 'resource',
          position: { x: 0, y: 100 },
          data: {
            selectionMode: 'specific',
            providerKey: 'dynamic_link',
            resourceId: 'public_booking',
            outputNamespace: 'link',
            requiredTags: [],
          },
        },
        {
          id: 'r2',
          type: 'resource',
          position: { x: 0, y: 200 },
          data: {
            selectionMode: 'specific',
            providerKey: 'dynamic_link',
            resourceId: 'portal_dashboard',
            outputNamespace: 'link',
            requiredTags: [],
          },
        },
      ],
      edges: [
        { id: 'e1', source: 't1', target: 'r1' },
        { id: 'e2', source: 'r1', target: 'r2' },
      ],
    });

    expect(result.isValid).toBe(false);
    expect(result.errors.some((e) => e.includes('Duplicate resource outputNamespace'))).toBe(true);
  });

  it('executes ResourceNode and forwards resolved variant output into downstream action on manual trigger', async () => {
    const cat = await resourceCategoryRepo.upsert(
      TENANT_ID,
      {
        slug: 'books',
        nameAr: 'كتب',
        nameEn: 'Books',
        iconKey: 'book_open',
        colorTone: 'forest',
        sortOrder: 1,
        isActive: true,
      },
      'admin'
    );
    const book = await registeredAssetRepo.upsert(
      TENANT_ID,
      {
        categoryId: cat.id,
        slug: 'tips-book',
        resourceKind: 'book',
        titleAr: 'كتاب النصائح',
        titleEn: 'Tips Book',
        tags: [],
        deliveryMode: 'direct_download',
        autoConvertDriveUrl: true,
        metadata: {},
        isActive: true,
        variants: [
          {
            variantKey: 'male',
            labelAr: 'رجال',
            labelEn: 'Male',
            matchDimension: 'sex',
            matchValue: 'Male',
            url: 'https://drive.google.com/file/d/MALEBOOKID12345/view',
            priority: 10,
            isActive: true,
          },
        ],
      },
      'admin'
    );

    const captured: Array<Record<string, unknown>> = [];
    registry.registerAction({
      id: 'test.capture',
      module: 'test',
      label: 'Capture',
      description: 'Captures resolved variables',
      inputSchema: z.object({ guideUrl: z.string() }),
      execute: async (input) => {
        captured.push(input);
        return { success: true, output: { saved: true } };
      },
    });

    const def = await workflowDefinitionRepo.create({
      tenantId: TENANT_ID,
      name: 'Manual Book Send',
      triggerEvent: WORKFLOW_DOMAIN_EVENTS.PATIENT_MANUAL_TRIGGERED,
      triggerMode: 'both',
      isActive: true,
      astDefinition: {
        nodes: [
          { id: 't1', type: 'trigger', position: { x: 0, y: 0 }, data: { event: WORKFLOW_DOMAIN_EVENTS.PATIENT_MANUAL_TRIGGERED } },
          {
            id: 'r1',
            type: 'resource',
            position: { x: 0, y: 100 },
            data: {
              selectionMode: 'specific',
              providerKey: 'registered_asset',
              resourceId: book.id,
              variantSelector: '$patientSex',
              outputNamespace: 'guide',
              requiredTags: [],
              failIfUnmatched: true,
            },
          },
          {
            id: 'a1',
            type: 'action',
            position: { x: 0, y: 200 },
            data: {
              actionId: 'test.capture',
              params: { guideUrl: '$guide.directDownloadUrl' },
            },
          },
        ],
        edges: [
          { id: 'e1', source: 't1', target: 'r1' },
          { id: 'e2', source: 'r1', target: 'a1' },
        ],
      },
    });

    const run1 = await engine.dispatchManualWorkflow({
      tenantId: TENANT_ID,
      workflowId: def.id,
      patientId: 'PAT-1',
      dedupKey: 'manual:once-1',
      payload: { patientName: 'Ali', patientSex: 'Male', locale: 'en' },
    });

    expect(run1.duplicate).toBe(false);
    expect(run1.status).toBe('COMPLETED');
    expect(captured[0]).toEqual({
      guideUrl: 'https://drive.google.com/uc?export=download&id=MALEBOOKID12345',
    });

    const run2 = await engine.dispatchManualWorkflow({
      tenantId: TENANT_ID,
      workflowId: def.id,
      patientId: 'PAT-1',
      dedupKey: 'manual:once-1',
      payload: { patientName: 'Ali', patientSex: 'Male', locale: 'en' },
    });
    expect(run2.duplicate).toBe(true);
    expect(captured).toHaveLength(1);
  });
});
