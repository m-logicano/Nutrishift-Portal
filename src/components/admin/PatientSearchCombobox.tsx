'use client';

import React, { useState, useCallback, useRef, useEffect, useTransition } from 'react';
import { Search, User, Phone, Plus, Loader2, X } from 'lucide-react';
import { searchPatientsAction } from '@/actions/admin';
import type { PatientDoc } from '@/lib/erpnext/types';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { cn } from '@/lib/utils';

export interface SelectedPatient {
  patientId: string;
  patientName: string;
  email: string;
  phone: string;
}

interface Props {
  onSelect: (patient: SelectedPatient | null) => void;
  onCreateNew: () => void;
  selectedPatient: SelectedPatient | null;
}

export function PatientSearchCombobox({ onSelect, onCreateNew, selectedPatient }: Props) {
  const { t, locale } = useSafeLocale();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PatientDoc[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(-1);

  // Debounced search
  const doSearch = useCallback((q: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      startTransition(async () => {
        const res = await searchPatientsAction(q);
        setResults(res.patients ?? []);
        setIsOpen(true);
        setActiveIndex(-1);
      });
    }, 250);
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value;
    setQuery(v);
    if (v.length >= 2) {
      doSearch(v);
    } else {
      setResults([]);
      setIsOpen(false);
    }
  };

  const handleSelect = (patient: PatientDoc) => {
    onSelect({
      patientId: patient.name,
      patientName: patient.patient_name || patient.name,
      email: patient.email || `${(patient.mobile || '').replace(/[^0-9]/g, '')}@portal.nutri-shift.com`,
      phone: patient.mobile || '',
    });
    setQuery(patient.patient_name || patient.name);
    setIsOpen(false);
  };

  const handleClear = () => {
    onSelect(null);
    setQuery('');
    setResults([]);
    setIsOpen(false);
    inputRef.current?.focus();
  };

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && results[activeIndex]) {
        handleSelect(results[activeIndex]);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className="space-y-2.5 pt-1">
      <label className="text-xs font-bold text-slate-800 flex items-center gap-2 mb-2 leading-normal">
        <User className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>{t.reception?.patientSearchLabel ?? 'اسم المريض أو رقم الهاتف *'}</span>
      </label>

      <div className="relative">
        {/* Input */}
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onFocus={() => query.length >= 2 && results.length > 0 && setIsOpen(true)}
            placeholder={t.reception?.patientSearchPlaceholder ?? 'ابحث بالاسم أو رقم الهاتف أو PAT-XXXXX...'}
            dir={locale === 'en' ? 'ltr' : 'rtl'}
            className={cn(
              'w-full h-11 pr-10 pl-9 rounded-xl border text-sm transition-all font-sans',
              'bg-white border-slate-300 text-slate-900',
              'focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20',
              selectedPatient && 'border-emerald-400 bg-emerald-50/40'
            )}
            aria-autocomplete="list"
            aria-expanded={isOpen}
          />
          {isPending && (
            <Loader2 className="w-3.5 h-3.5 text-emerald-500 absolute left-3 animate-spin" />
          )}
          {!isPending && (selectedPatient || query) && (
            <button
              type="button"
              onClick={handleClear}
              className="absolute left-3 text-slate-400 hover:text-slate-600 transition-colors"
              aria-label={t.reception?.clearSelection ?? 'مسح الاختيار'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Dropdown */}
        {isOpen && (
          <div
            ref={dropdownRef}
            className="absolute z-50 mt-1.5 w-full bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden"
          >
            {results.length > 0 ? (
              <>
                <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                  {results.map((p, idx) => (
                    <button
                      key={p.name}
                      type="button"
                      onMouseDown={() => handleSelect(p)}
                      className={cn(
                        'w-full text-right px-3 py-2.5 flex items-center gap-3 transition-colors',
                        idx === activeIndex ? 'bg-emerald-50' : 'hover:bg-slate-50'
                      )}
                    >
                      <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 font-bold text-xs">
                        {(p.patient_name || p.name).charAt(0)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-sm text-slate-900 truncate">
                          {p.patient_name || p.name}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono">
                          <span>{p.name}</span>
                          {p.mobile && (
                            <>
                              <span className="text-slate-300">|</span>
                              <Phone className="w-3 h-3" />
                              <span>{p.mobile}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
                {/* "New Patient" footer */}
                <button
                  type="button"
                  onMouseDown={onCreateNew}
                  className="w-full flex items-center gap-2 px-3 py-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 border-t border-slate-100 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.reception?.registerNewPatientPrompt ?? 'تسجيل مريض جديد (غير موجود في قاعدة البيانات)'}</span>
                </button>
              </>
            ) : (
              <div className="px-4 py-3 space-y-2">
                <p className="text-xs text-slate-500">
                  {t.reception?.noResultsFor ?? 'لا توجد نتائج لـ'} &quot;{query}&quot;
                </p>
                <button
                  type="button"
                  onMouseDown={onCreateNew}
                  className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.reception?.registerNewPatient ?? 'تسجيل مريض جديد'}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Selected badge */}
      {selectedPatient && (
        <p className="text-[11px] text-emerald-700 font-mono font-medium pt-1">
          {t.reception?.patientSelectedPrefix ?? '✓ تم الاختيار:'} {selectedPatient.patientId}
        </p>
      )}
    </div>
  );
}
