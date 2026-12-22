import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AI_CONFIG } from '@/config/ai';
import { registerAiWorkflowActions } from '@/modules/ai/application/workflow-actions';
import { registerCommunicationsWorkflowActions } from '@/modules/communications/application/workflow-actions';
import { WorkflowEngineService } from '@/modules/workflows/application/workflow-engine.service';
import { WorkflowRegistryService } from '@/modules/workflows/application/workflow-registry.service';
import { WorkflowDefinitionRepository } from '@/modules/workflows/infrastructure/repos/workflow-definition.repo';
import { WorkflowInstanceRepository } from '@/modules/workflows/infrastructure/repos/workflow-instance.repo';
import { WorkflowStepLogRepository } from '@/modules/workflows/infrastructure/repos/workflow-step-log.repo';
import { WorkflowWebhookRepository } from '@/modules/workflows/infrastructure/repos/workflow-webhook.repo';

describe('AI Workflow Center Integration (End-to-End DAG)', () => {
  let registry: WorkflowRegistryService;
  let definitionRepo: WorkflowDefinitionRepository;
  let instanceRepo: WorkflowInstanceRepository;
  let stepLogRepo: WorkflowStepLogRepository;
  let webhookRepo: WorkflowWebhookRepository;
  let engine: WorkflowEngineService;

  beforeEach(() => {
    registry = new WorkflowRegistryService();
    definitionRepo = new WorkflowDefinitionRepository();
    instanceRepo = new WorkflowInstanceRepository();
    stepLogRepo = new WorkflowStepLogRepository();
    webhookRepo = new WorkflowWebhookRepository();
    engine = new WorkflowEngineService(
      instanceRepo,
      definitionRepo,
      stepLogRepo,
      webhookRepo,
      registry
    );
  });

  it('executes ai.classify_and_route -> condition branch -> ai.extract_structured_json (nested $path + JSON Schema) -> ai.generate_text', async () => {
    const gatewayMock = {
      executeText: vi.fn().mockResolvedValue({
        data: 'Urgent clinical callback scheduled for patient Nadia.',
        providerKey: 'openai',
        accountId: 'acct-1',
        modelName: 'gpt-4o-mini',
        profileKey: AI_CONFIG.profileKeys.workflowDefaultText,
        usage: { promptTokens: 20, completionTokens: 12, totalTokens: 32, latencyMs: 50, estimatedCostUsd: 0 },
      }),
      executeStructured: vi.fn().mockImplementation(async (req) => {
        if (req.outputSpec.kind === 'zod') {
          return {
            data: { category: 'urgent', confidence: 0.96, rationale: 'High HbA1c detected' },
            providerKey: 'google_gemini',
            accountId: 'acct-gem',
            modelName: 'gemini-2.5-flash',
            profileKey: req.profileKey,
            usage: { promptTokens: 30, completionTokens: 15, totalTokens: 45, latencyMs: 60, estimatedCostUsd: 0 },
          };
        }
        // Simulate validateAgainstJsonSchema path via JSON Schema structured extraction
        return {
          data: { patientSummary: { riskLevel: 'critical', marker: 'HbA1c' } },
          providerKey: 'google_gemini',
          accountId: 'acct-gem',
          modelName: 'gemini-2.5-flash',
          profileKey: req.profileKey,
          usage: { promptTokens: 40, completionTokens: 18, totalTokens: 58, latencyMs: 70, estimatedCostUsd: 0 },
        };
      }),
    };

    registerAiWorkflowActions(registry, {
      gateway: gatewayMock,
      loadDocumentAttachment: async (docId) => ({
        fileBuffer: Buffer.from(`doc-${docId}`),
        mimeType: 'application/pdf',
      }),
    });
    registerCommunicationsWorkflowActions(registry);

    expect(registry.getTrigger(AI_CONFIG.workflowDomainEvents.rateLimited)).toBeDefined();
    expect(registry.getTrigger(AI_CONFIG.workflowDomainEvents.healthDegraded)).toBeDefined();
    expect(registry.getTrigger(AI_CONFIG.workflowDomainEvents.quotaThresholdReached)).toBeDefined();
    expect(registry.getTrigger(AI_CONFIG.workflowDomainEvents.executionFailed)).toBeDefined();

    const def = await definitionRepo.create({
      tenantId: 'nutrishift',
      name: 'AI Triage Pipeline',
      triggerEvent: 'investigations.result_extracted',
      isActive: true,
      astDefinition: {
        nodes: [
          {
            id: 'trig_1',
            type: 'trigger',
            position: { x: 0, y: 0 },
            data: { event: 'investigations.result_extracted' },
          },
          {
            id: 'classify_1',
            type: 'action',
            position: { x: 200, y: 0 },
            data: {
              actionId: 'ai.classify_and_route',
              params: {
                inputText: '{{summaryText}}',
                categories: ['urgent', 'routine'],
              },
            },
          },
          {
            id: 'cond_1',
            type: 'condition',
            position: { x: 400, y: 0 },
            data: { rule: { '==': [{ var: 'aiCategory' }, 'urgent'] } },
          },
          {
            id: 'extract_1',
            type: 'action',
            position: { x: 600, y: 0 },
            data: {
              actionId: 'ai.extract_structured_json',
              params: {
                documentIds: ['FILE-99'],
                jsonSchema: {
                  type: 'object',
                  properties: {
                    patientSummary: {
                      type: 'object',
                      properties: { riskLevel: { type: 'string' }, marker: { type: 'string' } },
                    },
                  },
                },
                outputKey: 'triageData',
              },
            },
          },
          {
            id: 'gen_1',
            type: 'action',
            position: { x: 800, y: 0 },
            data: {
              actionId: 'ai.generate_text',
              params: {
                promptTemplate: 'Compose clinician alert for {{triageData.patientSummary.riskLevel}} risk ({{triageData.patientSummary.marker}})',
                systemPromptOverride: '$triageData.patientSummary.riskLevel',
              },
            },
          },
        ],
        edges: [
          { id: 'e1', source: 'trig_1', target: 'classify_1' },
          { id: 'e2', source: 'classify_1', target: 'cond_1' },
          { id: 'e3', source: 'cond_1', target: 'extract_1', sourceHandle: 'true' },
          { id: 'e4', source: 'extract_1', target: 'gen_1' },
        ],
      },
    });

    const { instanceIds } = await engine.dispatchTriggerEvent({
      tenantId: 'nutrishift',
      event: 'investigations.result_extracted',
      payload: { summaryText: 'HbA1c 11.4% (Critical)' },
    });

    expect(instanceIds).toHaveLength(1);
    const instance = await instanceRepo.getById(instanceIds[0]);
    expect(instance?.status).toBe('COMPLETED');
    expect(instance?.current_context.aiCategory).toBe('urgent');
    expect(instance?.current_context.aiGeneratedText).toContain('Urgent clinical callback');

    // Verify nested $path resolution (`$triageData.patientSummary.riskLevel`) + template interpolation passed cleanly
    expect(gatewayMock.executeText).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'nutrishift',
        systemPromptOverride: 'critical',
        messages: [
          {
            role: 'user',
            content: 'Compose clinician alert for critical risk (HbA1c)',
          },
        ],
      })
    );

    const logs = await stepLogRepo.listByInstance(instanceIds[0]);
    expect(logs).toHaveLength(5);
    expect(def.id).toBeDefined();
  });

  it('fails cleanly via Zod safeParse when action params violate contract schema', async () => {
    registerAiWorkflowActions(registry);

    await definitionRepo.create({
      tenantId: 'nutrishift',
      name: 'Invalid Action Params Test',
      triggerEvent: 'ai.account_rate_limited',
      isActive: true,
      astDefinition: {
        nodes: [
          { id: 't1', type: 'trigger', position: { x: 0, y: 0 }, data: { event: 'ai.account_rate_limited' } },
          {
            id: 'a1',
            type: 'action',
            position: { x: 200, y: 0 },
            data: { actionId: 'ai.classify_and_route', params: { inputText: 'test', categories: ['only_one'] } },
          },
        ],
        edges: [{ id: 'e1', source: 't1', target: 'a1' }],
      },
    });

    const { instanceIds } = await engine.dispatchTriggerEvent({
      tenantId: 'nutrishift',
      event: 'ai.account_rate_limited',
      payload: {},
    });

    const inst = await instanceRepo.getById(instanceIds[0]);
    expect(inst?.status).toBe('FAILED');
    expect(inst?.error_message).toContain('Invalid parameters');
  });
});
