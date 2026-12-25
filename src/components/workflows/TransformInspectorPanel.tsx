'use client';

import React, { useState } from 'react';
import { Code2, Trash2, X } from 'lucide-react';
import { WORKFLOWS_COPY_AR } from '@/copy/workflows.ar';
import { WORKFLOWS_COPY_EN } from '@/copy/workflows.en';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';

export interface TransformInspectorPanelProps {
  readonly nodeId: string;
  readonly outputVariable: string;
  readonly transformRule: Record<string, unknown>;
  readonly onChange: (next: {
    readonly outputVariable: string;
    readonly transformRule: Record<string, unknown>;
  }) => void;
  readonly onDelete?: () => void;
  readonly onClose: () => void;
}

export function TransformInspectorPanel({
  nodeId,
  outputVariable,
  transformRule,
  onChange,
  onDelete,
  onClose,
}: TransformInspectorPanelProps): React.ReactElement {
  const { locale } = useSafeLocale();
  const copy = locale === 'en' ? WORKFLOWS_COPY_EN : WORKFLOWS_COPY_AR;
  const [rawJson, setRawJson] = useState(() => JSON.stringify(transformRule, null, 2));
  const [jsonError, setJsonError] = useState<string | null>(null);

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-[#E5E2DC] bg-white shadow-lg">
      <div className="flex items-center justify-between border-b border-[#E5E2DC] bg-[#F9F8F6] px-4 py-3">
        <div className="flex items-center gap-2">
          <Code2 className="h-4 w-4 text-indigo-500" />
          <div>
            <h3 className="text-sm font-semibold text-[#1C3B2B]">{copy.inspectors.transformTitle}</h3>
            <p className="text-[11px] text-slate-500">{nodeId}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={copy.inspectors.close}
          className="rounded-md p-1 text-slate-500 hover:bg-slate-200/60 hover:text-[#1C3B2B]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <div className="space-y-1">
          <label className="block text-xs font-semibold text-[#1C3B2B]">
            {copy.inspectors.transformOutputVarLabel}
          </label>
          <input
            type="text"
            dir="ltr"
            value={outputVariable}
            placeholder={copy.inspectors.transformOutputVarPlaceholder}
            onChange={(e) =>
              onChange({
                outputVariable: e.target.value.replace(/[^a-zA-Z0-9_]/g, ''),
                transformRule,
              })
            }
            className="w-full rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-2 font-mono text-xs text-slate-800 focus:border-[#1C3B2B] focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-semibold text-[#1C3B2B]">
            {copy.inspectors.transformRuleLabel}
          </label>
          <textarea
            rows={10}
            dir="ltr"
            value={rawJson}
            onChange={(e) => {
              setRawJson(e.target.value);
              try {
                const parsed = JSON.parse(e.target.value) as unknown;
                if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
                  setJsonError(copy.inspectors.transformInvalidJson);
                  return;
                }
                setJsonError(null);
                onChange({
                  outputVariable,
                  transformRule: parsed as Record<string, unknown>,
                });
              } catch {
                setJsonError(copy.inspectors.transformInvalidJson);
              }
            }}
            className="w-full rounded-lg border border-[#D8D3C8] bg-white p-2 font-mono text-xs focus:border-[#1C3B2B] focus:outline-none"
          />
          {jsonError && <p className="text-[11px] text-rose-600">{jsonError}</p>}
        </div>
      </div>

      {onDelete && (
        <div className="border-t border-[#E5E2DC] bg-[#F9F8F6] p-3">
          <button
            type="button"
            onClick={onDelete}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-white py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{copy.inspectors.deleteNode}</span>
          </button>
        </div>
      )}
    </aside>
  );
}
