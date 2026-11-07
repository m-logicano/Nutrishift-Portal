import type { ZodIssue } from 'zod';
import { WorkflowAst, WorkflowAstSchema } from './contracts/workflow-ast.contract';

export interface AstValidationResult {
  isValid: boolean;
  errors: string[];
  topologicalOrder?: string[];
}

/**
 * Validates a Workflow AST:
 * 1. Schema check via Zod
 * 2. Node presence (at least 1 trigger)
 * 3. Edge integrity (source and target must exist)
 * 4. Cycle detection via Kahn's Topological Sort Algorithm
 */
export function validateWorkflowAst(ast: unknown): AstValidationResult {
  const errors: string[] = [];

  // 1. Zod Schema parse
  const parseResult = WorkflowAstSchema.safeParse(ast);
  if (!parseResult.success) {
    return {
      isValid: false,
      errors: parseResult.error.issues.map((e: ZodIssue) => `${e.path.join('.')}: ${e.message}`),
    };
  }

  const typedAst = parseResult.data;
  const nodes = typedAst.nodes;
  const edges = typedAst.edges;

  // 2. Trigger node requirement
  const triggerNodes = nodes.filter((n) => n.type === 'trigger');
  if (triggerNodes.length === 0) {
    errors.push('Workflow must contain at least one trigger node.');
  }

  // 3. Edge integrity check
  const nodeMap = new Map<string, (typeof nodes)[0]>();
  for (const node of nodes) {
    if (nodeMap.has(node.id)) {
      errors.push(`Duplicate node id: ${node.id}`);
    }
    nodeMap.set(node.id, node);
  }

  for (const edge of edges) {
    if (!nodeMap.has(edge.source)) {
      errors.push(`Edge ${edge.id} references non-existent source node: ${edge.source}`);
    }
    if (!nodeMap.has(edge.target)) {
      errors.push(`Edge ${edge.id} references non-existent target node: ${edge.target}`);
    }
  }

  if (errors.length > 0) {
    return { isValid: false, errors };
  }

  // 4. Kahn's Algorithm for Cycle Detection & Topological Order
  const inDegree = new Map<string, number>();
  const adjacencyList = new Map<string, string[]>();

  for (const node of nodes) {
    inDegree.set(node.id, 0);
    adjacencyList.set(node.id, []);
  }

  for (const edge of edges) {
    inDegree.set(edge.target, (inDegree.get(edge.target) || 0) + 1);
    adjacencyList.get(edge.source)?.push(edge.target);
  }

  const queue: string[] = [];
  for (const [nodeId, deg] of inDegree.entries()) {
    if (deg === 0) {
      queue.push(nodeId);
    }
  }

  const topologicalOrder: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    topologicalOrder.push(current);

    const neighbors = adjacencyList.get(current) || [];
    for (const neighbor of neighbors) {
      const updatedDeg = (inDegree.get(neighbor) || 0) - 1;
      inDegree.set(neighbor, updatedDeg);
      if (updatedDeg === 0) {
        queue.push(neighbor);
      }
    }
  }

  if (topologicalOrder.length !== nodes.length) {
    errors.push('Cycle detected in workflow graph: Workflows must be a Directed Acyclic Graph (DAG).');
    return { isValid: false, errors };
  }

  return {
    isValid: true,
    errors: [],
    topologicalOrder,
  };
}
