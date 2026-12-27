'use client';

import React, { useMemo, useState } from 'react';
import { Briefcase, Check, Edit2, Loader2, Plus, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { OCCUPATION_CONFIG } from '@/config/occupations';
import { getFormFieldsCopy } from '@/copy/forms';
import {
  createOccupationAction,
  updateOccupationPrefixesAction,
} from '@/modules/occupations/application/occupation.actions';
import type { OccupationItem } from '@/modules/occupations/domain/occupation.types';

interface Props {
  readonly initialItems: readonly OccupationItem[];
}

interface PrefixDraft {
  prefixMaleAr: string;
  prefixFemaleAr: string;
  prefixMaleEn: string;
  prefixFemaleEn: string;
}

const EMPTY_DRAFT: PrefixDraft = {
  prefixMaleAr: '',
  prefixFemaleAr: '',
  prefixMaleEn: '',
  prefixFemaleEn: '',
};

export function OccupationsManagementView({ initialItems }: Props) {
  const copy = getFormFieldsCopy('ar').occupation;
  const [items, setItems] = useState<OccupationItem[]>([...initialItems]);
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<PrefixDraft>(EMPTY_DRAFT);
  const [savingId, setSavingId] = useState<string | null>(null);

  const [newLabel, setNewLabel] = useState('');
  const [newDraft, setNewDraft] = useState<PrefixDraft>(EMPTY_DRAFT);
  const [isCreating, setIsCreating] = useState(false);

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.labelAr.toLowerCase().includes(q) ||
        (item.labelEn?.toLowerCase().includes(q) ?? false) ||
        (item.prefixMaleAr?.toLowerCase().includes(q) ?? false) ||
        (item.prefixMaleEn?.toLowerCase().includes(q) ?? false)
    );
  }, [items, search]);

  const startEdit = (item: OccupationItem) => {
    setEditingId(item.id);
    setEditDraft({
      prefixMaleAr: item.prefixMaleAr ?? '',
      prefixFemaleAr: item.prefixFemaleAr ?? '',
      prefixMaleEn: item.prefixMaleEn ?? '',
      prefixFemaleEn: item.prefixFemaleEn ?? '',
    });
    setFeedback(null);
  };

  const handleSavePrefixes = async (id: string) => {
    setSavingId(id);
    setFeedback(null);
    try {
      const res = await updateOccupationPrefixesAction({ id, ...editDraft }, 'ar');
      if (!res.success) {
        setFeedback({ type: 'err', text: res.error });
        return;
      }
      setItems((prev) => prev.map((it) => (it.id === id ? res.item : it)));
      setEditingId(null);
      setFeedback({ type: 'ok', text: copy.prefixes.updatedToast });
    } finally {
      setSavingId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    setIsCreating(true);
    setFeedback(null);
    try {
      const res = await createOccupationAction({ label: newLabel.trim(), ...newDraft }, 'ar');
      if (!res.success) {
        setFeedback({ type: 'err', text: res.error });
        return;
      }
      setItems((prev) =>
        prev.some((it) => it.id === res.item.id) ? prev : [...prev, res.item]
      );
      setNewLabel('');
      setNewDraft(EMPTY_DRAFT);
      setFeedback({ type: 'ok', text: copy.prefixes.updatedToast });
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="space-y-5" dir="rtl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#1C3B2B] flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-[#C59B48]" />
            <span>المهن وألقاب المخاطبة الرسمية</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {copy.prefixes.optionalHint}
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={copy.searchPlaceholder}
            className="pr-8 h-9 text-xs"
          />
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Add new occupation with canonical prefixes */}
      <Card className="border-slate-200 bg-[#F9F8F6]/70">
        <CardContent className="p-4">
          <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-6 gap-2.5 items-end">
            <div className="md:col-span-1 space-y-1">
              <label className="text-[11px] font-semibold text-[#1C3B2B]">{copy.label}</label>
              <Input
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="مثال: دكتور صيدلي"
                className="h-8 text-xs bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#1C3B2B]">{copy.prefixes.maleArLabel}</label>
              <Input
                value={newDraft.prefixMaleAr}
                onChange={(e) => setNewDraft((d) => ({ ...d, prefixMaleAr: e.target.value }))}
                placeholder={copy.prefixes.maleArPlaceholder}
                maxLength={OCCUPATION_CONFIG.validation.maxPrefixLength}
                className="h-8 text-xs bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#1C3B2B]">{copy.prefixes.femaleArLabel}</label>
              <Input
                value={newDraft.prefixFemaleAr}
                onChange={(e) => setNewDraft((d) => ({ ...d, prefixFemaleAr: e.target.value }))}
                placeholder={copy.prefixes.femaleArPlaceholder}
                maxLength={OCCUPATION_CONFIG.validation.maxPrefixLength}
                className="h-8 text-xs bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#1C3B2B]">{copy.prefixes.maleEnLabel}</label>
              <Input
                value={newDraft.prefixMaleEn}
                onChange={(e) => setNewDraft((d) => ({ ...d, prefixMaleEn: e.target.value }))}
                placeholder={copy.prefixes.maleEnPlaceholder}
                maxLength={OCCUPATION_CONFIG.validation.maxPrefixLength}
                dir="ltr"
                className="h-8 text-xs bg-white text-left"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#1C3B2B]">{copy.prefixes.femaleEnLabel}</label>
              <Input
                value={newDraft.prefixFemaleEn}
                onChange={(e) => setNewDraft((d) => ({ ...d, prefixFemaleEn: e.target.value }))}
                placeholder={copy.prefixes.femaleEnPlaceholder}
                maxLength={OCCUPATION_CONFIG.validation.maxPrefixLength}
                dir="ltr"
                className="h-8 text-xs bg-white text-left"
              />
            </div>
            <Button
              type="submit"
              size="sm"
              disabled={isCreating || !newLabel.trim()}
              className="h-8 text-xs bg-[#1C3B2B] hover:bg-[#12251B] text-white gap-1"
            >
              {isCreating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              <span>إضافة مهنة</span>
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-slate-200 overflow-hidden">
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-3 px-4">{copy.label}</th>
                <th className="py-3 px-3">{copy.prefixes.maleArLabel}</th>
                <th className="py-3 px-3">{copy.prefixes.femaleArLabel}</th>
                <th className="py-3 px-3">{copy.prefixes.maleEnLabel}</th>
                <th className="py-3 px-3">{copy.prefixes.femaleEnLabel}</th>
                <th className="py-3 px-3 text-center">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredItems.map((item) => {
                const isEditing = editingId === item.id;
                const isSaving = savingId === item.id;
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-slate-900">{item.labelAr}</div>
                      {item.labelEn && (
                        <div className="text-[11px] text-slate-400">{item.labelEn}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      {isEditing ? (
                        <Input
                          value={editDraft.prefixMaleAr}
                          onChange={(e) => setEditDraft((d) => ({ ...d, prefixMaleAr: e.target.value }))}
                          className="h-7 text-xs w-28"
                        />
                      ) : item.prefixMaleAr ? (
                        <Badge variant="outline" className="text-[11px] bg-emerald-50 text-emerald-800 border-emerald-200">
                          {item.prefixMaleAr}
                        </Badge>
                      ) : (
                        <span className="text-[11px] text-slate-400">{copy.prefixes.defaultFallbackNote}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      {isEditing ? (
                        <Input
                          value={editDraft.prefixFemaleAr}
                          onChange={(e) => setEditDraft((d) => ({ ...d, prefixFemaleAr: e.target.value }))}
                          className="h-7 text-xs w-28"
                        />
                      ) : item.prefixFemaleAr ? (
                        <Badge variant="outline" className="text-[11px] bg-emerald-50 text-emerald-800 border-emerald-200">
                          {item.prefixFemaleAr}
                        </Badge>
                      ) : (
                        <span className="text-[11px] text-slate-400">{copy.prefixes.defaultFallbackNote}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      {isEditing ? (
                        <Input
                          value={editDraft.prefixMaleEn}
                          onChange={(e) => setEditDraft((d) => ({ ...d, prefixMaleEn: e.target.value }))}
                          dir="ltr"
                          className="h-7 text-xs w-24 text-left"
                        />
                      ) : (
                        <span className="font-mono text-[11px] text-slate-700">{item.prefixMaleEn || 'Mr.'}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      {isEditing ? (
                        <Input
                          value={editDraft.prefixFemaleEn}
                          onChange={(e) => setEditDraft((d) => ({ ...d, prefixFemaleEn: e.target.value }))}
                          dir="ltr"
                          className="h-7 text-xs w-24 text-left"
                        />
                      ) : (
                        <span className="font-mono text-[11px] text-slate-700">{item.prefixFemaleEn || 'Ms.'}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            size="sm"
                            disabled={isSaving}
                            onClick={() => void handleSavePrefixes(item.id)}
                            className="h-7 px-2 bg-[#1C3B2B] hover:bg-[#12251B] text-white"
                          >
                            {isSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isSaving}
                            onClick={() => setEditingId(null)}
                            className="h-7 px-2"
                          >
                            <X className="w-3 h-3" />
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => startEdit(item)}
                          className="h-7 text-xs gap-1 text-[#1C3B2B] hover:bg-[#1C3B2B]/10"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>{copy.prefixes.editAction}</span>
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
