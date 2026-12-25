import {
  workflowDefinitionRepo,
  WorkflowDefinitionRepository,
  CreateWorkflowDefinitionInput,
  UpdateWorkflowDefinitionInput,
} from '../infrastructure/repos/workflow-definition.repo';
import {
  workflowInstanceRepo,
  WorkflowInstanceRepository,
} from '../infrastructure/repos/workflow-instance.repo';
import { validateWorkflowAst } from '../domain/ast-validator';
import {
  WorkflowDefinitionEntity,
  WorkflowInFlightError,
  WorkflowNotFoundError,
} from '../domain/types';

export class WorkflowDefinitionService {
  constructor(
    private readonly repo: WorkflowDefinitionRepository = workflowDefinitionRepo,
    private readonly instanceRepo: WorkflowInstanceRepository = workflowInstanceRepo
  ) {}

  async createWorkflow(input: CreateWorkflowDefinitionInput): Promise<WorkflowDefinitionEntity> {
    // 1. Validate AST
    const validation = validateWorkflowAst(input.astDefinition);
    if (!validation.isValid) {
      throw new Error(`Invalid workflow definition: ${validation.errors.join('; ')}`);
    }

    // 2. Persist
    return this.repo.create(input);
  }

  async updateWorkflow(
    id: string,
    tenantId: string,
    input: UpdateWorkflowDefinitionInput
  ): Promise<WorkflowDefinitionEntity> {
    if (input.astDefinition) {
      const validation = validateWorkflowAst(input.astDefinition);
      if (!validation.isValid) {
        throw new Error(`Invalid workflow definition: ${validation.errors.join('; ')}`);
      }
    }

    const existing = await this.repo.getById(id, tenantId);
    if (!existing) {
      throw new WorkflowNotFoundError(id);
    }

    return this.repo.update(id, tenantId, input);
  }

  /**
   * Soft-deletes a workflow after ensuring it has no in-flight execution instances.
   */
  async deleteWorkflow(id: string, tenantId: string): Promise<WorkflowDefinitionEntity> {
    const existing = await this.repo.getById(id, tenantId);
    if (!existing) {
      throw new WorkflowNotFoundError(id);
    }

    const inFlightCount = await this.instanceRepo.countInFlightByWorkflow(id, tenantId);
    if (inFlightCount > 0) {
      throw new WorkflowInFlightError(id, inFlightCount);
    }

    return this.repo.softDelete(id, tenantId);
  }

  async getWorkflow(id: string, tenantId?: string): Promise<WorkflowDefinitionEntity | null> {
    return this.repo.getById(id, tenantId);
  }

  async listWorkflows(tenantId: string): Promise<WorkflowDefinitionEntity[]> {
    return this.repo.listAll(tenantId);
  }

  async listActiveByTrigger(tenantId: string, triggerEvent: string): Promise<WorkflowDefinitionEntity[]> {
    return this.repo.listByTrigger(tenantId, triggerEvent);
  }
}

export const workflowDefinitionService = new WorkflowDefinitionService();
