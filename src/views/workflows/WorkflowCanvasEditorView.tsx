'use client';

import React, { useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
import { ResourceNode } from '@/components/workflows/nodes/ResourceNode';
import { WaitForWebhookNode } from '@/components/workflows/nodes/WaitForWebhookNode';
import { TransformNode } from '@/components/workflows/nodes/TransformNode';
import {
  ActionInspectorPanel,
  type UpstreamResourceOption,
} from '@/components/workflows/ActionInspectorPanel';
import { TriggerInspectorPanel } from '@/components/workflows/TriggerInspectorPanel';
import { ConditionInspectorPanel } from '@/components/workflows/ConditionInspectorPanel';
import { DelayInspectorPanel } from '@/components/workflows/DelayInspectorPanel';
import {
  ResourceInspectorPanel,
  type ResourceNodeDraft,
} from '@/components/workflows/ResourceInspectorPanel';
import { TransformInspectorPanel } from '@/components/workflows/TransformInspectorPanel';
import { WaitForWebhookInspectorPanel } from '@/components/workflows/WaitForWebhookInspectorPanel';
import { DeleteWorkflowDialog } from '@/components/workflows/DeleteWorkflowDialog';
import { JsonAstModal } from '@/components/workflows/JsonAstModal';
import type { WorkflowCatalogDTO } from '@/lib/workflows/workflow-catalog';
import {
  WORKFLOW_ADMIN_ROUTES,
  WORKFLOW_API_ROUTES,
  WORKFLOW_CONFIG,
  WORKFLOW_TRIGGER_MODES,
  type WorkflowTriggerMode,
} from '@/config/workflows';
import { getResourcesCopy } from '@/copy/resources';
import {
  WorkflowAst,
  WorkflowNodeType,
} from '@/modules/workflows/domain/contracts/workflow-ast.contract';
import { validateWorkflowAst } from '@/modules/workflows/domain/ast-validator';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { WORKFLOWS_COPY_AR } from '@/copy/workflows.ar';
import { WORKFLOWS_COPY_EN } from '@/copy/workflows.en';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle,
  Clock,
  Code,
  Code2,
  GitBranch,
  Play,
  Power,
  Save,
  Trash2,
  Webhook,
  Zap,
} from 'lucide-react';

interface WorkflowCanvasEditorViewProps {
  initialWorkflow: {
    id: string;
    name: string;
    description?: string | null;
    category_tag?: string | null;
    trigger_event: string;
    trigger_mode?: WorkflowTriggerMode;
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
  const router = useRouter();
  const { locale } = useSafeLocale();
  const uiLocale: 'ar' | 'en' = locale === 'en' ? 'en' : 'ar';
  const copy = uiLocale === 'en' ? WORKFLOWS_COPY_EN : WORKFLOWS_COPY_AR;
  const resCopy = getResourcesCopy(uiLocale);
  const [nodes, setNodes] = useState<Node[]>(
    initialWorkflow.ast_definition.nodes as unknown as Node[]
  );
  const [edges, setEdges] = useState<Edge[]>(
    initialWorkflow.ast_definition.edges as unknown as Edge[]
  );
  const [workflowName, setWorkflowName] = useState(initialWorkflow.name);
  const [description, setDescription] = useState(initialWorkflow.description ?? '');
  const [categoryTag, setCategoryTag] = useState(initialWorkflow.category_tag ?? '');
  const [isActive, setIsActive] = useState(initialWorkflow.is_active);
  const [triggerMode, setTriggerMode] = useState<WorkflowTriggerMode>(
    initialWorkflow.trigger_mode ?? 'event'
  );
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const selectedNode = useMemo(
    () => (selectedNodeId ? (nodes.find((n) => n.id === selectedNodeId) ?? null) : null),
    [nodes, selectedNodeId]
  );

  const selectedActionNode = selectedNode?.type === 'action' ? selectedNode : null;
  const selectedTriggerNode = selectedNode?.type === 'trigger' ? selectedNode : null;
  const selectedConditionNode = selectedNode?.type === 'condition' ? selectedNode : null;
  const selectedResourceNode = selectedNode?.type === 'resource' ? selectedNode : null;
  const selectedDelayNode = selectedNode?.type === 'delay' ? selectedNode : null;
  const selectedWebhookNode = selectedNode?.type === 'wait_for_webhook' ? selectedNode : null;
  const selectedTransformNode = selectedNode?.type === 'transform' ? selectedNode : null;

  const upstreamResourcesForSelectedAction = useMemo((): UpstreamResourceOption[] => {
    if (!selectedActionNode) return [];
    const visited = new Set<string>();
    const queue = [selectedActionNode.id];
    const found: UpstreamResourceOption[] = [];
    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const edge of edges) {
        if (edge.target === current && !visited.has(edge.source)) {
          visited.add(edge.source);
          queue.push(edge.source);
          const srcNode = nodes.find((n) => n.id === edge.source);
          if (srcNode?.type === 'resource') {
            const d = srcNode.data as Record<string, unknown>;
            const ns =
              typeof d.outputNamespace === 'string' && d.outputNamespace
                ? d.outputNamespace
                : 'resource';
            const title =
              typeof d.displayTitle === 'string' && d.displayTitle
                ? d.displayTitle
                : typeof d.resourceId === 'string' && d.resourceId
                  ? d.resourceId
                  : typeof d.categorySlug === 'string' && d.categorySlug
                    ? d.categorySlug
                    : ns;
            found.push({ nodeId: srcNode.id, outputNamespace: ns, displayTitle: title });
          }
        }
      }
    }
    return found;
  }, [selectedActionNode, nodes, edges]);

  const handleDeleteSelectedNode = useCallback(() => {
    if (!selectedNodeId) return;
    setNodes((nds) => nds.filter((n) => n.id !== selectedNodeId));
    setEdges((eds) =>
      eds.filter((e) => e.source !== selectedNodeId && e.target !== selectedNodeId)
    );
    setSelectedNodeId(null);
  }, [selectedNodeId]);

  const updateSelectedNodeData = useCallback(
    (patch: Record<string, unknown>) => {
      if (!selectedNodeId) return;
      setNodes((nds) =>
        nds.map((node) =>
          node.id === selectedNodeId ? { ...node, data: { ...node.data, ...patch } } : node
        )
      );
    },
    [selectedNodeId]
  );

  const handleUpdateResourceNode = useCallback(
    (next: ResourceNodeDraft) => updateSelectedNodeData({ ...next }),
    [updateSelectedNodeData]
  );

  const handleUpdateActionNode = useCallback(
    (next: { readonly actionId: string; readonly params: Record<string, unknown> }) =>
      updateSelectedNodeData({ actionId: next.actionId, params: next.params }),
    [updateSelectedNodeData]
  );

  const handleUpdateTriggerNode = useCallback(
    (event: string) => updateSelectedNodeData({ event }),
    [updateSelectedNodeData]
  );

  const handleUpdateConditionNode = useCallback(
    (next: {
      readonly rule: Record<string, unknown>;
      readonly trueLabel?: string;
      readonly falseLabel?: string;
    }) =>
      updateSelectedNodeData({
        rule: next.rule,
        trueLabel: next.trueLabel,
        falseLabel: next.falseLabel,
      }),
    [updateSelectedNodeData]
  );

  const handleUpdateDelayNode = useCallback(
    (next: { readonly delayMs: number; readonly delayReason?: string }) =>
      updateSelectedNodeData({ delayMs: next.delayMs, delayReason: next.delayReason }),
    [updateSelectedNodeData]
  );

  const handleUpdateWebhookNode = useCallback(
    (next: {
      readonly webhookSlug: string;
      readonly timeoutSeconds: number;
      readonly correlationField: string;
      readonly timeoutHandle: string;
    }) => updateSelectedNodeData({ ...next }),
    [updateSelectedNodeData]
  );

  const handleUpdateTransformNode = useCallback(
    (next: { readonly outputVariable: string; readonly transformRule: Record<string, unknown> }) =>
      updateSelectedNodeData({
        outputVariable: next.outputVariable,
        transformRule: next.transformRule,
      }),
    [updateSelectedNodeData]
  );

  const nodeTypes = useMemo(
    () => ({
      trigger: TriggerNode,
      action: ActionNode,
      condition: ConditionNode,
      delay: DelayNode,
      resource: ResourceNode,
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
      defaultData = { event: catalog.triggers[0]?.event ?? 'auth.user_registered' };
    } else if (type === 'action') {
      defaultData = {
        actionId: catalog.actions[0]?.id ?? 'communications.send_whatsapp',
        params: {},
      };
    } else if (type === 'condition') {
      defaultData = { rule: { '==': [{ var: 'user.branch' }, 'Downtown'] } };
    } else if (type === 'delay') {
      defaultData = { delayMs: WORKFLOW_CONFIG.DEFAULT_DELAY_MS };
    } else if (type === 'resource') {
      defaultData = {
        selectionMode: 'specific',
        requiredTags: [],
        variantSelector: '$patientSex',
        outputNamespace: `resource_${nodes.filter((n) => n.type === 'resource').length + 1}`,
        failIfUnmatched: false,
      };
    } else if (type === 'wait_for_webhook') {
      defaultData = {
        webhookSlug: 'intake-form',
        timeoutSeconds: WORKFLOW_CONFIG.DEFAULT_WEBHOOK_TIMEOUT_SECONDS,
        correlationField: 'token',
        timeoutHandle: 'timeout',
      };
    } else if (type === 'transform') {
      defaultData = {
        outputVariable: 'transformedValue',
        transformRule: { var: 'event' },
      };
    }

    const newNode: Node = {
      id,
      type,
      position: { x: 100 + nodes.length * 30, y: 100 + nodes.length * 30 },
      data: defaultData,
    };

    setNodes((nds) => [...nds, newNode]);
    setSelectedNodeId(id);
  };

  const handleSave = async () => {
    if (!validation.isValid) {
      setSaveStatus({
        kind: 'err',
        text: `${copy.messages.validationFailed}: ${validation.errors.join(' | ')}`,
      });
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
      const res = await fetch(WORKFLOW_API_ROUTES.definitionById(initialWorkflow.id), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: workflowName.trim(),
          description: description.trim() ? description.trim() : null,
          categoryTag: categoryTag.trim() ? categoryTag.trim() : null,
          triggerEvent: syncedTriggerEvent || initialWorkflow.trigger_event,
          triggerMode,
          isActive,
          astDefinition: currentAst,
        }),
      });

      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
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
    setSelectedNodeId(null);
  };

  const handleWorkflowDeleted = () => {
    setIsDeleteOpen(false);
    router.push(WORKFLOW_ADMIN_ROUTES.ledger);
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col bg-background">
      {/* Top Action Bar */}
      <div className="border-b bg-card px-6 py-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={WORKFLOW_ADMIN_ROUTES.ledger}
              className="inline-flex items-center gap-1 rounded-md border bg-background px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{copy.editor.backToLedger}</span>
            </Link>
            <input
              type="text"
              value={workflowName}
              onChange={(e) => setWorkflowName(e.target.value)}
              className="rounded-md border bg-background px-3 py-1.5 text-base font-semibold text-foreground focus:ring-2 focus:ring-[#1C3B2B] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setIsActive((prev) => !prev)}
              aria-label={copy.editor.toggleActiveLabel}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                isActive
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-muted text-muted-foreground'
              }`}
            >
              <Power className="h-3 w-3" />
              <span>{isActive ? copy.editor.statusActive : copy.editor.statusInactive}</span>
            </button>
            <span className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium text-muted-foreground">
              {validation.isValid ? (
                <>
                  <CheckCircle className="h-3.5 w-3.5 text-emerald-500" />
                  {copy.editor.validDag}
                </>
              ) : (
                <>
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                  {copy.editor.invalidDag} ({validation.errors.length})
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

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={triggerMode}
              onChange={(e) => setTriggerMode(e.target.value as WorkflowTriggerMode)}
              aria-label={resCopy.workflowNode.triggerModeLabel}
              className="rounded-md border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground shadow-sm"
            >
              {WORKFLOW_TRIGGER_MODES.map((m) => (
                <option key={m} value={m}>
                  {resCopy.workflowNode.triggerModes[m]}
                </option>
              ))}
            </select>
            <Link
              href={WORKFLOW_ADMIN_ROUTES.executions({ workflowId: initialWorkflow.id })}
              className="flex items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-xs font-medium text-foreground shadow-sm hover:bg-muted"
            >
              <Activity className="h-3.5 w-3.5" />
              {copy.editor.viewRuns}
            </Link>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="flex items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-xs font-medium text-foreground shadow-sm hover:bg-muted cursor-pointer"
            >
              <Code className="h-3.5 w-3.5" />
              AI / JSON AST
            </button>
            <button
              type="button"
              onClick={() => setIsDeleteOpen(true)}
              className="flex items-center gap-1.5 rounded-md border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-600 shadow-sm hover:bg-rose-50 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {copy.editor.deleteWorkflow}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || !validation.isValid}
              className="flex items-center gap-1.5 rounded-md bg-[#1C3B2B] px-4 py-1.5 text-xs font-medium text-white shadow hover:bg-[#12251B] disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              {isSaving ? copy.header.saving : copy.header.saveWorkflow}
            </button>
          </div>
        </div>

        {/* Metadata row: description & category tag */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={copy.editor.descriptionPlaceholder}
            className="flex-1 rounded-md border bg-[#F9F8F6] px-2.5 py-1 text-xs text-slate-700 focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
          />
          <input
            type="text"
            value={categoryTag}
            maxLength={64}
            onChange={(e) => setCategoryTag(e.target.value)}
            placeholder={copy.editor.categoryTagPlaceholder}
            className="w-full sm:w-44 rounded-md border bg-[#F9F8F6] px-2.5 py-1 text-xs text-slate-700 focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
          />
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
              type="button"
              onClick={() => handleAddNode('trigger')}
              className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium hover:bg-muted cursor-pointer"
            >
              <Zap className="h-3.5 w-3.5 text-amber-500" />
              {copy.editor.paletteTrigger}
            </button>
            <button
              type="button"
              onClick={() => handleAddNode('action')}
              className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium hover:bg-muted cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 text-primary" />
              {copy.editor.paletteAction}
            </button>
            <button
              type="button"
              onClick={() => handleAddNode('condition')}
              className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium hover:bg-muted cursor-pointer"
            >
              <GitBranch className="h-3.5 w-3.5 text-purple-500" />
              {copy.editor.paletteCondition}
            </button>
            <button
              type="button"
              onClick={() => handleAddNode('resource')}
              className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium hover:bg-muted cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#1C3B2B]" />
              {resCopy.workflowNode.addNodeBtn}
            </button>
            <button
              type="button"
              onClick={() => handleAddNode('delay')}
              className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium hover:bg-muted cursor-pointer"
            >
              <Clock className="h-3.5 w-3.5 text-sky-500" />
              {copy.editor.paletteDelay}
            </button>
            <button
              type="button"
              onClick={() => handleAddNode('wait_for_webhook')}
              className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium hover:bg-muted cursor-pointer"
            >
              <Webhook className="h-3.5 w-3.5 text-amber-600" />
              {copy.editor.paletteWebhook}
            </button>
            <button
              type="button"
              onClick={() => handleAddNode('transform')}
              className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium hover:bg-muted cursor-pointer"
            >
              <Code2 className="h-3.5 w-3.5 text-indigo-500" />
              {copy.editor.paletteTransform}
            </button>
          </div>
        </div>

        {selectedTriggerNode && (
          <TriggerInspectorPanel
            key={selectedTriggerNode.id}
            nodeId={selectedTriggerNode.id}
            event={String((selectedTriggerNode.data as { event?: unknown }).event ?? '')}
            catalog={catalog}
            onChange={handleUpdateTriggerNode}
            onDelete={handleDeleteSelectedNode}
            onClose={() => setSelectedNodeId(null)}
          />
        )}

        {selectedConditionNode && (
          <ConditionInspectorPanel
            key={selectedConditionNode.id}
            nodeId={selectedConditionNode.id}
            rule={
              ((selectedConditionNode.data as { rule?: Record<string, unknown> }).rule ??
                {}) as Record<string, unknown>
            }
            trueLabel={(selectedConditionNode.data as { trueLabel?: string }).trueLabel}
            falseLabel={(selectedConditionNode.data as { falseLabel?: string }).falseLabel}
            onChange={handleUpdateConditionNode}
            onDelete={handleDeleteSelectedNode}
            onClose={() => setSelectedNodeId(null)}
          />
        )}

        {selectedResourceNode && (
          <ResourceInspectorPanel
            key={selectedResourceNode.id}
            nodeId={selectedResourceNode.id}
            data={{
              selectionMode:
                (selectedResourceNode.data as { selectionMode?: 'specific' | 'category_query' })
                  .selectionMode ?? 'specific',
              providerKey: (
                selectedResourceNode.data as { providerKey?: ResourceNodeDraft['providerKey'] }
              ).providerKey,
              resourceId: (selectedResourceNode.data as { resourceId?: string }).resourceId,
              categorySlug: (selectedResourceNode.data as { categorySlug?: string }).categorySlug,
              requiredTags: Array.isArray(
                (selectedResourceNode.data as { requiredTags?: unknown }).requiredTags
              )
                ? (selectedResourceNode.data as { requiredTags: string[] }).requiredTags
                : [],
              variantSelector: (selectedResourceNode.data as { variantSelector?: string })
                .variantSelector,
              outputNamespace:
                (selectedResourceNode.data as { outputNamespace?: string }).outputNamespace ??
                'resource',
              failIfUnmatched: Boolean(
                (selectedResourceNode.data as { failIfUnmatched?: boolean }).failIfUnmatched
              ),
              displayTitle: (selectedResourceNode.data as { displayTitle?: string }).displayTitle,
            }}
            catalog={catalog}
            onChange={handleUpdateResourceNode}
            onDelete={handleDeleteSelectedNode}
            onClose={() => setSelectedNodeId(null)}
          />
        )}

        {selectedDelayNode && (
          <DelayInspectorPanel
            key={selectedDelayNode.id}
            nodeId={selectedDelayNode.id}
            delayMs={Number(
              (selectedDelayNode.data as { delayMs?: unknown }).delayMs ??
                WORKFLOW_CONFIG.DEFAULT_DELAY_MS
            )}
            delayReason={(selectedDelayNode.data as { delayReason?: string }).delayReason}
            onChange={handleUpdateDelayNode}
            onDelete={handleDeleteSelectedNode}
            onClose={() => setSelectedNodeId(null)}
          />
        )}

        {selectedWebhookNode && (
          <WaitForWebhookInspectorPanel
            key={selectedWebhookNode.id}
            nodeId={selectedWebhookNode.id}
            webhookSlug={String(
              (selectedWebhookNode.data as { webhookSlug?: unknown }).webhookSlug ?? ''
            )}
            timeoutSeconds={Number(
              (selectedWebhookNode.data as { timeoutSeconds?: unknown }).timeoutSeconds ??
                WORKFLOW_CONFIG.DEFAULT_WEBHOOK_TIMEOUT_SECONDS
            )}
            correlationField={String(
              (selectedWebhookNode.data as { correlationField?: unknown }).correlationField ??
                'token'
            )}
            timeoutHandle={String(
              (selectedWebhookNode.data as { timeoutHandle?: unknown }).timeoutHandle ?? 'timeout'
            )}
            onChange={handleUpdateWebhookNode}
            onDelete={handleDeleteSelectedNode}
            onClose={() => setSelectedNodeId(null)}
          />
        )}

        {selectedTransformNode && (
          <TransformInspectorPanel
            key={selectedTransformNode.id}
            nodeId={selectedTransformNode.id}
            outputVariable={String(
              (selectedTransformNode.data as { outputVariable?: unknown }).outputVariable ?? ''
            )}
            transformRule={
              ((selectedTransformNode.data as { transformRule?: Record<string, unknown> })
                .transformRule ?? {}) as Record<string, unknown>
            }
            onChange={handleUpdateTransformNode}
            onDelete={handleDeleteSelectedNode}
            onClose={() => setSelectedNodeId(null)}
          />
        )}

        {selectedActionNode && (
          <ActionInspectorPanel
            key={selectedActionNode.id}
            nodeId={selectedActionNode.id}
            actionId={String((selectedActionNode.data as { actionId?: unknown }).actionId ?? '')}
            params={
              ((selectedActionNode.data as { params?: Record<string, unknown> }).params ??
                {}) as Record<string, unknown>
            }
            catalog={catalog}
            upstreamResources={upstreamResourcesForSelectedAction}
            onChange={handleUpdateActionNode}
            onDelete={handleDeleteSelectedNode}
            onClose={() => setSelectedNodeId(null)}
          />
        )}
      </div>

      <DeleteWorkflowDialog
        workflow={isDeleteOpen ? { id: initialWorkflow.id, name: workflowName } : null}
        onClose={() => setIsDeleteOpen(false)}
        onDeleted={handleWorkflowDeleted}
      />

      <JsonAstModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        currentAst={currentAst}
        onImport={handleImportAst}
      />
    </div>
  );
}
