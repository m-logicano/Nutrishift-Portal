'use client';

import React from 'react';
import { Users, ShieldCheck, UserCheck, Stethoscope, Filter, Search, Sparkles } from 'lucide-react';
import type { CohortFilterCriteria } from '@/modules/notifications/domain/broadcast.types';
import { NOTIFICATIONS_COPY_AR } from '@/copy/notifications.ar';

interface CohortFilterSelectorProps {
  criteria: CohortFilterCriteria;
  onChange: (criteria: CohortFilterCriteria) => void;
  estimatedCount: number | null;
  isEstimating: boolean;
}

export const CohortFilterSelector: React.FC<CohortFilterSelectorProps> = ({
  criteria,
  onChange,
  estimatedCount,
  isEstimating,
}) => {
  const copy = NOTIFICATIONS_COPY_AR.broadcast;

  const handleAudienceTypeChange = (type: CohortFilterCriteria['audienceType']) => {
    onChange({
      ...criteria,
      audienceType: type,
    });
  };

  const handleTierChange = (tier?: 'free' | 'paid' | 'vip') => {
    onChange({
      ...criteria,
      subscriptionTier: tier,
    });
  };

  const handleGenderChange = (gender?: 'Male' | 'Female') => {
    onChange({
      ...criteria,
      gender,
    });
  };

  const handleSearchChange = (query: string) => {
    onChange({
      ...criteria,
      searchQuery: query,
    });
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-5" dir="rtl">
      {/* 1. Section Header & Dynamic Count */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-900">{copy.audienceSection}</h3>
            <p className="text-xs text-slate-500">حدد الفئات والخصائص الإكلينيكية للمرضى المستهدفين بالإشعار</p>
          </div>
        </div>

        {/* Live Audience Count Badge */}
        <div className="flex items-center gap-2 bg-slate-50 border border-slate-200/90 rounded-xl px-3.5 py-1.5 shrink-0">
          <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
          <span className="text-xs text-slate-500 font-medium">{copy.estimatedAudience}:</span>
          <span className="text-xs font-bold text-slate-900">
            {isEstimating ? (
              <span className="text-emerald-600 animate-pulse">{copy.calculating}</span>
            ) : (
              copy.recipientsCount.replace('{count}', String(estimatedCount ?? 0))
            )}
          </span>
        </div>
      </div>

      {/* 2. Main Audience Segment Selector */}
      <div className="space-y-2">
        <label className="text-xs font-bold text-slate-700 block">{copy.audienceTypeLabel}</label>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => handleAudienceTypeChange('all_patients')}
            className={`flex items-center gap-2.5 p-3 rounded-xl border text-right transition ${
              criteria.audienceType === 'all_patients'
                ? 'border-emerald-600 bg-emerald-50/50 text-emerald-950 font-bold shadow-2xs'
                : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
            }`}
          >
            <Users className="w-4 h-4 text-emerald-600 shrink-0" />
            <div className="truncate text-xs">{copy.allPatients}</div>
          </button>

          <button
            type="button"
            onClick={() => handleAudienceTypeChange('active_subscribers')}
            className={`flex items-center gap-2.5 p-3 rounded-xl border text-right transition ${
              criteria.audienceType === 'active_subscribers'
                ? 'border-emerald-600 bg-emerald-50/50 text-emerald-950 font-bold shadow-2xs'
                : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0" />
            <div className="truncate text-xs">{copy.activeSubscribers}</div>
          </button>

          <button
            type="button"
            onClick={() => handleAudienceTypeChange('free_tier')}
            className={`flex items-center gap-2.5 p-3 rounded-xl border text-right transition ${
              criteria.audienceType === 'free_tier'
                ? 'border-emerald-600 bg-emerald-50/50 text-emerald-950 font-bold shadow-2xs'
                : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
            }`}
          >
            <UserCheck className="w-4 h-4 text-slate-500 shrink-0" />
            <div className="truncate text-xs">{copy.freeTier}</div>
          </button>

          <button
            type="button"
            onClick={() => handleAudienceTypeChange('staff')}
            className={`flex items-center gap-2.5 p-3 rounded-xl border text-right transition ${
              criteria.audienceType === 'staff'
                ? 'border-emerald-600 bg-emerald-50/50 text-emerald-950 font-bold shadow-2xs'
                : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
            }`}
          >
            <Stethoscope className="w-4 h-4 text-purple-600 shrink-0" />
            <div className="truncate text-xs">{copy.staffOnly}</div>
          </button>

          <button
            type="button"
            onClick={() => handleAudienceTypeChange('custom_selection')}
            className={`flex items-center gap-2.5 p-3 rounded-xl border text-right transition ${
              criteria.audienceType === 'custom_selection'
                ? 'border-emerald-600 bg-emerald-50/50 text-emerald-950 font-bold shadow-2xs'
                : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
            }`}
          >
            <Filter className="w-4 h-4 text-amber-500 shrink-0" />
            <div className="truncate text-xs">{copy.customSelection}</div>
          </button>
        </div>
      </div>

      {/* 3. Detailed Filters (when custom_selection or further refining) */}
      {criteria.audienceType === 'custom_selection' && (
        <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200 space-y-4 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Subscription Tier */}
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                {copy.tierFilterLabel}
              </label>
              <div className="flex gap-1.5 flex-wrap">
                {(['all', 'paid', 'free', 'vip'] as const).map((tierKey) => {
                  const isSelected =
                    tierKey === 'all'
                      ? !criteria.subscriptionTier
                      : criteria.subscriptionTier === tierKey;
                  return (
                    <button
                      key={tierKey}
                      type="button"
                      onClick={() => handleTierChange(tierKey === 'all' ? undefined : tierKey)}
                      className={`px-3 py-1 rounded-lg text-xs font-medium border transition ${
                        isSelected
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {tierKey === 'all'
                        ? copy.allTiers
                        : tierKey === 'paid'
                        ? 'مدفوع (Paid)'
                        : tierKey === 'vip'
                        ? 'باقة خاصة (VIP)'
                        : 'مجاني (Free)'}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Gender Filter */}
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                {copy.genderFilterLabel}
              </label>
              <div className="flex gap-1.5 flex-wrap">
                {(['all', 'Male', 'Female'] as const).map((genderKey) => {
                  const isSelected =
                    genderKey === 'all' ? !criteria.gender : criteria.gender === genderKey;
                  return (
                    <button
                      key={genderKey}
                      type="button"
                      onClick={() => handleGenderChange(genderKey === 'all' ? undefined : genderKey)}
                      className={`px-3 py-1 rounded-lg text-xs font-medium border transition ${
                        isSelected
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {genderKey === 'all'
                        ? copy.allGenders
                        : genderKey === 'Male'
                        ? copy.maleOnly
                        : copy.femaleOnly}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Quick Search Input */}
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1.5">
              {copy.searchLabel}
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
              <input
                type="text"
                value={criteria.searchQuery || ''}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder={copy.searchPlaceholder}
                className="w-full pr-9 pl-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
