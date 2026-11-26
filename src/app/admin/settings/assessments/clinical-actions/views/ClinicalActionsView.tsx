'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Edit2,
  Trash2,
  Sparkles,
  AlertCircle,
  Tag,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { CLINICAL_ACTION_CATEGORIES } from '@/config/clinical-actions';
import { ClinicalActionRuleDialog } from './ClinicalActionRuleDialog';
import {
  upsertClinicalActionRuleAction,
  toggleClinicalActionRuleAction,
  deleteClinicalActionRuleAction,
} from '@/modules/clinical-actions/application/manage-clinical-actions.action';
import type {
  ClinicalActionRule,
  UpsertClinicalActionRuleInput,
} from '@/modules/clinical-actions/domain/clinical-action.types';

interface ClinicalActionsViewProps {
  initialRules: ClinicalActionRule[];
  locale?: AdminUiLocale;
}

export function ClinicalActionsView({ initialRules, locale = 'ar' }: ClinicalActionsViewProps) {
  const router = useRouter();
  const copy = locale === 'en' ? assessmentsCopyEn.clinicalActions : assessmentsCopyAr.clinicalActions;
  const isAr = locale !== 'en';

  const [rules, setRules] = useState<ClinicalActionRule[]>(initialRules);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedRule, setSelectedRule] = useState<ClinicalActionRule | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [, startTransition] = useTransition();
  const [bannerMsg, setBannerMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const filteredRules = rules.filter((r) => {
    if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
    return true;
  });

  const handleSaveRule = async (input: UpsertClinicalActionRuleInput) => {
    const res = await upsertClinicalActionRuleAction(input);
    if (!res.success || !res.data) {
      throw new Error(res.error || 'Failed to save rule');
    }
    setBannerMsg({ type: 'success', text: isAr ? 'تم حفظ القاعدة بنجاح' : 'Rule saved successfully' });
    router.refresh();
  };

  const handleToggleActive = (id: string, currentActive: boolean) => {
    startTransition(async () => {
      const res = await toggleClinicalActionRuleAction(id, !currentActive);
      if (res.success && res.data) {
        setRules((prev) => prev.map((r) => (r.id === id ? res.data! : r)));
        router.refresh();
      } else {
        setBannerMsg({ type: 'error', text: res.error || 'Failed to update rule status' });
      }
    });
  };

  const handleDeleteRule = (id: string) => {
    if (!window.confirm(copy.dialog.deleteConfirm)) return;
    startTransition(async () => {
      const res = await deleteClinicalActionRuleAction(id);
      if (res.success) {
        setRules((prev) => prev.filter((r) => r.id !== id));
        setBannerMsg({ type: 'success', text: isAr ? 'تم حذف القاعدة' : 'Rule deleted' });
        router.refresh();
      } else {
        setBannerMsg({ type: 'error', text: res.error || 'Failed to delete rule' });
      }
    });
  };

  const getSeverityBadge = (severity: ClinicalActionRule['severity']) => {
    switch (severity) {
      case 'critical':
        return <Badge variant="destructive" className="text-[10px]">{copy.severities.critical}</Badge>;
      case 'important':
        return <Badge className="bg-amber-600 hover:bg-amber-700 text-white text-[10px]">{copy.severities.important}</Badge>;
      default:
        return <Badge variant="secondary" className="text-[10px]">{copy.severities.advisory}</Badge>;
    }
  };

  return (
    <div className="space-y-4">
      {/* Action Header & Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-muted/30 rounded-xl border">
        <div className="flex items-center gap-3">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-[200px] h-9 rounded-md border border-input bg-transparent px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="all">{isAr ? 'كافة التصنيفات' : 'All Categories'}</option>
            {CLINICAL_ACTION_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {copy.categories[cat]}
              </option>
            ))}
          </select>

          <span className="text-xs text-muted-foreground">
            {isAr ? `${filteredRules.length} قاعدة مسجلة` : `${filteredRules.length} rules registered`}
          </span>
        </div>

        <Button
          onClick={() => {
            setSelectedRule(null);
            setDialogOpen(true);
          }}
          className="bg-[#1C3B2B] hover:bg-[#152e22] text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{copy.addRuleBtn}</span>
        </Button>
      </div>

      {bannerMsg && (
        <div
          className={`p-3 rounded-lg text-xs flex items-center gap-2 ${
            bannerMsg.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {bannerMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{bannerMsg.text}</span>
        </div>
      )}

      {/* Rules Table */}
      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-muted/50 border-b">
            <tr>
              <th className="py-3 px-4 text-start font-bold text-muted-foreground">{copy.table.ruleName}</th>
              <th className="py-3 px-4 text-start font-bold text-muted-foreground">{copy.table.category}</th>
              <th className="py-3 px-4 text-start font-bold text-muted-foreground">{copy.table.condition}</th>
              <th className="py-3 px-4 text-start font-bold text-muted-foreground">{copy.table.action}</th>
              <th className="py-3 px-4 text-start font-bold text-muted-foreground">{copy.table.severity}</th>
              <th className="py-3 px-4 text-start font-bold text-muted-foreground">{copy.table.priority}</th>
              <th className="py-3 px-4 text-center font-bold text-muted-foreground">{copy.table.status}</th>
              <th className="py-3 px-4 text-end font-bold text-muted-foreground">{copy.table.actions}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filteredRules.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-muted-foreground">
                  <Sparkles className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="font-semibold text-xs">{copy.emptyState}</p>
                </td>
              </tr>
            ) : (
              filteredRules.map((r) => (
                <tr key={r.id} className="hover:bg-muted/20 transition-colors">
                  <td className="py-3 px-4">
                    <div className="font-bold text-foreground">{r.ruleName}</div>
                    <div className="text-[11px] text-muted-foreground font-mono mt-0.5">
                      {isAr ? r.actionTitleAr : r.actionTitleEn}
                    </div>
                  </td>

                  <td className="py-3 px-4">
                    <Badge variant="outline" className="text-[10px] font-medium">
                      {copy.categories[r.category]}
                    </Badge>
                  </td>

                  <td className="py-3 px-4">
                    <div className="font-mono text-[11px] text-foreground bg-muted/60 px-2 py-0.5 rounded inline-block">
                      {r.conditionLogic.map((c) => `${c.field} ${c.operator} ${c.value ?? ''}`).join(' & ')}
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      Code: <span className="font-mono font-bold text-foreground">{r.targetConditionCode}</span>
                    </div>
                  </td>

                  <td className="py-3 px-4">
                    <div className="font-medium text-foreground">{copy.actionTypes[r.actionType]}</div>
                    {r.dietaryTags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {r.dietaryTags.slice(0, 2).map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-0.5 text-[9px] px-1 py-0.2 rounded bg-muted text-muted-foreground"
                          >
                            <Tag className="w-2 h-2" />
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>

                  <td className="py-3 px-4">
                    {getSeverityBadge(r.severity)}
                  </td>

                  <td className="py-3 px-4 font-mono font-medium text-foreground">
                    {r.priority}
                  </td>

                  <td className="py-3 px-4 text-center">
                    <Switch
                      checked={r.isActive}
                      onCheckedChange={() => handleToggleActive(r.id, r.isActive)}
                      aria-label="Toggle rule active state"
                    />
                  </td>

                  <td className="py-3 px-4 text-end space-x-1 rtl:space-x-reverse">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSelectedRule(r);
                        setDialogOpen(true);
                      }}
                      className="h-8 w-8 p-0"
                      title={copy.table.edit}
                    >
                      <Edit2 className="w-3.5 h-3.5 text-muted-foreground hover:text-foreground" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteRule(r.id)}
                      className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                      title={copy.table.delete}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ClinicalActionRuleDialog
        isOpen={dialogOpen}
        onClose={() => {
          setDialogOpen(false);
          setSelectedRule(null);
        }}
        rule={selectedRule}
        onSave={handleSaveRule}
        locale={locale}
      />
    </div>
  );
}
