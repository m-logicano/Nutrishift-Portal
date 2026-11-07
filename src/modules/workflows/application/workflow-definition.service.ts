import {
  workflowDefinitionRepo,
  WorkflowDefinitionRepository,
  CreateWorkflowDefinitionInput,
  UpdateWorkflowDefinitionInput,
} from '../infrastructure/repos/workflow-definition.repo';
import { validateWorkflowAst } from '../domain/ast-validator';
import { WorkflowDefinitionEntity } from '../domain/types';

export class WorkflowDefinitionService {
  constructor(private readonly repo: WorkflowDefinitionRepository = workflowDefinitionRepo) {}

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

    return this.repo.update(id, tenantId, input);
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
