'use client';

import React, { useState } from 'react';
import { BookOpen, Sparkles, Trash2, X } from 'lucide-react';
import { ResourcePickerPopover } from '@/components/admin/resources/ResourcePickerPopover';
import { Button } from '@/components/ui/button';
import { getResourcesCopy } from '@/copy/resources';
import { WORKFLOWS_COPY_AR } from '@/copy/workflows.ar';
import { WORKFLOWS_COPY_EN } from '@/copy/workflows.en';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import type { WorkflowCatalogDTO } from '@/lib/workflows/workflow-catalog';
import type { ResourceProviderKey } from '@/config/resources';

export interface ResourceNodeDraft {
  readonly selectionMode: 'specific' | 'category_query';
  readonly providerKey?: ResourceProviderKey;
  readonly resourceId?: string;
  readonly categorySlug?: string;
  readonly requiredTags: readonly string[];
  readonly variantSelector?: string;
  readonly outputNamespace: string;
  readonly failIfUnmatched: boolean;
  readonly displayTitle?: string;
}

export interface ResourceInspectorPanelProps {
  readonly nodeId: string;
  readonly data: ResourceNodeDraft;
  readonly catalog: WorkflowCatalogDTO;
  readonly onChange: (next: ResourceNodeDraft) => void;
  readonly onDelete?: () => void;
  readonly onClose: () => void;
}

const VARIANT_SELECTOR_PRESETS = ['$patientSex', '$primaryGoal', '$planTier', '$locale'];

export function ResourceInspectorPanel({
  nodeId,
  data,
  catalog,
  onChange,
  onDelete,
  onClose,
}: ResourceInspectorPanelProps): React.ReactElement {
  const { locale } = useSafeLocale();
  const uiLocale: 'ar' | 'en' = locale === 'en' ? 'en' : 'ar';
  const copy = getResourcesCopy(uiLocale);
  const wfCopy = uiLocale === 'en' ? WORKFLOWS_COPY_EN : WORKFLOWS_COPY_AR;
  const [pickerOpen, setPickerOpen] = useState(false);

  const namespace = data.outputNamespace || 'resource';
  const categories = catalog.resourceCategories ?? [];
  const resources = catalog.resources ?? [];
  const outputVars = [
    `{{${namespace}.title}}`,
    `{{${namespace}.url}}`,
    `{{${namespace}.suggestedMessage}}`,
    `{{${namespace}.matchedVariantKey}}`,
  ];

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-[#E5E2DC] bg-white shadow-lg">
      <div className="flex items-center justify-between border-b border-[#E5E2DC] bg-[#F9F8F6] px-4 py-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[#1C3B2B]" />
          <div>
            <h3 className="text-sm font-semibold text-[#1C3B2B]">{copy.workflowNode.inspectorTitle}</h3>
            <p className="text-[11px] text-slate-500">{nodeId}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-slate-500 hover:bg-slate-200/60 hover:text-[#1C3B2B] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <div className="space-y-1">
          <label className="block text-xs font-semibold text-[#1C3B2B]">
            {copy.workflowNode.selectionModeLabel}
          </label>
          <select
            value={data.selectionMode}
            onChange={(e) =>
              onChange({
                ...data,
                selectionMode: e.target.value as 'specific' | 'category_query',
              })
            }
            className="w-full rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-2 text-xs"
          >
            <option value="specific">{copy.workflowNode.modeSpecific}</option>
            <option value="category_query">{copy.workflowNode.modeCategory}</option>
          </select>
        </div>

        {data.selectionMode === 'specific' ? (
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#1C3B2B]">
              {copy.workflowNode.resourceLabel}
            </label>
            <div className="rounded-lg border border-[#E5E2DC] bg-[#F9F8F6] p-2.5 text-xs">
              <div className="font-bold text-slate-900">
                {data.displayTitle || data.resourceId || '—'}
              </div>
              {data.providerKey && (
                <div className="text-[10px] text-slate-500 font-mono">{data.providerKey}</div>
              )}
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setPickerOpen(true)}
              className="w-full border-[#C59B48]/60 text-[#1C3B2B] hover:bg-[#C59B48]/10 text-xs font-bold"
            >
              <Sparkles className="h-3.5 w-3.5 me-1.5 text-[#C59B48]" />
              {copy.picker.buttonLabel}
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#1C3B2B]">
                {copy.workflowNode.categoryLabel}
              </label>
              <select
                value={data.categorySlug ?? ''}
                onChange={(e) => onChange({ ...data, categorySlug: e.target.value })}
                className="w-full rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-2 text-xs"
              >
                <option value="">—</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {uiLocale === 'en' ? cat.nameEn : cat.nameAr} ({cat.slug})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#1C3B2B]">
                {copy.workflowNode.tagsLabel}
              </label>
              <input
                type="text"
                value={data.requiredTags.join(', ')}
                onChange={(e) =>
                  onChange({
                    ...data,
                    requiredTags: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>
        )}

        <div className="space-y-1">
          <label className="block text-xs font-semibold text-[#1C3B2B]">
            {copy.workflowNode.variantSelectorLabel}
          </label>
          <select
            value={data.variantSelector ?? ''}
            onChange={(e) =>
              onChange({ ...data, variantSelector: e.target.value || undefined })
            }
            className="w-full rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-2 text-xs font-mono"
          >
            <option value="">Auto (sex → goal → locale)</option>
            {VARIANT_SELECTOR_PRESETS.map((preset) => (
              <option key={preset} value={preset}>
                {preset}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-semibold text-[#1C3B2B]">
            {copy.workflowNode.outputNamespaceLabel}
          </label>
          <input
            type="text"
            value={data.outputNamespace}
            onChange={(e) =>
              onChange({
                ...data,
                outputNamespace: e.target.value.replace(/[^a-zA-Z0-9_]/g, ''),
              })
            }
            className="w-full rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-1.5 font-mono text-xs"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={data.failIfUnmatched}
            onChange={(e) => onChange({ ...data, failIfUnmatched: e.target.checked })}
          />
          <span>{copy.workflowNode.failIfUnmatchedLabel}</span>
        </label>

        <div className="rounded-lg border border-[#C59B48]/40 bg-[#C59B48]/10 p-3 text-[11px] text-[#1C3B2B] space-y-1">
          <div className="font-semibold">{copy.workflowNode.outputsPreviewLabel}</div>
          <div className="flex flex-wrap gap-1">
            {outputVars.map((v) => (
              <code key={v} className="rounded bg-white px-1.5 py-0.5 text-[10px] border border-[#C59B48]/30">
                {v}
              </code>
            ))}
          </div>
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
            <span>{wfCopy.inspectors.deleteNode}</span>
          </button>
        </div>
      )}

      <ResourcePickerPopover
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        locale={uiLocale}
        initialItems={resources.length > 0 ? resources : undefined}
        onSelectItem={(item) =>
          onChange({
            ...data,
            selectionMode: 'specific',
            providerKey: item.ref.providerKey,
            resourceId: item.ref.resourceId,
            displayTitle: uiLocale === 'en' ? item.titleEn : item.titleAr,
          })
        }
      />
    </aside>
  );
}
