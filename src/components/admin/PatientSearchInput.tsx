'use client';

import React, { useTransition } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { Filter, X, Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PatientSearchCombobox } from '@/components/admin/PatientSearchCombobox';

export function PatientSearchInput() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const DEFAULT_STATUS = 'Active';

  const currentSearch = searchParams.get('search') || '';
  const currentTier = searchParams.get('tier') || 'all';
  const currentStatus = searchParams.get('status') || DEFAULT_STATUS;

  const updateParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (key === 'status') {
      if (value && value !== DEFAULT_STATUS) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    } else if (value && value !== 'all') {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    // Always reset page to 0 on new search or filter
    if (key !== 'page') {
      params.delete('page');
    }

    const query = params.toString();
    startTransition(() => {
      router.push(query ? `${pathname}?${query}` : pathname);
    });
  };

  const clearAllFilters = () => {
    startTransition(() => {
      router.push(pathname);
    });
  };

  const hasActiveFilters = Boolean(
    currentSearch || currentTier !== 'all' || currentStatus !== DEFAULT_STATUS
  );

  return (
    <Card className="bg-white border border-slate-200/90 shadow-xs rounded-2xl relative z-30 overflow-visible">
      <CardContent className="p-4 lg:p-5">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          {/* Search Input Box with Recent 5 Patients on Click */}
          <div className="relative z-30 min-w-0 md:flex-1">
            <PatientSearchCombobox
              onSelect={(p) => updateParam('search', p?.patientName || '')}
              onSubmitQuery={(q) => updateParam('search', q)}
              onClear={() => updateParam('search', '')}
              hideLabel
              size="md"
              placeholder="ابحث بالاسم، رقم الهاتف، البريد، أو معرف المريض (PAT-...)"
              showSelectedBadge={false}
              allowCreate={false}
              includeDisabled={currentStatus !== 'Active'}
            />
          </div>

          {/* Filters Group */}
          <div className="flex items-center gap-3 md:shrink-0">
            {/* Subscription Tier Filter */}
            <div className="relative flex-1 md:flex-none md:w-44">
              <select
                value={currentTier}
                onChange={(e) => updateParam('tier', e.target.value)}
                className="w-full h-11 appearance-none bg-white border border-slate-300 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 transition cursor-pointer shadow-2xs hover:border-slate-400"
              >
                <option value="all">جميع الباقات</option>
                <option value="free">مجاني (Free)</option>
                <option value="starter">ستارتر (Starter)</option>
                <option value="vip">VIP (المميز)</option>
                <option value="intensive">مكثف (Intensive)</option>
                <option value="elite">إيليت (Elite)</option>
              </select>
              <Filter className="w-3.5 h-3.5 text-emerald-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Status Filter */}
            <div className="relative flex-1 md:flex-none md:w-36">
              <select
                value={currentStatus}
                onChange={(e) => updateParam('status', e.target.value)}
                className="w-full h-11 appearance-none bg-white border border-slate-300 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 transition cursor-pointer shadow-2xs hover:border-slate-400"
              >
                <option value="all">جميع الحالات</option>
                <option value="Active">نشط</option>
                <option value="Disabled">معطل / غير نشط</option>
              </select>
              <Filter className="w-3.5 h-3.5 text-emerald-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Clear Filters Button */}
            {hasActiveFilters && (
              <Button
                variant="outline"
                size="sm"
                onClick={clearAllFilters}
                className="h-11 px-3.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300 font-bold rounded-xl gap-1.5 shrink-0 text-xs shadow-2xs cursor-pointer"
                title="إعادة تعيين الفلاتر"
              >
                <X className="w-3.5 h-3.5 text-slate-600" />
                <span className="hidden sm:inline">مسح الفلاتر</span>
              </Button>
            )}

            {isPending && (
              <Loader2 className="w-4 h-4 text-emerald-600 animate-spin shrink-0" />
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
