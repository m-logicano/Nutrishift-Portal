import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { BookOpen } from 'lucide-react';

interface ResourceNodeProps {
  data: {
    selectionMode?: 'specific' | 'category_query';
    providerKey?: string;
    resourceId?: string;
    categorySlug?: string;
    variantSelector?: string;
    outputNamespace?: string;
    displayTitle?: string;
  };
  selected?: boolean;
}

export function ResourceNode({ data, selected }: ResourceNodeProps) {
  const mode = data.selectionMode ?? 'specific';
  const namespace = data.outputNamespace || 'resource';
  const headline =
    mode === 'specific'
      ? data.displayTitle || data.resourceId || 'Select resource'
      : `Category: ${data.categorySlug || 'unset'}`;

  return (
    <div
      className={`min-w-[230px] rounded-xl border-2 bg-card p-3 shadow-sm transition-all ${
        selected ? 'border-[#C59B48] shadow-md' : 'border-emerald-700/40'
      }`}
    >
      <Handle type="target" position={Position.Top} className="!h-3 !w-3 !bg-[#1C3B2B]" />

      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="rounded-md bg-emerald-50 p-1.5 text-[#1C3B2B] border border-emerald-200/70">
            <BookOpen className="h-3.5 w-3.5" />
          </div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#1C3B2B]">
            Resource
          </span>
        </div>
        <code className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-[#8B6A24] border border-[#C59B48]/30">
          ${namespace}
        </code>
      </div>

      <div className="truncate text-xs font-bold text-foreground">{headline}</div>

      <div className="mt-1.5 flex flex-wrap gap-1">
        {mode === 'specific' && data.providerKey && (
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
            {data.providerKey}
          </span>
        )}
        {data.variantSelector && (
          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-mono text-[#1C3B2B]">
            by {data.variantSelector}
          </span>
        )}
      </div>

      <Handle type="source" position={Position.Bottom} className="!h-3 !w-3 !bg-[#C59B48]" />
    </div>
  );
}
