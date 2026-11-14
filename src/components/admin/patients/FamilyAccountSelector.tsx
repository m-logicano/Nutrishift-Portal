'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Users, Search, X, Loader2, Check, UserCheck } from 'lucide-react';
import { searchFamilyAccountsAction } from '@/actions/admin';
import type { FamilyAccountLookupResult } from '@/lib/erpnext/types';
import { cn } from '@/lib/utils';

export type FamilyRole = 'Primary Account Holder' | 'Spouse' | 'Child' | 'Parent' | 'Other';

interface FamilyAccountSelectorProps {
  isFamilyMember: boolean;
  onIsFamilyMemberChange: (checked: boolean) => void;
  selectedAccount: FamilyAccountLookupResult | null;
  onSelectAccount: (account: FamilyAccountLookupResult | null) => void;
  familyRole: FamilyRole;
  onFamilyRoleChange: (role: FamilyRole) => void;
  age?: number | '';
  disabled?: boolean;
}

const FAMILY_ROLE_OPTIONS: { label: string; value: FamilyRole; description: string }[] = [
  { label: 'ابن / ابنة (Child)', value: 'Child', description: 'طفل أو قاصر تابع' },
  { label: 'زوج / زوجة (Spouse)', value: 'Spouse', description: 'شريك الحياة' },
  { label: 'والد / والدة (Parent)', value: 'Parent', description: 'أب أو أم' },
  { label: 'تابع آخر (Other)', value: 'Other', description: 'فرد عائلة آخر' },
];

export function FamilyAccountSelector({
  isFamilyMember,
  onIsFamilyMemberChange,
  selectedAccount,
  onSelectAccount,
  familyRole,
  onFamilyRoleChange,
  age,
  disabled = false,
}: FamilyAccountSelectorProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<FamilyAccountLookupResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Auto-default role to Child if age is under 18
  useEffect(() => {
    if (typeof age === 'number' && age > 0 && age < 18 && familyRole !== 'Child') {
      onFamilyRoleChange('Child');
    }
  }, [age, familyRole, onFamilyRoleChange]);

  // Debounced search for primary family accounts
  useEffect(() => {
    if (!isFamilyMember || selectedAccount) {
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await searchFamilyAccountsAction(searchQuery, 8);
        if (res.success) {
          setResults(res.accounts);
          setIsOpen(true);
        } else {
          setResults([]);
        }
      } catch {
        setResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, isFamilyMember, selectedAccount]);

  const displayedResults = !isFamilyMember || selectedAccount ? [] : results;

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="rounded-2xl border-2 border-blue-500/20 bg-gradient-to-b from-blue-50/40 via-white to-white p-5 shadow-xs space-y-4">
      {/* Toggle Header */}
      <div className="flex items-center justify-between pb-2 border-b border-blue-100/70">
        <label className="flex items-center gap-3 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isFamilyMember}
            disabled={disabled}
            onChange={(e) => {
              const checked = e.target.checked;
              onIsFamilyMemberChange(checked);
              if (!checked) {
                onSelectAccount(null);
                setSearchQuery('');
              }
            }}
            className="w-4.5 h-4.5 rounded text-blue-600 border-slate-300 focus:ring-blue-500/30 cursor-pointer"
          />
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-black text-slate-900 block">تابع لحساب عائلي موجود؟</span>
              <span className="text-[11px] text-slate-500 font-medium">
                ربط المريض بنفس حساب الفوترة (Customer) لمنع تكرار الحسابات المالية
              </span>
            </div>
          </div>
        </label>
        <span
          className={cn(
            'text-[10px] font-black px-2 py-0.5 rounded-full border transition-colors',
            isFamilyMember
              ? 'bg-blue-100 text-blue-800 border-blue-300'
              : 'bg-slate-100 text-slate-500 border-slate-200'
          )}
        >
          {isFamilyMember ? 'مفعّل' : 'حساب مستقل'}
        </span>
      </div>

      {/* Expanded Family Account Linking Form */}
      {isFamilyMember && (
        <div className="space-y-4 pt-1 animate-in fade-in duration-200">
          {!selectedAccount ? (
            /* Search for Primary Account */
            <div className="space-y-2 relative" ref={dropdownRef}>
              <label className="block text-xs font-black text-slate-800">
                ابحث عن حساب ولي الأمر / الحساب الرئيسي <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="ابحث برقم الهاتف أو اسم العائل أو كود المريض (PAT-)..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setIsOpen(true);
                  }}
                  onFocus={() => setIsOpen(true)}
                  className="w-full h-11 pr-10 pl-10 text-sm font-semibold bg-white border border-blue-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 rounded-xl shadow-2xs outline-none"
                />
                <Search className="w-4 h-4 text-blue-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                {isSearching && (
                  <Loader2 className="w-4 h-4 text-blue-500 animate-spin absolute left-3.5 top-1/2 -translate-y-1/2" />
                )}
              </div>

              {/* Autocomplete Dropdown */}
              {isOpen && (
                <div className="absolute z-30 w-full mt-1 bg-white border border-slate-200 rounded-2xl shadow-xl max-h-60 overflow-y-auto p-1.5 space-y-1">
                  {displayedResults.length === 0 ? (
                    <div className="p-3 text-center text-xs text-slate-500 font-medium">
                      {isSearching
                        ? 'جارِ البحث في حسابات المرضى...'
                        : searchQuery.length > 0
                        ? 'لم يتم العثور على حساب مطابق.'
                        : 'ابدأ بكتابة رقم الهاتف أو الاسم للبحث.'}
                    </div>
                  ) : (
                    displayedResults.map((acc) => (
                      <button
                        type="button"
                        key={acc.patientId}
                        onClick={() => {
                          onSelectAccount(acc);
                          setIsOpen(false);
                          setSearchQuery('');
                        }}
                        className="w-full text-right p-3 rounded-xl hover:bg-blue-50/80 transition-colors flex items-center justify-between group cursor-pointer border border-transparent hover:border-blue-200"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-black text-xs flex items-center justify-center shrink-0">
                            {acc.patientName.charAt(0)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-slate-900 group-hover:text-blue-700">
                                {acc.patientName}
                              </span>
                              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                {acc.patientId}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                              <span>هاتف: {acc.mobile || 'غير محدد'}</span>
                              <span>•</span>
                              <span>الفوترة: {acc.customerId}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {acc.familyMembersCount > 0 && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                              {acc.familyMembersCount} أفراد
                            </span>
                          )}
                          <span className="text-xs font-bold text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity">
                            اختيار
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          ) : (
            /* Selected Primary Account Card */
            <div className="p-3.5 rounded-xl bg-blue-50/80 border border-blue-200/90 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-blue-600 font-bold">الحساب العائلي المختار:</span>
                    <span className="text-sm font-black text-slate-900">{selectedAccount.patientName}</span>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                      {selectedAccount.patientId}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                    <span>الهاتف: {selectedAccount.mobile || 'بدون'}</span>
                    <span>•</span>
                    <span>حساب الفوترة المشترك: <strong className="font-mono text-slate-800">{selectedAccount.customerId}</strong></span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectAccount(null)}
                className="text-xs font-bold text-slate-500 hover:text-rose-600 px-2.5 py-1.5 rounded-lg hover:bg-white transition-colors flex items-center gap-1 cursor-pointer border border-transparent hover:border-slate-200"
              >
                <X className="w-3.5 h-3.5" />
                <span>تغيير</span>
              </button>
            </div>
          )}

          {/* Relationship Selection */}
          <div className="space-y-2">
            <label className="block text-xs font-black text-slate-800">
              صلة القرابة بالحساب الرئيسي <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {FAMILY_ROLE_OPTIONS.map((opt) => (
                <button
                  type="button"
                  key={opt.value}
                  onClick={() => onFamilyRoleChange(opt.value)}
                  className={cn(
                    'p-2.5 rounded-xl border text-right transition-all cursor-pointer flex flex-col justify-between h-14',
                    familyRole === opt.value
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  )}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-xs font-bold">{opt.label}</span>
                    {familyRole === opt.value && <Check className="w-3.5 h-3.5 text-white" />}
                  </div>
                  <span
                    className={cn(
                      'text-[10px] block',
                      familyRole === opt.value ? 'text-blue-100' : 'text-slate-400'
                    )}
                  >
                    {opt.description}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
