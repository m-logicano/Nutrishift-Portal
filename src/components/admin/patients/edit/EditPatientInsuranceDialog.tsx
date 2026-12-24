'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ShieldCheck } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { PatientDoc } from '@/lib/erpnext/types';
import {
  getPlansForPayor,
  SYSTEM_INSURANCE_PAYORS,
} from '@/lib/insurance/system-insurances';
import { DateInput } from '@/components/ui/date-input';
import {
  createAdminUpdateInsuranceSchema,
  type AdminPatientEditErrorCode,
  type AdminUpdateInsuranceParsed,
} from '@/modules/patients/domain/admin-patient-edit.types';
import { updatePatientInsuranceAction } from '@/modules/patients/application/admin-edit-patient.actions';
import {
  dispatchPatientProfileRefreshEvent,
  PatientEditDialogShell,
} from './PatientEditDialogShell';

export interface EditPatientInsuranceDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly profile: PatientDoc;
  readonly locale: AdminUiLocale;
  readonly onSaved?: () => void;
}

const INPUT_CLASS =
  'w-full h-11 px-3.5 rounded-xl border border-slate-200/90 bg-[#F9F8F6] text-sm text-slate-900 focus:bg-white focus:border-[#1C3B2B] focus:ring-4 focus:ring-[#1C3B2B]/10 focus:outline-none transition-all disabled:opacity-50 disabled:cursor-not-allowed';

function buildInitialInsuranceValues(profile: PatientDoc): AdminUpdateInsuranceParsed {
  const hasInsurance = Boolean(
    profile.custom_insurance_company?.trim() || profile.custom_insurance_policy_no?.trim()
  );
  return {
    patientId: profile.name,
    expectedModified: profile.modified ?? undefined,
    isSelfPay: !hasInsurance,
    insuranceCompany: profile.custom_insurance_company || null,
    insurancePlan: profile.custom_insurance_plan || null,
    insurancePolicyNo: profile.custom_insurance_policy_no || null,
    insuranceCode: profile.custom_insurance_code || null,
    insuranceExpiry: profile.custom_insurance_expiry || null,
  };
}

/**
 * Light-theme clinical dialog for editing Patient medical insurance or clearing to Self-Pay.
 */
export function EditPatientInsuranceDialog({
  open,
  onOpenChange,
  profile,
  locale,
  onSaved,
}: EditPatientInsuranceDialogProps): React.ReactElement {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverErrorCode, setServerErrorCode] = useState<AdminPatientEditErrorCode | null>(null);

  const copy = getPatientProfileCopy(locale);
  const insCopy = copy.dossier.insurance;
  const dialogCopy = copy.dossier.edit.insuranceDialog;
  const schema = useMemo(() => createAdminUpdateInsuranceSchema(locale), [locale]);

  const form = useForm<AdminUpdateInsuranceParsed>({
    resolver: zodResolver(schema) as Resolver<AdminUpdateInsuranceParsed>,
    mode: 'onTouched',
    defaultValues: buildInitialInsuranceValues(profile),
  });

  const isSelfPay = Boolean(useWatch({ control: form.control, name: 'isSelfPay' }));
  const selectedCompany = useWatch({ control: form.control, name: 'insuranceCompany' }) || '';
  const selectedPlan = useWatch({ control: form.control, name: 'insurancePlan' }) || '';

  const availablePlans = useMemo(
    () => (selectedCompany ? getPlansForPayor(selectedCompany) : []),
    [selectedCompany]
  );

  const hasLegacyCompany =
    Boolean(selectedCompany) && !SYSTEM_INSURANCE_PAYORS.some((p) => p.name === selectedCompany);
  const hasLegacyPlan =
    Boolean(selectedPlan) && !availablePlans.some((p) => p.name === selectedPlan);

  const handleReloadLatest = (): void => {
    setServerError(null);
    setServerErrorCode(null);
    router.refresh();
    dispatchPatientProfileRefreshEvent(profile.name);
    onOpenChange(false);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    setServerErrorCode(null);
    const result = await updatePatientInsuranceAction(values, locale);

    if (!result.success) {
      setServerError(result.error);
      setServerErrorCode(result.code);
      if (result.fieldErrors) {
        for (const [field, message] of Object.entries(result.fieldErrors)) {
          form.setError(field as keyof AdminUpdateInsuranceParsed, { message });
        }
      }
      return;
    }

    router.refresh();
    dispatchPatientProfileRefreshEvent(profile.name);
    onSaved?.();
    onOpenChange(false);
  });

  return (
    <PatientEditDialogShell
      open={open}
      onOpenChange={onOpenChange}
      title={dialogCopy.title}
      subtitle={dialogCopy.subtitle}
      icon={<ShieldCheck className="w-4 h-4" />}
      locale={locale}
      isSubmitting={form.formState.isSubmitting}
      isDirty={form.formState.isDirty}
      errorMessage={serverError}
      errorCode={serverErrorCode}
      onReloadLatest={handleReloadLatest}
      onSubmit={onSubmit}
    >
      <label className="flex items-start gap-3 rounded-xl border border-slate-200/90 bg-[#F9F8F6] px-4 py-3 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={isSelfPay}
          onChange={(e) => {
            const nextSelfPay = e.target.checked;
            form.setValue('isSelfPay', nextSelfPay, { shouldDirty: true, shouldValidate: true });
            if (nextSelfPay) {
              form.clearErrors('insuranceCompany');
            }
          }}
          className="accent-[#1C3B2B] w-4 h-4 mt-0.5 shrink-0"
        />
        <div className="space-y-0.5">
          <div className="text-xs font-bold text-[#1C3B2B]">{dialogCopy.selfPayToggleLabel}</div>
          <p className="text-[11px] text-[#56685E] leading-relaxed">
            {dialogCopy.selfPayToggleHint}
          </p>
        </div>
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2 space-y-1.5">
          <label
            htmlFor="edit-insurance-company"
            className="block text-[13px] font-bold text-[#1C3B2B]"
          >
            {insCopy.companyLabel}
            {!isSelfPay && <span className="text-rose-500 ms-0.5">*</span>}
          </label>
          <select
            id="edit-insurance-company"
            disabled={isSelfPay}
            value={selectedCompany}
            onChange={(e) => {
              const nextCompany = e.target.value || null;
              form.setValue('insuranceCompany', nextCompany, {
                shouldDirty: true,
                shouldValidate: true,
              });
              form.setValue('insurancePlan', null, { shouldDirty: true });
            }}
            className={INPUT_CLASS}
          >
            <option value="">{dialogCopy.companyPlaceholder}</option>
            {hasLegacyCompany && <option value={selectedCompany}>{selectedCompany}</option>}
            {SYSTEM_INSURANCE_PAYORS.map((payor) => (
              <option key={payor.id} value={payor.name}>
                {payor.name}
              </option>
            ))}
          </select>
          {form.formState.errors.insuranceCompany?.message && (
            <p role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{form.formState.errors.insuranceCompany.message}</span>
            </p>
          )}
        </div>

        <div className="sm:col-span-2 space-y-1.5">
          <label
            htmlFor="edit-insurance-plan"
            className="block text-[13px] font-bold text-[#1C3B2B]"
          >
            {insCopy.planLabel}
          </label>
          <select
            id="edit-insurance-plan"
            disabled={isSelfPay || (!selectedCompany && !hasLegacyPlan)}
            value={selectedPlan}
            onChange={(e) =>
              form.setValue('insurancePlan', e.target.value || null, { shouldDirty: true })
            }
            className={INPUT_CLASS}
          >
            <option value="">
              {selectedCompany ? dialogCopy.planPlaceholder : dialogCopy.planSelectCompanyFirst}
            </option>
            {hasLegacyPlan && <option value={selectedPlan}>{selectedPlan}</option>}
            {availablePlans.map((plan) => (
              <option key={plan.id} value={plan.name}>
                {plan.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="edit-insurance-policy"
            className="block text-[13px] font-bold text-[#1C3B2B]"
          >
            {insCopy.policyNoLabel}
          </label>
          <input
            id="edit-insurance-policy"
            type="text"
            disabled={isSelfPay}
            placeholder={dialogCopy.policyNoPlaceholder}
            {...form.register('insurancePolicyNo')}
            className={`${INPUT_CLASS} font-mono`}
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="edit-insurance-code"
            className="block text-[13px] font-bold text-[#1C3B2B]"
          >
            {insCopy.codeLabel}
          </label>
          <input
            id="edit-insurance-code"
            type="text"
            disabled={isSelfPay}
            placeholder={dialogCopy.codePlaceholder}
            {...form.register('insuranceCode')}
            className={`${INPUT_CLASS} font-mono`}
          />
        </div>

        <div className="sm:col-span-2 space-y-1.5">
          <label
            htmlFor="edit-insurance-expiry"
            className="block text-[13px] font-bold text-[#1C3B2B]"
          >
            {insCopy.expiryLabel}
          </label>
          <Controller
            control={form.control}
            name="insuranceExpiry"
            render={({ field }) => (
              <DateInput
                id="edit-insurance-expiry"
                disabled={isSelfPay}
                value={field.value || ''}
                onChange={(e) => field.onChange(e.target.value || null)}
                className={INPUT_CLASS}
              />
            )}
          />
          {form.formState.errors.insuranceExpiry?.message && (
            <p role="alert" className="text-xs font-semibold text-rose-600">
              {form.formState.errors.insuranceExpiry.message}
            </p>
          )}
        </div>
      </div>
    </PatientEditDialogShell>
  );
}
