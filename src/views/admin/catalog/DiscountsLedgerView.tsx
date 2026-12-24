'use client';

import React, { useMemo, useState, useTransition } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Percent,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Power,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { formatDateDDMMYYYY } from '@/lib/formatters/date';
import { getCatalogDiscountsCopy } from '@/copy/catalog-discounts';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import type { CatalogService } from '@/modules/catalog/domain/catalog.types';
import type {
  DiscountRuleStatus,
  ServiceDiscountRule,
} from '@/modules/catalog/domain/discount.types';
import { getDiscountRuleStatus } from '@/modules/catalog/domain/discount-resolver';
import {
  deleteDiscountRuleAction,
  toggleDiscountRuleAction,
} from '@/actions/catalog';
import { DiscountRuleModal } from '@/components/admin/catalog/DiscountRuleModal';

interface DiscountsLedgerViewProps {
  initialRules: ServiceDiscountRule[];
  services: CatalogService[];
  todayIso: string;
}

const STATUS_BADGE_CLASSES: Record<DiscountRuleStatus, string> = {
  active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  scheduled: 'bg-blue-50 text-blue-800 border-blue-200',
  expired: 'bg-slate-100 text-slate-600 border-slate-200',
  disabled: 'bg-amber-50 text-amber-800 border-amber-200',
};

export function DiscountsLedgerView({
  initialRules,
  services,
  todayIso,
}: DiscountsLedgerViewProps) {
  const { locale } = useSafeLocale();
  const copy = getCatalogDiscountsCopy(locale);

  const [rules, setRules] = useState<ServiceDiscountRule[]>(initialRules);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DiscountRuleStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedRule, setSelectedRule] = useState<ServiceDiscountRule | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const serviceNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of services) {
      map.set(s.item_code, s.item_name);
      map.set(s.id, s.item_name);
    }
    return map;
  }, [services]);

  const rulesWithStatus = useMemo(() => {
    return rules.map((rule) => ({
      rule,
      status: getDiscountRuleStatus(rule, todayIso),
    }));
  }, [rules, todayIso]);

  const counts = useMemo(() => {
    const result = { all: rulesWithStatus.length, active: 0, scheduled: 0, expired: 0, disabled: 0 };
    for (const item of rulesWithStatus) {
      result[item.status] += 1;
    }
    return result;
  }, [rulesWithStatus]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rulesWithStatus.filter(({ rule, status }) => {
      if (statusFilter !== 'all' && status !== statusFilter) return false;
      if (!q) return true;
      const matchesTitle = rule.title.toLowerCase().includes(q);
      const matchesService = rule.service_codes.some((code) => {
        const name = serviceNameMap.get(code)?.toLowerCase() ?? '';
        return code.toLowerCase().includes(q) || name.includes(q);
      });
      return matchesTitle || matchesService;
    });
  }, [rulesWithStatus, statusFilter, search, serviceNameMap]);

  const handleSaved = (saved: ServiceDiscountRule) => {
    setRules((prev) => {
      const idx = prev.findIndex((r) => r.id === saved.id);
      if (idx !== -1) {
        const next = [...prev];
        next[idx] = saved;
        return next;
      }
      return [saved, ...prev];
    });
  };

  const handleToggle = (rule: ServiceDiscountRule) => {
    setBanner(null);
    startTransition(async () => {
      const res = await toggleDiscountRuleAction(rule.id, !rule.is_active, rule.modified);
      if (res.success && res.rule) {
        handleSaved(res.rule);
        setBanner({ type: 'success', message: res.message });
      } else {
        setBanner({ type: 'error', message: res.message });
      }
    });
  };

  const handleDelete = (rule: ServiceDiscountRule) => {
    if (!window.confirm(copy.confirmDelete(rule.title))) return;
    setBanner(null);
    startTransition(async () => {
      const res = await deleteDiscountRuleAction(rule.id);
      if (res.success) {
        setRules((prev) => prev.filter((r) => r.id !== rule.id));
        setBanner({ type: 'success', message: res.message });
      } else {
        setBanner({ type: 'error', message: res.message });
      }
    });
  };

  return (
    <div className="space-y-4">
      {banner && (
        <div
          className={cn(
            'p-3 rounded-xl text-xs font-medium flex items-center gap-2 border',
            banner.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          )}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{banner.message}</span>
        </div>
      )}

      {/* Header Controls */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="pr-9 text-xs h-9 bg-[#F9F8F6] focus:bg-white"
            />
          </div>

          <Button
            size="sm"
            onClick={() => {
              setSelectedRule(null);
              setModalOpen(true);
            }}
            className="bg-[#1C3B2B] hover:bg-[#12251B] text-white gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{copy.newRuleButton}</span>
          </Button>
        </div>

        {/* Status Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'active', 'scheduled', 'expired', 'disabled'] as const).map((statusKey) => (
            <button
              key={statusKey}
              type="button"
              onClick={() => setStatusFilter(statusKey)}
              className={cn(
                'px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer flex items-center gap-1.5',
                statusFilter === statusKey
                  ? 'bg-[#1C3B2B] text-white border-[#1C3B2B]'
                  : 'bg-[#F9F8F6] text-slate-700 border-slate-200 hover:bg-slate-100'
              )}
            >
              <span>{copy.filters[statusKey]}</span>
              <span
                className={cn(
                  'px-1.5 py-0.2 rounded-full text-[10px] font-mono',
                  statusFilter === statusKey
                    ? 'bg-white/20 text-white'
                    : 'bg-white text-slate-600'
                )}
              >
                {counts[statusKey]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Rules Table */}
      <Card className="border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
              <tr>
                <th className="py-3 px-4">{copy.table.title}</th>
                <th className="py-3 px-4">{copy.table.services}</th>
                <th className="py-3 px-4">{copy.table.discount}</th>
                <th className="py-3 px-4">{copy.table.period}</th>
                <th className="py-3 px-4">{copy.table.priority}</th>
                <th className="py-3 px-4">{copy.table.status}</th>
                <th className="py-3 px-4 text-center">{copy.table.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    {copy.emptyState}
                  </td>
                </tr>
              ) : (
                filtered.map(({ rule, status }) => (
                  <tr key={rule.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-[#1C3B2B]">{rule.title}</div>
                      <div className="text-[10px] font-mono text-slate-400 mt-0.5" dir="ltr">
                        {rule.id}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {rule.service_codes.map((code) => (
                          <Badge
                            key={code}
                            variant="outline"
                            className="text-[10px] bg-[#F9F8F6] text-slate-700 border-slate-200"
                          >
                            {serviceNameMap.get(code) || code}
                          </Badge>
                        ))}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-mono font-bold text-emerald-700">
                      <span className="inline-flex items-center gap-1 bg-emerald-50 border border-emerald-200 rounded-md px-2 py-0.5">
                        {rule.discount.kind === 'percent' ? (
                          <>
                            <Percent className="w-3 h-3" />
                            <span>-{rule.discount.value}%</span>
                          </>
                        ) : (
                          <span>
                            -{rule.discount.value} {rule.currency}
                          </span>
                        )}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-slate-700 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#C59B48]" />
                        <span dir="ltr">
                          {formatDateDDMMYYYY(rule.valid_from)} → {formatDateDDMMYYYY(rule.valid_upto)}
                        </span>
                      </span>
                    </td>

                    <td className="py-3.5 px-4 font-mono">
                      <Badge variant="outline" className="text-[10px] border-[#C59B48]/40 text-[#1C3B2B]">
                        {copy.table.priorityBadge(rule.priority)}
                      </Badge>
                    </td>

                    <td className="py-3.5 px-4">
                      <Badge variant="outline" className={cn('text-[10px]', STATUS_BADGE_CLASSES[status])}>
                        {copy.status[status]}
                      </Badge>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleToggle(rule)}
                          title={rule.is_active ? copy.table.toggleDisable : copy.table.toggleEnable}
                          className={cn(
                            'h-8 w-8 p-0',
                            rule.is_active
                              ? 'text-emerald-600 hover:bg-emerald-50'
                              : 'text-slate-400 hover:bg-slate-100'
                          )}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => {
                            setSelectedRule(rule);
                            setModalOpen(true);
                          }}
                          title={copy.table.edit}
                          className="h-8 w-8 p-0 text-slate-500 hover:text-[#1C3B2B] hover:bg-emerald-50"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleDelete(rule)}
                          title={copy.table.delete}
                          className="h-8 w-8 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <DiscountRuleModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        rule={selectedRule}
        services={services}
        todayIso={todayIso}
        onSaved={handleSaved}
      />
    </div>
  );
}
