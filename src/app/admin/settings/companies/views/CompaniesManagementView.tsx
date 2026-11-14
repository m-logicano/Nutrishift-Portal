'use client';

import React, { useState, useMemo } from 'react';
import {
  Building2,
  Plus,
  Search,
  Globe,
  Edit2,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { COMPANIES_COPY } from '@/copy/companies';
import type { CompanyDefinition, CountryCode, CompanySector } from '@/config/companies/types';
import { ALL_SYSTEM_COMPANIES } from '@/config/companies';
import { filterCompanies } from '@/lib/companies/company-normalizer';
import { getCustomCompanies, removeCustomCompany } from '@/lib/companies/custom-companies-storage';
import { deleteCompanyAction } from '@/actions/companies';
import { CompanyFormDialog } from './CompanyFormDialog';

export function CompaniesManagementView() {
  const { locale } = useSafeLocale();
  const isEn = locale === 'en';
  const copy = isEn ? COMPANIES_COPY.en.settings : COMPANIES_COPY.ar.settings;
  const sectorsCopy = isEn ? COMPANIES_COPY.en.sectors : COMPANIES_COPY.ar.sectors;

  const [customList, setCustomList] = useState<CompanyDefinition[]>(() => getCustomCompanies());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCountry, setSelectedCountry] = useState<CountryCode | 'ALL'>('ALL');
  const [selectedSector, setSelectedSector] = useState<CompanySector | 'ALL'>('ALL');

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [companyToEdit, setCompanyToEdit] = useState<CompanyDefinition | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const allCompanies = useMemo(() => {
    const map = new Map<string, CompanyDefinition>();
    customList.forEach((c) => map.set(c.id, c));
    ALL_SYSTEM_COMPANIES.forEach((c) => {
      if (!map.has(c.id)) {
        map.set(c.id, c);
      }
    });
    return Array.from(map.values());
  }, [customList]);

  const filteredCompanies = useMemo(() => {
    return filterCompanies(allCompanies, searchQuery, {
      country: selectedCountry === 'ALL' ? undefined : selectedCountry,
      sector: selectedSector === 'ALL' ? undefined : selectedSector,
      includeInactive: true,
    });
  }, [allCompanies, searchQuery, selectedCountry, selectedSector]);

  const handleOpenCreate = () => {
    setCompanyToEdit(null);
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (company: CompanyDefinition) => {
    setCompanyToEdit(company);
    setIsDialogOpen(true);
  };

  const handleSavedCompany = (saved: CompanyDefinition) => {
    setCustomList((prev) => [saved, ...prev.filter((c) => c.id !== saved.id)]);
    setToastMessage(companyToEdit ? copy.alerts.updatedSuccess : copy.alerts.createdSuccess);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleDeleteCompany = async (company: CompanyDefinition) => {
    if (!confirm(copy.confirmDelete)) return;
    removeCustomCompany(company.id);
    await deleteCompanyAction(company.id);
    setCustomList((prev) => prev.filter((c) => c.id !== company.id));
    setToastMessage(copy.alerts.deletedSuccess);
    setTimeout(() => setToastMessage(null), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2.5 animate-in slide-in-from-top-2 shadow-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200/80 text-indigo-700 flex items-center justify-center shrink-0">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-black text-slate-900">{copy.title}</h2>
            <p className="text-xs text-slate-500 font-medium">{copy.subtitle}</p>
          </div>
        </div>

        <Button
          onClick={handleOpenCreate}
          className="h-11 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center gap-2 shrink-0 shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{copy.createButton}</span>
        </Button>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {/* Search Bar */}
          <div className="relative md:col-span-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="h-11 pr-10 text-xs font-bold bg-slate-50/70 border-slate-200 focus:bg-white rounded-xl"
            />
          </div>

          {/* Country Tabs / Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto p-1 bg-slate-100/80 rounded-xl md:col-span-1">
            {(['ALL', 'EG', 'SA', 'GLOBAL'] as const).map((code) => {
              const isSelected = selectedCountry === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setSelectedCountry(code)}
                  className={cn(
                    'flex-1 text-[11px] font-bold py-1.5 px-2 rounded-lg transition-all cursor-pointer whitespace-nowrap',
                    isSelected
                      ? 'bg-white text-indigo-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  {code === 'ALL'
                    ? 'الكل'
                    : code === 'EG'
                    ? 'مصر 🇪🇬'
                    : code === 'SA'
                    ? 'السعودية 🇸🇦'
                    : 'عالمي 🌐'}
                </button>
              );
            })}
          </div>

          {/* Sector Selector */}
          <div className="md:col-span-1">
            <select
              value={selectedSector}
              onChange={(e) => setSelectedSector(e.target.value as CompanySector | 'ALL')}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-bold text-slate-800 focus:bg-white focus:outline-none focus:border-indigo-600"
            >
              <option value="ALL">{copy.allSectors}</option>
              {Object.entries(sectorsCopy).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Counter & Active Filter Badge */}
        <div className="flex items-center justify-between text-xs text-slate-500 font-bold pt-2 border-t border-slate-100">
          <span>إجمالي الشركات المعروضة: {filteredCompanies.length} شركة</span>
          {(searchQuery || selectedCountry !== 'ALL' || selectedSector !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCountry('ALL');
                setSelectedSector('ALL');
              }}
              className="text-indigo-600 hover:underline text-[11px]"
            >
              إعادة ضبط الفلاتر
            </button>
          )}
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/90 text-slate-600 font-black border-b border-slate-200/80">
                <th className="py-3.5 px-5">{copy.tableName}</th>
                <th className="py-3.5 px-4">{copy.tableCountry}</th>
                <th className="py-3.5 px-4">{copy.tableSector}</th>
                <th className="py-3.5 px-4">{copy.tableBranches}</th>
                <th className="py-3.5 px-4">{copy.tableType}</th>
                <th className="py-3.5 px-4 text-center">{copy.tableActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
              {filteredCompanies.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/60 transition-colors">
                  {/* Name */}
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-200/60 text-indigo-700 flex items-center justify-center shrink-0">
                        {c.isMultinational ? (
                          <Globe className="w-4 h-4" />
                        ) : (
                          <Building2 className="w-4 h-4" />
                        )}
                      </div>
                      <div>
                        <div className="font-bold text-slate-900">{c.displayName || c.nameAr}</div>
                        {c.nameEn && c.nameEn !== c.displayName && (
                          <div className="text-[10px] text-slate-400 font-semibold">{c.nameEn}</div>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Country */}
                  <td className="py-3.5 px-4">
                    {c.country === 'EG' && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
                        🇪🇬 مصر
                      </span>
                    )}
                    {c.country === 'SA' && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                        🇸🇦 السعودية
                      </span>
                    )}
                    {c.country === 'GLOBAL' && (
                      <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 text-[11px] font-bold">
                        🌐 عالمي
                      </span>
                    )}
                  </td>

                  {/* Sector */}
                  <td className="py-3.5 px-4">
                    <span className="text-slate-700 font-bold">
                      {sectorsCopy[c.sector] || c.sector}
                    </span>
                  </td>

                  {/* Branches */}
                  <td className="py-3.5 px-4">
                    {c.branches && c.branches.length > 0 ? (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 text-[10px] font-bold">
                          {copy.branchesCount(c.branches.length)}
                        </span>
                        <span className="text-[10px] text-slate-400 truncate max-w-[140px]">
                          {c.branches.map((b) => b.nameAr).join('، ')}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400 font-medium">{copy.noBranches}</span>
                    )}
                  </td>

                  {/* Type */}
                  <td className="py-3.5 px-4">
                    {c.isCustom ? (
                      <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-bold">
                        مخصصة (عيادة)
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-bold">
                        نظام افتراضي
                      </span>
                    )}
                  </td>

                  {/* Actions */}
                  <td className="py-3.5 px-4 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(c)}
                        className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                        title={copy.editCompany}
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      {c.isCustom && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCompany(c)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title={copy.deleteCompany}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}

              {filteredCompanies.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Building2 className="w-8 h-8 mx-auto mb-2 opacity-40 text-slate-400" />
                    <p className="text-xs font-bold">لم يتم العثور على شركات مطابقة للبحث</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal Dialog */}
      <CompanyFormDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        companyToEdit={companyToEdit}
        onSaved={handleSavedCompany}
      />
    </div>
  );
}
