'use client';

import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { Code2 } from 'lucide-react';
import { WORKFLOWS_COPY_AR } from '@/copy/workflows.ar';
import { WORKFLOWS_COPY_EN } from '@/copy/workflows.en';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';

export function TransformNode({ data, selected }: NodeProps) {
  const { locale } = useSafeLocale();
  const copy = locale === 'en' ? WORKFLOWS_COPY_EN : WORKFLOWS_COPY_AR;
  const nodeData = (data || {}) as {
    outputVariable?: string;
    transformRule?: Record<string, unknown>;
  };

  return (
    <div
      className={`min-w-[190px] rounded-lg border-2 bg-card p-3 shadow-sm transition-all ${
        selected ? 'border-indigo-500 shadow-md ring-2 ring-indigo-500/20' : 'border-indigo-400/50'
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-3 !w-3 !bg-indigo-500 transition-transform hover:scale-125"
      />

      <div className="flex items-center gap-2 border-b border-border/40 pb-2">
        <div className="flex h-6 w-6 items-center justify-center rounded-md bg-indigo-500/10 text-indigo-500">
          <Code2 className="h-4 w-4" />
        </div>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {copy.nodeTypes.transform.title}
        </span>
      </div>

      <div className="pt-2 text-xs">
        <p className="font-mono text-[11px] text-muted-foreground">
          → {nodeData.outputVariable || 'variable'}
        </p>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-3 !w-3 !bg-indigo-500 transition-transform hover:scale-125"
      />
    </div>
  );
}
