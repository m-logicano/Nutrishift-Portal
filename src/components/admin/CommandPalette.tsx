'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import * as Dialog from '@radix-ui/react-dialog';
import { Search, User, ArrowRight, ArrowLeft, Loader2, Sparkles, AlertCircle, RotateCcw } from 'lucide-react';
import { PATIENT_SEARCH_CONFIG } from '@/config/patient-search';
import { PatientSearchResponseSchema } from '@/lib/patients/patient-search.contracts';
import type { PatientDoc } from '@/lib/erpnext/types';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';

const TIER_BADGES: Record<string, { labelAr: string; labelEn: string; bg: string; text: string; border: string }> = {
  free: { labelAr: 'مجاني', labelEn: 'Free', bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200' },
  starter: { labelAr: 'ستارتر', labelEn: 'Starter', bg: 'bg-teal-50', text: 'text-teal-800', border: 'border-teal-200' },
  vip: { labelAr: 'VIP', labelEn: 'VIP', bg: 'bg-amber-50', text: 'text-amber-900', border: 'border-amber-300' },
  intensive: { labelAr: 'مكثف', labelEn: 'Intensive', bg: 'bg-purple-50', text: 'text-purple-800', border: 'border-purple-200' },
  elite: { labelAr: 'إيليت', labelEn: 'Elite', bg: 'bg-emerald-50', text: 'text-emerald-800', border: 'border-emerald-300' },
};

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PatientDoc[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const { locale, t } = useSafeLocale();
  const isEn = locale === 'en';
  const errorFallback = t.adminShell.topBar.commandPaletteError;

  // 1. Keyboard shortcut listener (Cmd+K / Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // 2. Single unified fetch effect (GET Route Handler with AbortController — Rule 15)
  useEffect(() => {
    if (!open) return;

    const controller = new AbortController();
    const trimmed = query.trim();

    async function loadPatients(): Promise<void> {
      setIsLoading(true);
      setError(null);
      try {
        const url = PATIENT_SEARCH_CONFIG.api.searchPatients(
          trimmed,
          PATIENT_SEARCH_CONFIG.defaultSearchLimit
        );
        const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const parsed = PatientSearchResponseSchema.parse(await res.json());
        if (!controller.signal.aborted) {
          setResults(parsed.patients);
          setSelectedIndex(0);
        }
      } catch (err: unknown) {
        if (controller.signal.aborted) return;
        console.error('[CommandPalette] Failed to search patients:', err);
        setResults([]);
        setError(errorFallback);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    if (!trimmed) {
      void loadPatients();
      return () => {
        controller.abort();
      };
    }

    const timer = setTimeout(() => {
      void loadPatients();
    }, PATIENT_SEARCH_CONFIG.debounceMs);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, retryNonce, errorFallback]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setQuery('');
      setSelectedIndex(0);
      setError(null);
    }
  };

  const handleSelectPatient = (patientId: string) => {
    handleOpenChange(false);
    router.push(`/admin/patients/${encodeURIComponent(patientId)}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (results.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const selected = results[selectedIndex];
      if (selected) {
        handleSelectPatient(selected.name);
      }
    }
  };

  return (
    <>
      {/* Clickable shortcut trigger for desktop navbar */}
      <button
        onClick={() => setOpen(true)}
        className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs border border-slate-200 hover:border-emerald-500 hover:text-slate-900 transition shadow-sm"
        title={t.adminShell.topBar.commandPaletteTitle}
      >
        <Search className="w-3.5 h-3.5 text-emerald-600" />
        <span>{t.adminShell.topBar.commandPaletteTrigger}</span>
        <kbd className="ml-1 px-1.5 py-0.5 rounded bg-white text-slate-600 text-[10px] font-mono border border-slate-300 shadow-xs">
          ⌘K
        </kbd>
      </button>

      {/* Modal Dialog */}
      <Dialog.Root open={open} onOpenChange={handleOpenChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
          <Dialog.Content
            dir={isEn ? 'ltr' : 'rtl'}
            className="fixed left-1/2 top-[20%] z-50 w-full max-w-xl -translate-x-1/2 bg-white border border-slate-200 rounded-2xl shadow-2xl p-0 overflow-hidden font-sans text-slate-900 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
          >
            {/* Search Input Bar */}
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 bg-slate-50/80">
              <Search className="w-5 h-5 text-emerald-600 shrink-0" />
              <input
                ref={inputRef}
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={t.adminShell.topBar.commandPalettePlaceholder}
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              {isLoading ? (
                <Loader2 className="w-4 h-4 text-emerald-600 animate-spin shrink-0" />
              ) : (
                <kbd className="px-1.5 py-0.5 rounded bg-white text-[11px] text-slate-500 border border-slate-300 font-mono shadow-xs">
                  ESC
                </kbd>
              )}
            </div>

            {/* Results List */}
            <div className="max-h-80 overflow-y-auto p-2 divide-y divide-slate-100">
              {error ? (
                <div className="text-center py-8 px-4 space-y-3" role="alert">
                  <AlertCircle className="w-7 h-7 text-rose-500 mx-auto" />
                  <p className="text-xs font-medium text-rose-700">{error}</p>
                  <button
                    type="button"
                    onClick={() => setRetryNonce((n) => n + 1)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t.adminShell.topBar.commandPaletteRetry}</span>
                  </button>
                </div>
              ) : results.length === 0 ? (
                <div className="text-center py-10 px-4 space-y-2">
                  <User className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-xs text-slate-500">
                    {isLoading
                      ? t.adminShell.topBar.commandPaletteLoading
                      : t.adminShell.topBar.commandPaletteEmpty}
                  </p>
                </div>
              ) : (
                results.map((patient, index) => {
                  const isSelected = index === selectedIndex;
                  const tier = patient.custom_subscription_tier || 'free';
                  const tierStyle = TIER_BADGES[tier] || TIER_BADGES.free;

                  return (
                    <div
                      key={patient.name}
                      onClick={() => handleSelectPatient(patient.name)}
                      onMouseEnter={() => setSelectedIndex(index)}
                      className={`p-3 rounded-xl cursor-pointer flex items-center justify-between gap-3 transition ${
                        isSelected
                          ? 'bg-emerald-50 border border-emerald-300 text-slate-900'
                          : 'hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          <User className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate text-slate-900">
                            {patient.patient_name || patient.name}
                          </div>
                          <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5 font-mono">
                            <span>{patient.name}</span>
                            {patient.mobile && <span>• {patient.mobile}</span>}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${tierStyle.bg} ${tierStyle.text} ${tierStyle.border}`}
                        >
                          {isEn ? tierStyle.labelEn : tierStyle.labelAr}
                        </span>
                        {isEn ? (
                          <ArrowRight className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ArrowLeft className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Modal Footer Help */}
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-xs text-slate-500 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                {isEn ? 'Unified search across ERPNext & Redis' : 'بحث موحد في ERPNext وRedis'}
              </span>
              <div className="flex items-center gap-3">
                <span>{isEn ? 'Use arrows to navigate' : 'استخدم الأسهم للتنقل'}</span>
                <span>{isEn ? 'Enter to open' : 'Enter للفتح'}</span>
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
