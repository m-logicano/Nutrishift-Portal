'use client';

import React, { useMemo, useState } from 'react';
import { Clock, Trash2, X } from 'lucide-react';
import { WORKFLOW_CONFIG } from '@/config/workflows';
import { WORKFLOWS_COPY_AR } from '@/copy/workflows.ar';
import { WORKFLOWS_COPY_EN } from '@/copy/workflows.en';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';

type DelayUnit = 'seconds' | 'minutes' | 'hours';

const UNIT_MULTIPLIER_MS: Record<DelayUnit, number> = {
  seconds: 1_000,
  minutes: 60_000,
  hours: 3_600_000,
};

function inferUnit(delayMs: number): DelayUnit {
  if (delayMs >= 3_600_000 && delayMs % 3_600_000 === 0) return 'hours';
  if (delayMs >= 60_000 && delayMs % 60_000 === 0) return 'minutes';
  return 'seconds';
}

export interface DelayInspectorPanelProps {
  readonly nodeId: string;
  readonly delayMs: number;
  readonly delayReason?: string;
  readonly onChange: (next: { readonly delayMs: number; readonly delayReason?: string }) => void;
  readonly onDelete?: () => void;
  readonly onClose: () => void;
}

export function DelayInspectorPanel({
  nodeId,
  delayMs,
  delayReason = '',
  onChange,
  onDelete,
  onClose,
}: DelayInspectorPanelProps): React.ReactElement {
  const { locale } = useSafeLocale();
  const copy = locale === 'en' ? WORKFLOWS_COPY_EN : WORKFLOWS_COPY_AR;
  const safeDelayMs = Math.min(
    Math.max(delayMs || WORKFLOW_CONFIG.DEFAULT_DELAY_MS, WORKFLOW_CONFIG.MIN_DELAY_MS),
    WORKFLOW_CONFIG.MAX_DELAY_MS
  );
  const [unit, setUnit] = useState<DelayUnit>(() => inferUnit(safeDelayMs));

  const displayValue = useMemo(
    () => Math.max(1, Math.round(safeDelayMs / UNIT_MULTIPLIER_MS[unit])),
    [safeDelayMs, unit]
  );

  const commitDuration = (nextVal: number, nextUnit: DelayUnit) => {
    const rawMs = Math.round(nextVal * UNIT_MULTIPLIER_MS[nextUnit]);
    const clampedMs = Math.min(
      Math.max(Number.isFinite(rawMs) ? rawMs : WORKFLOW_CONFIG.DEFAULT_DELAY_MS, WORKFLOW_CONFIG.MIN_DELAY_MS),
      WORKFLOW_CONFIG.MAX_DELAY_MS
    );
    onChange({ delayMs: clampedMs, delayReason: delayReason || undefined });
  };

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-[#E5E2DC] bg-white shadow-lg">
      <div className="flex items-center justify-between border-b border-[#E5E2DC] bg-[#F9F8F6] px-4 py-3">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-sky-500" />
          <div>
            <h3 className="text-sm font-semibold text-[#1C3B2B]">{copy.inspectors.delayTitle}</h3>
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
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-[#1C3B2B]">
              {copy.inspectors.delayDurationLabel}
            </label>
            <input
              type="number"
              min={1}
              value={displayValue}
              onChange={(e) => commitDuration(Number(e.target.value), unit)}
              className="w-full rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-[#1C3B2B] focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-[#1C3B2B]">
              {copy.inspectors.delayUnitLabel}
            </label>
            <select
              value={unit}
              onChange={(e) => {
                const nextUnit = e.target.value as DelayUnit;
                setUnit(nextUnit);
                commitDuration(displayValue, nextUnit);
              }}
              className="w-full rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-[#1C3B2B] focus:outline-none"
            >
              <option value="seconds">{copy.inspectors.delayUnitSeconds}</option>
              <option value="minutes">{copy.inspectors.delayUnitMinutes}</option>
              <option value="hours">{copy.inspectors.delayUnitHours}</option>
            </select>
          </div>
        </div>
        <p className="text-[11px] text-slate-500">{copy.inspectors.delayBoundsHint}</p>

        <div className="space-y-1">
          <label className="block text-xs font-semibold text-[#1C3B2B]">
            {copy.inspectors.delayReasonLabel}
          </label>
          <input
            type="text"
            value={delayReason}
            placeholder={copy.inspectors.delayReasonPlaceholder}
            onChange={(e) =>
              onChange({ delayMs: safeDelayMs, delayReason: e.target.value || undefined })
            }
            className="w-full rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-[#1C3B2B] focus:outline-none"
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
