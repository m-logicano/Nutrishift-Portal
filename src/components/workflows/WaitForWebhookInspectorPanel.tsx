'use client';

import React from 'react';
import { Trash2, Webhook, X } from 'lucide-react';
import { WORKFLOW_CONFIG } from '@/config/workflows';
import { WORKFLOWS_COPY_AR } from '@/copy/workflows.ar';
import { WORKFLOWS_COPY_EN } from '@/copy/workflows.en';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';

export interface WaitForWebhookInspectorPanelProps {
  readonly nodeId: string;
  readonly webhookSlug: string;
  readonly timeoutSeconds: number;
  readonly correlationField: string;
  readonly timeoutHandle: string;
  readonly onChange: (next: {
    readonly webhookSlug: string;
    readonly timeoutSeconds: number;
    readonly correlationField: string;
    readonly timeoutHandle: string;
  }) => void;
  readonly onDelete?: () => void;
  readonly onClose: () => void;
}

export function WaitForWebhookInspectorPanel({
  nodeId,
  webhookSlug,
  timeoutSeconds,
  correlationField,
  timeoutHandle,
  onChange,
  onDelete,
  onClose,
}: WaitForWebhookInspectorPanelProps): React.ReactElement {
  const { locale } = useSafeLocale();
  const copy = locale === 'en' ? WORKFLOWS_COPY_EN : WORKFLOWS_COPY_AR;

  const update = (patch: Partial<WaitForWebhookInspectorPanelProps>) => {
    const nextTimeout = patch.timeoutSeconds ?? timeoutSeconds;
    const clampedTimeout = Math.min(
      Math.max(
        Number.isFinite(nextTimeout) ? Math.round(nextTimeout) : WORKFLOW_CONFIG.DEFAULT_WEBHOOK_TIMEOUT_SECONDS,
        WORKFLOW_CONFIG.MIN_WEBHOOK_TIMEOUT_SECONDS
      ),
      WORKFLOW_CONFIG.MAX_WEBHOOK_TIMEOUT_SECONDS
    );
    onChange({
      webhookSlug: patch.webhookSlug ?? webhookSlug,
      timeoutSeconds: clampedTimeout,
      correlationField: patch.correlationField ?? correlationField,
      timeoutHandle: patch.timeoutHandle ?? timeoutHandle,
    });
  };

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-[#E5E2DC] bg-white shadow-lg">
      <div className="flex items-center justify-between border-b border-[#E5E2DC] bg-[#F9F8F6] px-4 py-3">
        <div className="flex items-center gap-2">
          <Webhook className="h-4 w-4 text-amber-600" />
          <div>
            <h3 className="text-sm font-semibold text-[#1C3B2B]">{copy.inspectors.webhookTitle}</h3>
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
            {copy.inspectors.webhookSlugLabel}
          </label>
          <input
            type="text"
            dir="ltr"
            value={webhookSlug}
            placeholder={copy.inspectors.webhookSlugPlaceholder}
            onChange={(e) => update({ webhookSlug: e.target.value })}
            className="w-full rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-2 font-mono text-xs text-slate-800 focus:border-[#1C3B2B] focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-semibold text-[#1C3B2B]">
            {copy.inspectors.webhookTimeoutLabel}
          </label>
          <input
            type="number"
            min={WORKFLOW_CONFIG.MIN_WEBHOOK_TIMEOUT_SECONDS}
            max={WORKFLOW_CONFIG.MAX_WEBHOOK_TIMEOUT_SECONDS}
            value={timeoutSeconds}
            onChange={(e) => update({ timeoutSeconds: Number(e.target.value) })}
            className="w-full rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-[#1C3B2B] focus:outline-none"
          />
          <p className="text-[10px] text-slate-500">{copy.inspectors.webhookTimeoutBoundsHint}</p>
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-semibold text-[#1C3B2B]">
            {copy.inspectors.webhookCorrelationLabel}
          </label>
          <input
            type="text"
            dir="ltr"
            value={correlationField}
            placeholder={copy.inspectors.webhookCorrelationPlaceholder}
            onChange={(e) => update({ correlationField: e.target.value })}
            className="w-full rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-2 font-mono text-xs text-slate-800 focus:border-[#1C3B2B] focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-semibold text-[#1C3B2B]">
            {copy.inspectors.webhookTimeoutHandleLabel}
          </label>
          <input
            type="text"
            dir="ltr"
            value={timeoutHandle}
            placeholder={copy.inspectors.webhookTimeoutHandlePlaceholder}
            onChange={(e) => update({ timeoutHandle: e.target.value })}
            className="w-full rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-2 font-mono text-xs text-slate-800 focus:border-[#1C3B2B] focus:outline-none"
          />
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
