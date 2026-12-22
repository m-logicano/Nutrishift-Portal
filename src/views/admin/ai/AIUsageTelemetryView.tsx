'use client';

import { useMemo, useState } from 'react';
import { BarChart3, Filter } from 'lucide-react';
import { AI_CONFIG } from '@/config/ai';
import { DateInput } from '@/components/ui/date-input';
import { getAiCopy, type AiCopyLocale } from '@/copy/ai';
import type { AIAccountDTO } from '@/modules/ai/domain/ai-account.types';
import type { AIUsageSummaryRow } from '@/modules/ai/domain/ai-execution.types';
import type { AIRoutingProfileDTO } from '@/modules/ai/domain/ai-profile.types';

interface AIUsageTelemetryViewProps {
  readonly initialRows: readonly AIUsageSummaryRow[];
  readonly accounts: readonly AIAccountDTO[];
  readonly profiles: readonly AIRoutingProfileDTO[];
  readonly locale: AiCopyLocale;
}

export function AIUsageTelemetryView({
  initialRows,
  accounts,
  profiles,
  locale,
}: AIUsageTelemetryViewProps) {
  const copy = getAiCopy(locale);
  const [rows, setRows] = useState<readonly AIUsageSummaryRow[]>(initialRows);
  const [profileKey, setProfileKey] = useState('');
  const [accountId, setAccountId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const totals = useMemo(() => {
    let requests = 0;
    let errors = 0;
    let tokens = 0;
    let costUsd = 0;
    let latencyWeighted = 0;
    for (const r of rows) {
      requests += r.requestCount;
      errors += r.errorCount;
      tokens += r.totalTokens;
      costUsd += r.estimatedCostUsd;
      latencyWeighted += r.avgLatencyMs * r.requestCount;
    }
    return {
      requests,
      errors,
      tokens,
      costUsd,
      avgLatencyMs: requests > 0 ? Math.round(latencyWeighted / requests) : 0,
    };
  }, [rows]);

  async function applyFilters() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams();
      if (profileKey) qs.set('profileKey', profileKey);
      if (accountId) qs.set('accountId', accountId);
      if (fromDate) qs.set('fromDate', `${fromDate} 00:00:00`);
      if (toDate) qs.set('toDate', `${toDate} 23:59:59`);

      const response = await fetch(`${AI_CONFIG.api.usage}?${qs.toString()}`);
      const body = (await response.json()) as { rows?: AIUsageSummaryRow[]; error?: string };
      if (!response.ok || body.error) {
        throw new Error(body.error ?? copy.errors.unexpectedFailure);
      }
      setRows(body.rows ?? []);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : copy.errors.unexpectedFailure);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#1C3B2B] flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-[#C59B48]" />
          <span>{copy.usagePage.heading}</span>
        </h2>
        <p className="text-sm text-slate-600 mt-1">{copy.usagePage.description}</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{copy.usagePage.totalRequestsLabel}</p>
          <p className="mt-1 text-2xl font-bold text-[#1C3B2B]">{totals.requests.toLocaleString()}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{copy.usagePage.totalTokensLabel}</p>
          <p className="mt-1 text-2xl font-bold text-[#1C3B2B]">{totals.tokens.toLocaleString()}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{copy.usagePage.estimatedCostLabel}</p>
          <p className="mt-1 text-2xl font-bold text-[#C59B48]">${totals.costUsd.toFixed(4)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{copy.usagePage.avgLatencyLabel}</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">{totals.avgLatencyMs}ms</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{copy.usagePage.errorCountLabel}</p>
          <p className="mt-1 text-2xl font-bold text-red-600">{totals.errors.toLocaleString()}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 rounded-2xl border border-slate-200 bg-white p-4 items-end">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            {copy.usagePage.filterProfileLabel}
          </label>
          <select
            value={profileKey}
            onChange={(e) => setProfileKey(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs"
          >
            <option value="">—</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.profileKey}>
                {p.profileKey}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            {copy.usagePage.filterAccountLabel}
          </label>
          <select
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs"
          >
            <option value="">—</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.accountName}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            {copy.usagePage.filterFromLabel}
          </label>
          <DateInput
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            {copy.usagePage.filterToLabel}
          </label>
          <DateInput
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs"
          />
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={applyFilters}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1C3B2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142c20] disabled:opacity-60"
        >
          <Filter className="h-3.5 w-3.5" />
          {copy.usagePage.applyFiltersButton}
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          {copy.usagePage.emptyState}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-xs">
            <thead className="bg-[#F9F8F6] text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-start font-semibold">{copy.usagePage.columns.hour}</th>
                <th className="px-4 py-3 text-start font-semibold">{copy.usagePage.columns.profile}</th>
                <th className="px-4 py-3 text-start font-semibold">{copy.usagePage.columns.model}</th>
                <th className="px-4 py-3 text-start font-semibold">{copy.usagePage.columns.requests}</th>
                <th className="px-4 py-3 text-start font-semibold">{copy.usagePage.columns.tokens}</th>
                <th className="px-4 py-3 text-start font-semibold">{copy.usagePage.columns.latency}</th>
                <th className="px-4 py-3 text-start font-semibold">{copy.usagePage.columns.costUsd}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row, idx) => (
                <tr key={`${row.bucketHour}-${row.accountId}-${row.modelName}-${idx}`} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 font-mono text-slate-700">{row.bucketHour}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-700">{row.profileKey ?? '—'}</td>
                  <td className="px-4 py-2.5 font-mono text-[#1C3B2B]">{row.modelName}</td>
                  <td className="px-4 py-2.5">
                    <span className="font-semibold text-slate-900">{row.requestCount}</span>{' '}
                    {row.errorCount > 0 && (
                      <span className="text-red-600">({row.errorCount})</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-700">
                    {row.totalTokens.toLocaleString()} ({row.promptTokens}/{row.completionTokens})
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">{row.avgLatencyMs}ms</td>
                  <td className="px-4 py-2.5 font-mono font-semibold text-[#C59B48]">
                    ${row.estimatedCostUsd.toFixed(5)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
