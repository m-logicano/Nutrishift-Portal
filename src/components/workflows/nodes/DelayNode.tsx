'use client';

import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { Clock } from 'lucide-react';
import { WORKFLOWS_COPY_EN } from '@/copy/workflows.en';

export function DelayNode({ data, selected }: NodeProps) {
  const nodeData = (data || {}) as { delayMs?: number; delayReason?: string };
  const delaySeconds = Math.round((nodeData.delayMs || 60000) / 1000);

  return (
    <div
      className={`min-w-[190px] rounded-lg border-2 bg-card p-3 shadow-sm transition-all ${
        selected ? 'border-sky-500 shadow-md ring-2 ring-sky-500/20' : 'border-sky-400/50'
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-3 !w-3 !bg-sky-500 transition-transform hover:scale-125"
      />

      <div className="flex items-center gap-2 border-b border-border/40 pb-2">
        <div className="flex h-6 w-6 items-center justify-center rounded-md bg-sky-500/10 text-sky-500">
          <Clock className="h-4 w-4" />
        </div>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {WORKFLOWS_COPY_EN.nodeTypes.delay.title}
        </span>
      </div>

      <div className="pt-2">
        <p className="text-sm font-medium text-foreground">
          Wait {delaySeconds >= 60 ? `${Math.round(delaySeconds / 60)} min` : `${delaySeconds} sec`}
        </p>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-3 !w-3 !bg-sky-500 transition-transform hover:scale-125"
      />
    </div>
  );
}
