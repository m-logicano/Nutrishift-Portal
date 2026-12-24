'use client';

import React, { useState, useCallback, useMemo } from 'react';
import {
  ReactFlow,
  Controls,
  Background,
  applyNodeChanges,
  applyEdgeChanges,
  addEdge,
  Node,
  Edge,
  NodeChange,
  EdgeChange,
  Connection,
  BackgroundVariant,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { TriggerNode } from '@/components/workflows/nodes/TriggerNode';
import { ActionNode } from '@/components/workflows/nodes/ActionNode';
import { ConditionNode } from '@/components/workflows/nodes/ConditionNode';
import { DelayNode } from '@/components/workflows/nodes/DelayNode';
import { WaitForWebhookNode } from '@/components/workflows/nodes/WaitForWebhookNode';
import { TransformNode } from '@/components/workflows/nodes/TransformNode';
import { ActionInspectorPanel } from '@/components/workflows/ActionInspectorPanel';
import { TriggerInspectorPanel } from '@/components/workflows/TriggerInspectorPanel';
import { ConditionInspectorPanel } from '@/components/workflows/ConditionInspectorPanel';
import { JsonAstModal } from '@/components/workflows/JsonAstModal';
import type { WorkflowCatalogDTO } from '@/lib/workflows/workflow-catalog';
import { WorkflowAst, WorkflowNodeType } from '@/modules/workflows/domain/contracts/workflow-ast.contract';
import { validateWorkflowAst } from '@/modules/workflows/domain/ast-validator';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { WORKFLOWS_COPY_AR } from '@/copy/workflows.ar';
import { WORKFLOWS_COPY_EN } from '@/copy/workflows.en';
import {
  Save,
  Code,
  AlertTriangle,
  CheckCircle,
  Play,
  Zap,
  GitBranch,
  Clock,
  Webhook,
} from 'lucide-react';

interface WorkflowCanvasEditorViewProps {
  initialWorkflow: {
    id: string;
    name: string;
    trigger_event: string;
    is_active: boolean;
    ast_definition: WorkflowAst;
  };
  catalog?: WorkflowCatalogDTO;
}

const EMPTY_CATALOG: WorkflowCatalogDTO = {
  actions: [],
  triggers: [],
  routingProfiles: [],
};

export function WorkflowCanvasEditorView({
  initialWorkflow,
  catalog = EMPTY_CATALOG,
}: WorkflowCanvasEditorViewProps) {
  const { locale } = useSafeLocale();
  const copy = locale === 'en' ? WORKFLOWS_COPY_EN : WORKFLOWS_COPY_AR;
  const [nodes, setNodes] = useState<Node[]>(initialWorkflow.ast_definition.nodes as unknown as Node[]);
  const [edges, setEdges] = useState<Edge[]>(initialWorkflow.ast_definition.edges as unknown as Edge[]);
  const [workflowName, setWorkflowName] = useState(initialWorkflow.name);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const selectedNode = useMemo(
    () => (selectedNodeId ? nodes.find((n) => n.id === selectedNodeId) ?? null : null),
    [nodes, selectedNodeId]
  );

  const selectedActionNode = selectedNode?.type === 'action' ? selectedNode : null;
  const selectedTriggerNode = selectedNode?.type === 'trigger' ? selectedNode : null;
  const selectedConditionNode = selectedNode?.type === 'condition' ? selectedNode : null;

  const handleUpdateActionNode = useCallback(
    (next: { readonly actionId: string; readonly params: Record<string, unknown> }) => {
      if (!selectedNodeId) return;
      setNodes((nds) =>
        nds.map((node) =>
          node.id === selectedNodeId
            ? { ...node, data: { ...node.data, actionId: next.actionId, params: next.params } }
            : node
        )
      );
    },
    [selectedNodeId]
  );

  const handleUpdateTriggerNode = useCallback(
    (event: string) => {
      if (!selectedNodeId) return;
      setNodes((nds) =>
        nds.map((node) =>
          node.id === selectedNodeId ? { ...node, data: { ...node.data, event } } : node
        )
      );
    },
    [selectedNodeId]
  );

  const handleUpdateConditionNode = useCallback(
    (next: {
      readonly rule: Record<string, unknown>;
      readonly trueLabel?: string;
      readonly falseLabel?: string;
    }) => {
      if (!selectedNodeId) return;
      setNodes((nds) =>
        nds.map((node) =>
          node.id === selectedNodeId
            ? {
                ...node,
                data: {
                  ...node.data,
                  rule: next.rule,
                  trueLabel: next.trueLabel,
                  falseLabel: next.falseLabel,
                },
              }
            : node
        )
      );
    },
    [selectedNodeId]
  );

  const nodeTypes = useMemo(
    () => ({
      trigger: TriggerNode,
      action: ActionNode,
      condition: ConditionNode,
      delay: DelayNode,
      wait_for_webhook: WaitForWebhookNode,
      transform: TransformNode,
    }),
    []
  );

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => setNodes((nds) => applyNodeChanges(changes, nds)),
    []
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => setEdges((eds) => applyEdgeChanges(changes, eds)),
    []
  );

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    []
  );

  const currentAst: WorkflowAst = useMemo(() => {
    return {
      nodes: nodes.map((n) => ({
        id: n.id,
        type: n.type as WorkflowNodeType,
        position: n.position,
        data: n.data as Record<string, unknown>,
      })),
      edges: edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: e.sourceHandle ?? null,
      })),
    };
  }, [nodes, edges]);

  const validation = useMemo(() => validateWorkflowAst(currentAst), [currentAst]);

  const handleAddNode = (type: WorkflowNodeType) => {
    const id = `node_${Date.now()}`;
    let defaultData: Record<string, unknown> = {};

    if (type === 'trigger') {
      defaultData = { event: 'auth.user_registered' };
    } else if (type === 'action') {
      defaultData = { actionId: 'communications.send_whatsapp', params: {} };
    } else if (type === 'condition') {
      defaultData = { rule: { '==': [{ var: 'user.branch' }, 'Downtown'] } };
    } else if (type === 'delay') {
      defaultData = { delayMs: 60000 };
    } else if (type === 'wait_for_webhook') {
      defaultData = { webhookSlug: 'intake-form', timeoutSeconds: 172800, correlationField: 'token' };
    }

    const newNode: Node = {
      id,
      type,
      position: { x: 100 + nodes.length * 30, y: 100 + nodes.length * 30 },
      data: defaultData,
    };

    setNodes((nds) => [...nds, newNode]);
  };

  const handleSave = async () => {
    if (!validation.isValid) {
      setSaveStatus({ kind: 'err', text: `${copy.messages.validationFailed}: ${validation.errors.join(' | ')}` });
      return;
    }

    const triggerNode = currentAst.nodes.find((n) => n.type === 'trigger');
    const syncedTriggerEvent =
      typeof (triggerNode?.data as { event?: unknown } | undefined)?.event === 'string'
        ? String((triggerNode?.data as { event?: string }).event).trim()
        : initialWorkflow.trigger_event;

    setIsSaving(true);
    setSaveStatus(null);
    try {
      const res = await fetch(`/api/workflows/${initialWorkflow.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: workflowName,
          triggerEvent: syncedTriggerEvent || initialWorkflow.trigger_event,
          astDefinition: currentAst,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || copy.messages.saveError);
      }

      setSaveStatus({ kind: 'ok', text: copy.messages.saveSuccess });
      setTimeout(() => setSaveStatus(null), 3500);
    } catch (err) {
      setSaveStatus({ kind: 'err', text: (err as Error).message });
    } finally {
      setIsSaving(false);
    }
  };

  const handleImportAst = (importedAst: WorkflowAst) => {
    setNodes(importedAst.nodes as unknown as Node[]);
    setEdges(importedAst.edges as unknown as Edge[]);
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col bg-background">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between border-b bg-card px-6 py-3">
        <div className="flex items-center gap-3">
          <input
            type="text"
            value={workflowName}
            onChange={(e) => setWorkflowName(e.target.value)}
            className="rounded-md border bg-background px-3 py-1.5 text-base font-semibold text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
          />
          <span className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium text-muted-foreground">
            {validation.isValid ? (
              <>
                <CheckCircle className="h-3.5 w-3.5 text-emerald-500" />
                Valid DAG
              </>
            ) : (
              <>
                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                Invalid ({validation.errors.length})
              </>
            )}
          </span>
          {saveStatus && (
            <span
              className={`text-xs font-medium ${
                saveStatus.kind === 'ok' ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {saveStatus.text}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-xs font-medium text-foreground shadow-sm hover:bg-muted"
          >
            <Code className="h-3.5 w-3.5" />
            AI / JSON AST
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving || !validation.isValid}
            className="flex items-center gap-1.5 rounded-md bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground shadow hover:bg-primary/90 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {isSaving ? copy.header.saving : copy.header.saveWorkflow}
          </button>
        </div>
      </div>

      {/* Main Canvas + Floating Palette + Inspector */}
      <div className="relative flex flex-1 overflow-hidden">
        <div className="relative flex-1">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_evt, node) => setSelectedNodeId(node.id)}
            onPaneClick={() => setSelectedNodeId(null)}
            nodeTypes={nodeTypes}
            fitView
          >
            <Controls />
            <Background variant={BackgroundVariant.Dots} gap={16} size={1} />
          </ReactFlow>

        {/* Floating Node Palette */}
        <div className="absolute left-4 top-4 z-10 flex flex-col gap-1.5 rounded-lg border bg-card/95 p-2 shadow-lg backdrop-blur">
          <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            {copy.canvas.nodesPalette}
          </div>
          <button
            onClick={() => handleAddNode('trigger')}
            className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
          >
            <Zap className="h-3.5 w-3.5 text-amber-500" />
            Trigger
          </button>
          <button
            onClick={() => handleAddNode('action')}
            className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
          >
            <Play className="h-3.5 w-3.5 text-primary" />
            Action
          </button>
          <button
            onClick={() => handleAddNode('condition')}
            className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
          >
            <GitBranch className="h-3.5 w-3.5 text-purple-500" />
            Condition
          </button>
          <button
            onClick={() => handleAddNode('delay')}
            className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
          >
            <Clock className="h-3.5 w-3.5 text-sky-500" />
            Delay
          </button>
          <button
            onClick={() => handleAddNode('wait_for_webhook')}
            className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
          >
            <Webhook className="h-3.5 w-3.5 text-amber-600" />
            Wait Webhook
          </button>
        </div>
        </div>

        {selectedTriggerNode && (
          <TriggerInspectorPanel
            nodeId={selectedTriggerNode.id}
            event={String((selectedTriggerNode.data as { event?: unknown }).event ?? '')}
            catalog={catalog}
            onChange={handleUpdateTriggerNode}
            onClose={() => setSelectedNodeId(null)}
          />
        )}

        {selectedConditionNode && (
          <ConditionInspectorPanel
            nodeId={selectedConditionNode.id}
            rule={
              ((selectedConditionNode.data as { rule?: Record<string, unknown> }).rule ?? {}) as Record<
                string,
                unknown
              >
            }
            trueLabel={(selectedConditionNode.data as { trueLabel?: string }).trueLabel}
            falseLabel={(selectedConditionNode.data as { falseLabel?: string }).falseLabel}
            onChange={handleUpdateConditionNode}
            onClose={() => setSelectedNodeId(null)}
          />
        )}

        {selectedActionNode && (
          <ActionInspectorPanel
            nodeId={selectedActionNode.id}
            actionId={String((selectedActionNode.data as { actionId?: unknown }).actionId ?? '')}
            params={
              ((selectedActionNode.data as { params?: Record<string, unknown> }).params ?? {}) as Record<
                string,
                unknown
              >
            }
            catalog={catalog}
            onChange={handleUpdateActionNode}
            onClose={() => setSelectedNodeId(null)}
          />
        )}
      </div>

      <JsonAstModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        currentAst={currentAst}
        onImport={handleImportAst}
      />
    </div>
  );
}
