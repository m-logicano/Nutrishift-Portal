'use client';

import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { Play } from 'lucide-react';
import { WORKFLOWS_COPY_EN } from '@/copy/workflows.en';

export function ActionNode({ data, selected }: NodeProps) {
  const nodeData = (data || {}) as { actionId?: string; params?: Record<string, unknown> };
  const actionName = nodeData.actionId || 'Select Action...';

  return (
    <div
      className={`min-w-[200px] rounded-lg border-2 bg-card p-3 shadow-sm transition-all ${
        selected ? 'border-primary shadow-md ring-2 ring-primary/20' : 'border-primary/40'
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-3 !w-3 !bg-primary transition-transform hover:scale-125"
      />

      <div className="flex items-center gap-2 border-b border-border/40 pb-2">
        <div className="flex h-6 w-6 items-center justify-center rounded-md bg-primary/10 text-primary">
          <Play className="h-4 w-4" />
        </div>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {WORKFLOWS_COPY_EN.nodeTypes.action.title}
        </span>
      </div>

      <div className="pt-2">
        <p className="truncate text-sm font-medium text-foreground">{actionName}</p>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-3 !w-3 !bg-primary transition-transform hover:scale-125"
      />
    </div>
  );
}
