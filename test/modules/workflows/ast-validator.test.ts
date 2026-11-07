import { describe, it, expect } from 'vitest';
import { validateWorkflowAst } from '@/modules/workflows/domain/ast-validator';
import { WorkflowAst } from '@/modules/workflows/domain/contracts/workflow-ast.contract';

describe('Workflow AST Validator & Cycle Detector', () => {
  it('should validate a valid linear DAG and return topological order', () => {
    const validAst: WorkflowAst = {
      nodes: [
        {
          id: 'n_trigger',
          type: 'trigger',
          position: { x: 0, y: 0 },
          data: { event: 'auth.user_registered' },
        },
        {
          id: 'n_action_assign',
          type: 'action',
          position: { x: 200, y: 0 },
          data: { actionId: 'roster.assign_assistant', params: {} },
        },
        {
          id: 'n_action_msg',
          type: 'action',
          position: { x: 400, y: 0 },
          data: { actionId: 'communications.send_whatsapp', params: {} },
        },
      ],
      edges: [
        { id: 'e1', source: 'n_trigger', target: 'n_action_assign' },
        { id: 'e2', source: 'n_action_assign', target: 'n_action_msg' },
      ],
    };

    const result = validateWorkflowAst(validAst);
    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.topologicalOrder).toEqual(['n_trigger', 'n_action_assign', 'n_action_msg']);
  });

  it('should detect a cycle and fail validation with an explicit error', () => {
    const cyclicAst: WorkflowAst = {
      nodes: [
        {
          id: 'n_1',
          type: 'trigger',
          position: { x: 0, y: 0 },
          data: { event: 'auth.user_registered' },
        },
        {
          id: 'n_2',
          type: 'action',
          position: { x: 200, y: 0 },
          data: { actionId: 'roster.assign_assistant', params: {} },
        },
        {
          id: 'n_3',
          type: 'action',
          position: { x: 400, y: 0 },
          data: { actionId: 'communications.send_whatsapp', params: {} },
        },
      ],
      edges: [
        { id: 'e1', source: 'n_1', target: 'n_2' },
        { id: 'e2', source: 'n_2', target: 'n_3' },
        { id: 'e3', source: 'n_3', target: 'n_1' }, // Cycle back to n_1!
      ],
    };

    const result = validateWorkflowAst(cyclicAst);
    expect(result.isValid).toBe(false);
    expect(result.errors.some((err) => err.toLowerCase().includes('cycle'))).toBe(true);
  });

  it('should reject a workflow with no trigger node', () => {
    const noTriggerAst: WorkflowAst = {
      nodes: [
        {
          id: 'n_action',
          type: 'action',
          position: { x: 100, y: 100 },
          data: { actionId: 'communications.send_whatsapp', params: {} },
        },
      ],
      edges: [],
    };

    const result = validateWorkflowAst(noTriggerAst);
    expect(result.isValid).toBe(false);
    expect(result.errors.some((err) => err.includes('trigger'))).toBe(true);
  });

  it('should detect dangling edges pointing to non-existent nodes', () => {
    const danglingAst: WorkflowAst = {
      nodes: [
        {
          id: 'n_trigger',
          type: 'trigger',
          position: { x: 0, y: 0 },
          data: { event: 'auth.user_registered' },
        },
      ],
      edges: [{ id: 'e_bad', source: 'n_trigger', target: 'ghost_node' }],
    };

    const result = validateWorkflowAst(danglingAst);
    expect(result.isValid).toBe(false);
    expect(result.errors.some((err) => err.includes('ghost_node'))).toBe(true);
  });
});
