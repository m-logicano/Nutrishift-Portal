'use client';

import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { Webhook } from 'lucide-react';
import { WORKFLOWS_COPY_EN } from '@/copy/workflows.en';

export function WaitForWebhookNode({ data, selected }: NodeProps) {
  const nodeData = (data || {}) as {
    webhookSlug?: string;
    timeoutSeconds?: number;
    correlationField?: string;
  };

  const slug = nodeData.webhookSlug || 'callback-endpoint';

  return (
    <div
      className={`min-w-[220px] rounded-lg border-2 bg-card p-3 shadow-sm transition-all ${
        selected ? 'border-amber-600 shadow-md ring-2 ring-amber-600/20' : 'border-amber-500/50'
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-3 !w-3 !bg-amber-600 transition-transform hover:scale-125"
      />

      <div className="flex items-center gap-2 border-b border-border/40 pb-2">
        <div className="flex h-6 w-6 items-center justify-center rounded-md bg-amber-600/10 text-amber-600">
          <Webhook className="h-4 w-4" />
        </div>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {WORKFLOWS_COPY_EN.nodeTypes.waitForWebhook.title}
        </span>
      </div>

      <div className="pt-2 text-xs">
        <p className="font-mono text-[11px] font-medium text-foreground">/{slug}</p>
        <p className="text-[10px] text-muted-foreground">
          Timeout: {Math.round((nodeData.timeoutSeconds || 172800) / 3600)}h
        </p>
      </div>

      <div className="mt-3 flex justify-between text-[11px] font-semibold">
        <div className="relative pl-1 text-emerald-600 dark:text-emerald-400">
          Received
          <Handle
            id="resolved"
            type="source"
            position={Position.Bottom}
            className="!left-4 !h-3 !w-3 !bg-emerald-500"
          />
        </div>
        <div className="relative pr-1 text-orange-600 dark:text-orange-400">
          Timeout
          <Handle
            id="timeout"
            type="source"
            position={Position.Bottom}
            className="!left-auto !right-4 !h-3 !w-3 !bg-orange-500"
          />
        </div>
      </div>
    </div>
  );
}
