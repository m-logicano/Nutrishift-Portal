'use client';

import React, { useMemo, useState } from 'react';
import { GitBranch, Plus, Trash2, X } from 'lucide-react';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { WORKFLOWS_COPY_AR } from '@/copy/workflows.ar';
import { WORKFLOWS_COPY_EN } from '@/copy/workflows.en';

export interface ConditionInspectorPanelProps {
  readonly nodeId: string;
  readonly rule: Record<string, unknown>;
  readonly trueLabel?: string;
  readonly falseLabel?: string;
  readonly onChange: (next: {
    readonly rule: Record<string, unknown>;
    readonly trueLabel?: string;
    readonly falseLabel?: string;
  }) => void;
  readonly onDelete?: () => void;
  readonly onClose: () => void;
}

const OPERATORS = ['==', '===', '!=', '!==', '>', '>=', '<', '<=', 'in', 'is_non_empty'] as const;
type ConditionOp = (typeof OPERATORS)[number];

interface SimpleClause {
  field: string;
  op: ConditionOp;
  value: string;
}

function parseValueLiteral(raw: string): unknown {
  const trimmed = raw.trim();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed === 'null') return null;
  if (trimmed !== '' && !Number.isNaN(Number(trimmed))) return Number(trimmed);
  return raw;
}

function clauseToRule(clause: SimpleClause): Record<string, unknown> {
  const varExpr = { var: clause.field.trim() };
  if (clause.op === 'is_non_empty') {
    return { is_non_empty: [varExpr] };
  }
  return { [clause.op]: [varExpr, parseValueLiteral(clause.value)] };
}

function parseSimpleClause(expr: unknown): SimpleClause | null {
  if (!expr || typeof expr !== 'object' || Array.isArray(expr)) return null;
  const entries = Object.entries(expr as Record<string, unknown>);
  if (entries.length !== 1) return null;
  const [op, args] = entries[0];
  if (!(OPERATORS as readonly string[]).includes(op) || !Array.isArray(args) || args.length === 0) {
    return null;
  }
  const first = args[0] as { var?: unknown };
  if (!first || typeof first !== 'object' || typeof first.var !== 'string') return null;
  return {
    field: first.var,
    op: op as ConditionOp,
    value: args[1] === undefined || args[1] === null ? '' : String(args[1]),
  };
}

function extractVisualModel(
  rule: Record<string, unknown>
): { combinator: 'and' | 'or'; clauses: SimpleClause[] } | null {
  const single = parseSimpleClause(rule);
  if (single) return { combinator: 'and', clauses: [single] };

  const entries = Object.entries(rule);
  if (entries.length !== 1) return null;
  const [op, args] = entries[0];
  if ((op !== 'and' && op !== 'or') || !Array.isArray(args)) return null;

  const clauses: SimpleClause[] = [];
  for (const item of args) {
    const parsed = parseSimpleClause(item);
    if (!parsed) return null;
    clauses.push(parsed);
  }
  return { combinator: op, clauses };
}

export function ConditionInspectorPanel({
  nodeId,
  rule,
  trueLabel = 'True',
  falseLabel = 'False',
  onChange,
  onDelete,
  onClose,
}: ConditionInspectorPanelProps) {
  const { locale } = useSafeLocale();
  const copy = locale === 'en' ? WORKFLOWS_COPY_EN : WORKFLOWS_COPY_AR;
  const visualModel = useMemo(() => extractVisualModel(rule), [rule]);
  const [mode, setMode] = useState<'visual' | 'json'>(visualModel ? 'visual' : 'json');
  const [rawJson, setRawJson] = useState(() => JSON.stringify(rule, null, 2));
  const [jsonError, setJsonError] = useState<string | null>(null);

  const commitClauses = (combinator: 'and' | 'or', clauses: SimpleClause[]) => {
    const valid = clauses.filter((c) => c.field.trim().length > 0);
    const nextRule =
      valid.length === 1
        ? clauseToRule(valid[0])
        : { [combinator]: valid.map(clauseToRule) };
    setRawJson(JSON.stringify(nextRule, null, 2));
    setJsonError(null);
    onChange({ rule: nextRule, trueLabel, falseLabel });
  };

  const activeVisual = visualModel ?? {
    combinator: 'and' as const,
    clauses: [{ field: 'primaryGoal', op: '==' as ConditionOp, value: 'weight_loss' }],
  };

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-[#E5E2DC] bg-white shadow-lg">
      <div className="flex items-center justify-between border-b border-[#E5E2DC] bg-[#F9F8F6] px-4 py-3">
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-purple-500" />
          <div>
            <h3 className="text-sm font-semibold text-[#1C3B2B]">{copy.inspectors.conditionTitle}</h3>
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
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#F9F8F6] p-1 border border-[#E5E2DC]">
          <button
            type="button"
            onClick={() => setMode('visual')}
            className={`rounded-md py-1 text-[11px] font-semibold cursor-pointer ${
              mode === 'visual' ? 'bg-[#1C3B2B] text-white' : 'text-slate-600'
            }`}
          >
            {copy.inspectors.conditionModeVisual}
          </button>
          <button
            type="button"
            onClick={() => {
              setRawJson(JSON.stringify(rule, null, 2));
              setMode('json');
            }}
            className={`rounded-md py-1 text-[11px] font-semibold cursor-pointer ${
              mode === 'json' ? 'bg-[#1C3B2B] text-white' : 'text-slate-600'
            }`}
          >
            {copy.inspectors.conditionModeJson}
          </button>
        </div>

        {mode === 'visual' ? (
          <div className="space-y-3">
            {activeVisual.clauses.length > 1 && (
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-700">
                  {copy.inspectors.conditionCombinator}
                </label>
                <select
                  value={activeVisual.combinator}
                  onChange={(e) =>
                    commitClauses(e.target.value as 'and' | 'or', activeVisual.clauses)
                  }
                  className="w-full rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="and">{copy.inspectors.conditionCombinatorAll}</option>
                  <option value="or">{copy.inspectors.conditionCombinatorAny}</option>
                </select>
              </div>
            )}

            {activeVisual.clauses.map((clause, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded-lg border border-[#E5E2DC] bg-[#F9F8F6]/70 p-2.5"
              >
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={clause.field}
                    placeholder={copy.inspectors.conditionFieldPlaceholder}
                    onChange={(e) => {
                      const next = activeVisual.clauses.map((c, i) =>
                        i === idx ? { ...c, field: e.target.value } : c
                      );
                      commitClauses(activeVisual.combinator, next);
                    }}
                    className="flex-1 rounded-md border border-[#D8D3C8] bg-white px-2 py-1 font-mono text-xs"
                  />
                  {activeVisual.clauses.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = activeVisual.clauses.filter((_, i) => i !== idx);
                        commitClauses(activeVisual.combinator, next);
                      }}
                      aria-label={copy.inspectors.conditionRemoveRule}
                      className="rounded p-1 text-rose-500 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={clause.op}
                    onChange={(e) => {
                      const next = activeVisual.clauses.map((c, i) =>
                        i === idx ? { ...c, op: e.target.value as ConditionOp } : c
                      );
                      commitClauses(activeVisual.combinator, next);
                    }}
                    className="rounded-md border border-[#D8D3C8] bg-white px-2 py-1 font-mono text-xs"
                  >
                    {OPERATORS.map((op) => (
                      <option key={op} value={op}>
                        {op}
                      </option>
                    ))}
                  </select>
                  {clause.op !== 'is_non_empty' && (
                    <input
                      type="text"
                      value={clause.value}
                      placeholder={copy.inspectors.conditionValuePlaceholder}
                      onChange={(e) => {
                        const next = activeVisual.clauses.map((c, i) =>
                          i === idx ? { ...c, value: e.target.value } : c
                        );
                        commitClauses(activeVisual.combinator, next);
                      }}
                      className="rounded-md border border-[#D8D3C8] bg-white px-2 py-1 text-xs"
                    />
                  )}
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                commitClauses(activeVisual.combinator, [
                  ...activeVisual.clauses,
                  { field: '', op: '==', value: '' },
                ])
              }
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#C59B48] py-1.5 text-xs font-semibold text-[#1C3B2B] hover:bg-[#C59B48]/10 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{copy.inspectors.conditionAddRule}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <textarea
              rows={8}
              dir="ltr"
              value={rawJson}
              onChange={(e) => {
                setRawJson(e.target.value);
                try {
                  const parsed = JSON.parse(e.target.value) as Record<string, unknown>;
                  setJsonError(null);
                  onChange({ rule: parsed, trueLabel, falseLabel });
                } catch {
                  setJsonError(copy.inspectors.conditionInvalidJson);
                }
              }}
              className="w-full rounded-lg border border-[#D8D3C8] bg-white p-2 font-mono text-xs focus:border-[#1C3B2B] focus:outline-none"
            />
            {jsonError && <p className="text-[11px] text-rose-600">{jsonError}</p>}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 border-t border-[#ECE9E2] pt-3">
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-600">
              {copy.inspectors.conditionTrueLabel}
            </label>
            <input
              type="text"
              value={trueLabel}
              onChange={(e) => onChange({ rule, trueLabel: e.target.value, falseLabel })}
              className="w-full rounded-md border border-[#D8D3C8] px-2 py-1 text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-600">
              {copy.inspectors.conditionFalseLabel}
            </label>
            <input
              type="text"
              value={falseLabel}
              onChange={(e) => onChange({ rule, trueLabel, falseLabel: e.target.value })}
              className="w-full rounded-md border border-[#D8D3C8] px-2 py-1 text-xs"
            />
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
            <span>{copy.inspectors.deleteNode}</span>
          </button>
        </div>
      )}
    </aside>
  );
}
