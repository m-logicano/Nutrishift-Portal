'use client';

import React, { useMemo } from 'react';
import { Sparkles, X } from 'lucide-react';
import { getAiCopy } from '@/copy/ai';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import type { WorkflowCatalogDTO } from '@/lib/workflows/workflow-catalog';

export interface ActionInspectorPanelProps {
  readonly nodeId: string;
  readonly actionId: string;
  readonly params: Record<string, unknown>;
  readonly catalog: WorkflowCatalogDTO;
  readonly onChange: (next: { readonly actionId: string; readonly params: Record<string, unknown> }) => void;
  readonly onClose: () => void;
}

interface JsonSchemaProperty {
  readonly type?: string | string[];
  readonly enum?: readonly string[];
  readonly description?: string;
  readonly default?: unknown;
  readonly items?: { readonly type?: string };
}

function serializeParamForInput(val: unknown): string {
  if (val === undefined || val === null) return '';
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return String(val);
  }
  return JSON.stringify(val, null, 2);
}

export function ActionInspectorPanel({
  nodeId,
  actionId,
  params,
  catalog,
  onChange,
  onClose,
}: ActionInspectorPanelProps) {
  const { locale } = useSafeLocale();
  const copy = getAiCopy(locale === 'en' ? 'en' : 'ar');
  const selectedAction = useMemo(
    () => catalog.actions.find((a) => a.id === actionId) ?? catalog.actions[0],
    [catalog.actions, actionId]
  );

  const schemaProps = useMemo(() => {
    const props = selectedAction?.inputJsonSchema?.properties;
    return (props && typeof props === 'object' ? props : {}) as Record<string, JsonSchemaProperty>;
  }, [selectedAction]);

  const handleParamChange = (key: string, raw: string, prop: JsonSchemaProperty) => {
    const nextParams = { ...params };
    const trimmed = raw.trim();

    if (!trimmed) {
      delete nextParams[key];
      onChange({ actionId, params: nextParams });
      return;
    }

    const typeStr = Array.isArray(prop.type) ? prop.type[0] : prop.type;
    if (typeStr === 'number' || typeStr === 'integer') {
      const parsed = Number(trimmed);
      nextParams[key] = Number.isFinite(parsed) ? parsed : raw;
    } else if (typeStr === 'boolean') {
      nextParams[key] = trimmed === 'true';
    } else if (typeStr === 'array' || typeStr === 'object') {
      try {
        nextParams[key] = JSON.parse(raw);
      } catch {
        nextParams[key] =
          typeStr === 'array'
            ? raw
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            : raw;
      }
    } else {
      nextParams[key] = raw;
    }

    onChange({ actionId, params: nextParams });
  };

  const outputHints = selectedAction?.outputHints;

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-[#E5E2DC] bg-white shadow-lg">
      <div className="flex items-center justify-between border-b border-[#E5E2DC] bg-[#F9F8F6] px-4 py-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#C59B48]" />
          <div>
            <h3 className="text-sm font-semibold text-[#1C3B2B]">{copy.workflowInspector.title}</h3>
            <p className="text-[11px] text-slate-500">{nodeId}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-slate-500 hover:bg-slate-200/60 hover:text-[#1C3B2B]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[#1C3B2B]">
            {copy.workflowInspector.actionLabel}
          </label>
          <select
            value={actionId}
            onChange={(e) => onChange({ actionId: e.target.value, params: {} })}
            className="w-full rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-[#1C3B2B] focus:outline-none"
          >
            {catalog.actions.map((action) => (
              <option key={action.id} value={action.id}>
                [{action.module}] {action.label} ({action.id})
              </option>
            ))}
          </select>
          {selectedAction && (
            <p className="text-[11px] leading-relaxed text-slate-500">{selectedAction.description}</p>
          )}
        </div>

        <div className="space-y-3 border-t border-[#ECE9E2] pt-3">
          {Object.entries(schemaProps).map(([propKey, propSchema]) => {
            const val = params[propKey];
            const typeStr = Array.isArray(propSchema.type) ? propSchema.type[0] : propSchema.type;
            const isProfileSelect = propKey === 'profileKey';
            const isEnumSelect = Array.isArray(propSchema.enum) && propSchema.enum.length > 0;
            const isBoolean = typeStr === 'boolean';
            const isMultiline =
              typeStr === 'object' ||
              typeStr === 'array' ||
              propKey.toLowerCase().includes('prompt') ||
              propKey.toLowerCase().includes('template') ||
              propKey.toLowerCase().includes('text');

            return (
              <div key={propKey} className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">{propKey}</label>
                {isProfileSelect ? (
                  <select
                    value={typeof val === 'string' ? val : ''}
                    onChange={(e) => handleParamChange(propKey, e.target.value, propSchema)}
                    className="w-full rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#1C3B2B] focus:outline-none"
                  >
                    <option value="">{copy.workflowInspector.useProfileDefault}</option>
                    {catalog.routingProfiles.map((prof) => (
                      <option key={prof.profileKey} value={prof.profileKey}>
                        {locale === 'en' ? prof.displayName : (prof.displayNameAr || prof.displayName)} (
                        {prof.profileKey})
                      </option>
                    ))}
                  </select>
                ) : isEnumSelect ? (
                  <select
                    value={typeof val === 'string' ? val : ''}
                    onChange={(e) => handleParamChange(propKey, e.target.value, propSchema)}
                    className="w-full rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#1C3B2B] focus:outline-none"
                  >
                    <option value="">—</option>
                    {propSchema.enum?.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : isBoolean ? (
                  <select
                    value={val === undefined ? '' : String(Boolean(val))}
                    onChange={(e) => handleParamChange(propKey, e.target.value, propSchema)}
                    className="w-full rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#1C3B2B] focus:outline-none"
                  >
                    <option value="">—</option>
                    <option value="true">true</option>
                    <option value="false">false</option>
                  </select>
                ) : isMultiline ? (
                  <textarea
                    rows={typeStr === 'object' || typeStr === 'array' ? 4 : 3}
                    value={serializeParamForInput(val)}
                    onChange={(e) => handleParamChange(propKey, e.target.value, propSchema)}
                    placeholder={
                      typeStr === 'object'
                        ? '{"type":"object","properties":{...}}'
                        : '{{variable}} or $nested.path'
                    }
                    className="w-full rounded-lg border border-[#D8D3C8] bg-white p-2 font-mono text-xs text-slate-800 focus:border-[#1C3B2B] focus:outline-none"
                  />
                ) : (
                  <input
                    type={typeStr === 'number' || typeStr === 'integer' ? 'number' : 'text'}
                    value={serializeParamForInput(val)}
                    onChange={(e) => handleParamChange(propKey, e.target.value, propSchema)}
                    placeholder={propSchema.default !== undefined ? String(propSchema.default) : '$var or value'}
                    className="w-full rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#1C3B2B] focus:outline-none"
                  />
                )}
              </div>
            );
          })}
        </div>

        <div className="rounded-lg border border-[#C59B48]/40 bg-[#C59B48]/10 p-3 text-[11px] text-[#1C3B2B]">
          <p className="font-semibold">{copy.workflowInspector.variableBindingHint}</p>
          {outputHints && outputHints.length > 0 && (
            <div className="mt-2">
              <div className="font-medium text-slate-700">
                {copy.workflowInspector.outputVariablesHint}:
              </div>
              <ul className="mt-1 list-inside list-disc font-mono text-[10px]">
                {outputHints.map((hint) => (
                  <li key={hint}>{hint}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
