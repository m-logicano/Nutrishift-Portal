'use client';

import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { GitBranch } from 'lucide-react';
import { WORKFLOWS_COPY_EN } from '@/copy/workflows.en';

export function ConditionNode({ data, selected }: NodeProps) {
  const nodeData = (data || {}) as {
    rule?: Record<string, unknown>;
    trueLabel?: string;
    falseLabel?: string;
  };

  return (
    <div
      className={`min-w-[220px] rounded-lg border-2 bg-card p-3 shadow-sm transition-all ${
        selected ? 'border-purple-500 shadow-md ring-2 ring-purple-500/20' : 'border-purple-400/50'
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-3 !w-3 !bg-purple-500 transition-transform hover:scale-125"
      />

      <div className="flex items-center gap-2 border-b border-border/40 pb-2">
        <div className="flex h-6 w-6 items-center justify-center rounded-md bg-purple-500/10 text-purple-500">
          <GitBranch className="h-4 w-4" />
        </div>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {WORKFLOWS_COPY_EN.nodeTypes.condition.title}
        </span>
      </div>

      <div className="pt-2 text-xs text-muted-foreground">
        {nodeData.rule ? 'Evaluates JSON-Logic rule' : 'Configure condition rule...'}
      </div>

      <div className="mt-3 flex justify-between text-[11px] font-semibold">
        <div className="relative pl-1 text-emerald-600 dark:text-emerald-400">
          {nodeData.trueLabel || 'True'}
          <Handle
            id="true"
            type="source"
            position={Position.Bottom}
            className="!left-4 !h-3 !w-3 !bg-emerald-500"
          />
        </div>
        <div className="relative pr-1 text-rose-600 dark:text-rose-400">
          {nodeData.falseLabel || 'False'}
          <Handle
            id="false"
            type="source"
            position={Position.Bottom}
            className="!left-auto !right-4 !h-3 !w-3 !bg-rose-500"
          />
        </div>
      </div>
    </div>
  );
}
