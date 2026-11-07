'use client';

import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { Zap } from 'lucide-react';
import { WORKFLOWS_COPY_EN } from '@/copy/workflows.en';

export function TriggerNode({ data, selected }: NodeProps) {
  const nodeData = (data || {}) as { event?: string; filterRule?: Record<string, unknown> };
  const eventName = nodeData.event || 'Select Event...';

  return (
    <div
      className={`min-w-[200px] rounded-lg border-2 bg-card p-3 shadow-sm transition-all ${
        selected ? 'border-amber-500 shadow-md ring-2 ring-amber-500/20' : 'border-amber-400/60'
      }`}
    >
      <div className="flex items-center gap-2 border-b border-border/40 pb-2">
        <div className="flex h-6 w-6 items-center justify-center rounded-md bg-amber-500/10 text-amber-500">
          <Zap className="h-4 w-4" />
        </div>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {WORKFLOWS_COPY_EN.nodeTypes.trigger.title}
        </span>
      </div>

      <div className="pt-2">
        <p className="truncate text-sm font-medium text-foreground">{eventName}</p>
        {nodeData.filterRule && (
          <span className="mt-1 inline-block rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
            Has Filter
          </span>
        )}
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-3 !w-3 !bg-amber-500 transition-transform hover:scale-125"
      />
    </div>
  );
}
