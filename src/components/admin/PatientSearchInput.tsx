'use client';

import React, { useTransition } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { Search, Filter, X, Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export function PatientSearchInput() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const currentSearch = searchParams.get('search') || '';
  const currentTier = searchParams.get('tier') || 'all';
  const currentStatus = searchParams.get('status') || 'all';

  const updateParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value && value !== 'all') {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    // Always reset page to 0 on new search or filter
    if (key !== 'page') {
      params.delete('page');
    }

    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  };

  const clearAllFilters = () => {
    startTransition(() => {
      router.push(pathname);
    });
  };

  const hasActiveFilters = Boolean(currentSearch || currentTier !== 'all' || currentStatus !== 'all');

  return (
    <Card className="bg-white border-slate-200 shadow-sm">
      <CardContent className="p-4 lg:p-5">
        <div className="flex flex-col md:flex-row items-center gap-3">
          {/* Search Input Box */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-emerald-600 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="text"
              defaultValue={currentSearch}
              placeholder="ابحث بالاسم، رقم الهاتف، البريد، أو معرف المريض (PAT-...)"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  updateParam('search', e.currentTarget.value);
                }
              }}
              onBlur={(e) => {
                if (e.currentTarget.value !== currentSearch) {
                  updateParam('search', e.currentTarget.value);
                }
              }}
              className="pr-10 pl-10"
            />
            {currentSearch && (
              <button
                onClick={() => updateParam('search', '')}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
                title="مسح البحث"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Filters Group */}
          <div className="flex items-center gap-3 w-full md:w-auto">
            {/* Subscription Tier Filter */}
            <div className="relative flex-1 md:w-44">
              <select
                value={currentTier}
                onChange={(e) => updateParam('tier', e.target.value)}
                className="w-full appearance-none bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-600 transition cursor-pointer shadow-xs"
              >
                <option value="all">جميع الباقات</option>
                <option value="free">مجاني (Free)</option>
                <option value="starter">ستارتر (Starter)</option>
                <option value="vip">VIP (المميز)</option>
                <option value="intensive">مكثف (Intensive)</option>
                <option value="elite">إيليت (Elite)</option>
              </select>
              <Filter className="w-3.5 h-3.5 text-emerald-600/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Status Filter */}
            <div className="relative flex-1 md:w-36">
              <select
                value={currentStatus}
                onChange={(e) => updateParam('status', e.target.value)}
                className="w-full appearance-none bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-600 transition cursor-pointer shadow-xs"
              >
                <option value="all">جميع الحالات</option>
                <option value="Active">نشط</option>
                <option value="Disabled">معطل / غير نشط</option>
              </select>
              <Filter className="w-3.5 h-3.5 text-emerald-600/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Clear Filters Button */}
            {hasActiveFilters && (
              <Button
                variant="secondary"
                size="sm"
                onClick={clearAllFilters}
                className="gap-1.5 shrink-0 text-xs"
                title="إعادة تعيين الفلاتر"
              >
                <X className="w-3.5 h-3.5" />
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
