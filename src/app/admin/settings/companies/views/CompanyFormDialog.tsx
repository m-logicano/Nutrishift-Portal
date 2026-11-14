'use client';

import React, { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X, Building2, Trash2, Globe, MapPin, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { COMPANIES_COPY } from '@/copy/companies';
import type { CompanyDefinition, CountryCode, CompanySector, CompanyBranch } from '@/config/companies/types';
import { saveCompanyAction } from '@/actions/companies';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyToEdit?: CompanyDefinition | null;
  onSaved: (company: CompanyDefinition) => void;
}

interface FormContentProps {
  companyToEdit?: CompanyDefinition | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (company: CompanyDefinition) => void;
}

function CompanyFormContent({ companyToEdit, onOpenChange, onSaved }: FormContentProps) {
  const { locale } = useSafeLocale();
  const isEn = locale === 'en';
  const copy = isEn ? COMPANIES_COPY.en.settings : COMPANIES_COPY.ar.settings;
  const sectorsCopy = isEn ? COMPANIES_COPY.en.sectors : COMPANIES_COPY.ar.sectors;
  const countriesCopy = isEn ? COMPANIES_COPY.en.countries : COMPANIES_COPY.ar.countries;

  const [nameAr, setNameAr] = useState(companyToEdit?.nameAr || '');
  const [nameEn, setNameEn] = useState(companyToEdit?.nameEn || '');
  const [country, setCountry] = useState<CountryCode>(companyToEdit?.country || 'EG');
  const [sector, setSector] = useState<CompanySector>(companyToEdit?.sector || 'telecom_tech');
  const [isMultinational, setIsMultinational] = useState(Boolean(companyToEdit?.isMultinational));
  const [branches, setBranches] = useState<CompanyBranch[]>(companyToEdit?.branches || []);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAddBranch = () => {
    setBranches((prev) => [
      ...prev,
      {
        id: `br_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        nameAr: '',
        city: '',
      },
    ]);
  };

  const handleUpdateBranch = (index: number, field: 'nameAr' | 'city', value: string) => {
    setBranches((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleRemoveBranch = (index: number) => {
    setBranches((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim()) {
      setError(copy.modal.nameArLabel);
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const validBranches = branches
      .filter((b) => b.nameAr && b.nameAr.trim().length > 0)
      .map((b) => ({
        id: b.id || `br_${Date.now()}`,
        nameAr: b.nameAr.trim(),
        city: b.city?.trim() || undefined,
      }));

    const payload: Partial<CompanyDefinition> = {
      id: companyToEdit?.id || `custom_${Date.now()}`,
      nameAr: nameAr.trim(),
      nameEn: nameEn.trim() || undefined,
      displayName: nameAr.trim(),
      country,
      sector,
      isMultinational,
      branches: validBranches,
      isActive: true,
    };

    const res = await saveCompanyAction(payload);
    setIsSubmitting(false);

    if (res.success && res.company) {
      onSaved(res.company);
      onOpenChange(false);
    } else {
      setError(res.error || copy.alerts.errorGeneric);
    }
  };

  return (
    <Dialog.Content
      className="fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-3xl bg-white p-7 shadow-2xl border border-slate-200 animate-in zoom-in-95 max-h-[90vh] flex flex-col"
      dir={isEn ? 'ltr' : 'rtl'}
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <Dialog.Title className="text-base font-black text-slate-900">
              {companyToEdit ? copy.modal.editTitle : copy.modal.createTitle}
            </Dialog.Title>
            <Dialog.Description className="text-xs text-slate-400 font-medium">
              {companyToEdit ? nameAr : copy.subtitle}
            </Dialog.Description>
          </div>
        </div>
        <Dialog.Close asChild>
          <button
            type="button"
            className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </Dialog.Close>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto py-5 space-y-4.5 pr-1">
        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Arabic Name */}
        <div className="space-y-1.5">
          <label className="block text-xs font-black text-slate-800">
            {copy.modal.nameArLabel}
          </label>
          <Input
            required
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
            placeholder={copy.modal.nameArPlaceholder}
            className="h-11 text-xs font-bold"
          />
        </div>

        {/* English Name */}
        <div className="space-y-1.5">
          <label className="block text-xs font-black text-slate-800">
            {copy.modal.nameEnLabel}
          </label>
          <Input
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            placeholder={copy.modal.nameEnPlaceholder}
            className="h-11 text-xs font-bold"
          />
        </div>

        {/* Country & Sector Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-black text-slate-800">
              {copy.modal.countryLabel}
            </label>
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value as CountryCode)}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:border-indigo-600"
            >
              <option value="EG">{countriesCopy.EG}</option>
              <option value="SA">{countriesCopy.SA}</option>
              <option value="AE">{countriesCopy.AE}</option>
              <option value="GLOBAL">{countriesCopy.GLOBAL}</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-black text-slate-800">
              {copy.modal.sectorLabel}
            </label>
            <select
              value={sector}
              onChange={(e) => setSector(e.target.value as CompanySector)}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:border-indigo-600"
            >
              {Object.entries(sectorsCopy).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Multinational Toggle */}
        <div className="pt-1">
          <label className="flex items-center gap-2.5 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isMultinational}
              onChange={(e) => setIsMultinational(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <Globe className="w-4 h-4 text-slate-400" />
            <span>{copy.modal.isMultinationalLabel}</span>
          </label>
        </div>

        {/* Branches Section */}
        <div className="pt-3 border-t border-slate-100 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-black text-slate-800">
              <MapPin className="w-3.5 h-3.5 text-indigo-600" />
              <span>{copy.modal.branchesSectionTitle}</span>
            </div>
            <button
              type="button"
              onClick={handleAddBranch}
              className="text-[11px] font-bold text-indigo-700 hover:text-indigo-800 hover:bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200 transition-colors cursor-pointer"
            >
              {copy.modal.addBranchButton}
            </button>
          </div>

          {branches.length === 0 ? (
            <p className="text-[11px] text-slate-400 italic">
              لا توجد فروع مضافة. يمكنك إضافة مواقع عمل مثل &ldquo;القرية الذكية&rdquo; أو &ldquo;فرع المعادي&rdquo;.
            </p>
          ) : (
            <div className="space-y-2.5">
              {branches.map((b, idx) => (
                <div key={b.id || idx} className="flex items-center gap-2">
                  <Input
                    value={b.nameAr}
                    onChange={(e) => handleUpdateBranch(idx, 'nameAr', e.target.value)}
                    placeholder={copy.modal.branchNameAr}
                    className="h-9 text-xs flex-1"
                  />
                  <Input
                    value={b.city || ''}
                    onChange={(e) => handleUpdateBranch(idx, 'city', e.target.value)}
                    placeholder={copy.modal.branchCity}
                    className="h-9 text-xs w-28"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveBranch(idx)}
                    className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                    aria-label="حذف الفرع"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Buttons */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-10 text-xs font-bold"
          >
            {copy.modal.cancelButton}
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="h-10 px-6 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                <span>{copy.modal.savingButton}</span>
              </>
            ) : (
              <span>{copy.modal.saveButton}</span>
            )}
          </Button>
        </div>
      </form>
    </Dialog.Content>
  );
}

export function CompanyFormDialog({ open, onOpenChange, companyToEdit, onSaved }: Props) {
  if (!open) return null;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs animate-in fade-in-50" />
        <CompanyFormContent
          key={companyToEdit?.id || 'new'}
          companyToEdit={companyToEdit}
          onOpenChange={onOpenChange}
          onSaved={onSaved}
        />
      </Dialog.Portal>
    </Dialog.Root>
  );
}
