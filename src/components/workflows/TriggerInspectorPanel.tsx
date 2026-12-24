'use client';

import React from 'react';
import { X, Zap } from 'lucide-react';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { WORKFLOWS_COPY_AR } from '@/copy/workflows.ar';
import { WORKFLOWS_COPY_EN } from '@/copy/workflows.en';
import type { WorkflowCatalogDTO } from '@/lib/workflows/workflow-catalog';

export interface TriggerInspectorPanelProps {
  readonly nodeId: string;
  readonly event: string;
  readonly catalog: WorkflowCatalogDTO;
  readonly onChange: (event: string) => void;
  readonly onClose: () => void;
}

export function TriggerInspectorPanel({
  nodeId,
  event,
  catalog,
  onChange,
  onClose,
}: TriggerInspectorPanelProps) {
  const { locale } = useSafeLocale();
  const copy = locale === 'en' ? WORKFLOWS_COPY_EN : WORKFLOWS_COPY_AR;
  const selectedTrigger = catalog.triggers.find((t) => t.event === event);

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-[#E5E2DC] bg-white shadow-lg">
      <div className="flex items-center justify-between border-b border-[#E5E2DC] bg-[#F9F8F6] px-4 py-3">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-amber-500" />
          <div>
            <h3 className="text-sm font-semibold text-[#1C3B2B]">{copy.inspectors.triggerTitle}</h3>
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
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[#1C3B2B]">
            {copy.inspectors.triggerEventLabel}
          </label>
          <select
            value={event}
            onChange={(e) => onChange(e.target.value)}
            className="w-full rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-[#1C3B2B] focus:outline-none"
          >
            <option value="">{copy.inspectors.triggerEventPlaceholder}</option>
            {catalog.triggers.map((trigger) => (
              <option key={trigger.event} value={trigger.event}>
                [{trigger.module}] {trigger.label} ({trigger.event})
              </option>
            ))}
          </select>
          {event && !selectedTrigger && (
            <input
              type="text"
              value={event}
              onChange={(e) => onChange(e.target.value)}
              className="mt-2 w-full rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 focus:border-[#1C3B2B] focus:outline-none"
            />
          )}
          {selectedTrigger && (
            <p className="text-[11px] leading-relaxed text-slate-500">
              {selectedTrigger.description}
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}
