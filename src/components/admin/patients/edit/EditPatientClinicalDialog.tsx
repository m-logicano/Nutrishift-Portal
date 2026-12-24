'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, HeartPulse } from 'lucide-react';
import { PrimaryGoalSelectorField } from '@/components/forms';
import type { AdminUiLocale } from '@/config/locale';
import { PORTAL_BLOOD_GROUPS } from '@/config/portal-profile';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { PatientDoc } from '@/lib/erpnext/types';
import {
  createAdminUpdateClinicalSchema,
  type ActivePractitionerOption,
  type AdminPatientEditErrorCode,
  type AdminUpdateClinicalParsed,
} from '@/modules/patients/domain/admin-patient-edit.types';
import { updatePatientClinicalAction } from '@/modules/patients/application/admin-edit-patient.actions';
import {
  dispatchPatientProfileRefreshEvent,
  PatientEditDialogShell,
} from './PatientEditDialogShell';

export interface EditPatientClinicalDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly profile: PatientDoc;
  readonly practitioners: readonly ActivePractitionerOption[];
  readonly locale: AdminUiLocale;
  readonly onSaved?: () => void;
}

const INPUT_CLASS =
  'w-full h-11 px-3.5 rounded-xl border border-slate-200/90 bg-[#F9F8F6] text-sm text-slate-900 focus:bg-white focus:border-[#1C3B2B] focus:ring-4 focus:ring-[#1C3B2B]/10 focus:outline-none transition-all';

const TEXTAREA_CLASS =
  'w-full min-h-[84px] px-3.5 py-2.5 rounded-xl border border-slate-200/90 bg-[#F9F8F6] text-sm text-slate-900 focus:bg-white focus:border-[#1C3B2B] focus:ring-4 focus:ring-[#1C3B2B]/10 focus:outline-none transition-all resize-y';

function buildInitialClinicalValues(profile: PatientDoc): AdminUpdateClinicalParsed {
  const bloodGroup = (PORTAL_BLOOD_GROUPS as readonly string[]).includes(profile.blood_group || '')
    ? (profile.blood_group as AdminUpdateClinicalParsed['bloodGroup'])
    : null;

  return {
    patientId: profile.name,
    expectedModified: profile.modified ?? undefined,
    primaryHealthcarePractitioner: profile.primary_healthcare_practitioner || null,
    bloodGroup,
    targetWeightKg: profile.custom_target_weight_kg ?? null,
    primaryGoal: profile.custom_primary_goal ?? null,
    clinicalConditionTags: profile.custom_clinical_condition_tags || null,
    allergies: profile.allergies || null,
    medicalHistory: profile.medical_history || null,
    medication: profile.medication || null,
    surgicalHistory: profile.surgical_history || null,
    tobaccoCurrentUse: profile.tobacco_current_use || null,
    otherRiskFactors: profile.other_risk_factors || null,
  };
}

/**
 * Light-theme clinical dialog for editing allergies, medical history, practitioner, blood group, and tags.
 */
export function EditPatientClinicalDialog({
  open,
  onOpenChange,
  profile,
  practitioners,
  locale,
  onSaved,
}: EditPatientClinicalDialogProps): React.ReactElement {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverErrorCode, setServerErrorCode] = useState<AdminPatientEditErrorCode | null>(null);

  const copy = getPatientProfileCopy(locale);
  const clinCopy = copy.dossier.clinical;
  const personalCopy = copy.dossier.personal;
  const tagsCopy = copy.dossier.nutritionProfile.tagsAndGoals;
  const dialogCopy = copy.dossier.edit.clinicalDialog;
  const schema = useMemo(() => createAdminUpdateClinicalSchema(locale), [locale]);

  const form = useForm<AdminUpdateClinicalParsed>({
    resolver: zodResolver(schema) as Resolver<AdminUpdateClinicalParsed>,
    mode: 'onTouched',
    defaultValues: buildInitialClinicalValues(profile),
  });

  const selectedPractitioner =
    useWatch({ control: form.control, name: 'primaryHealthcarePractitioner' }) || '';
  const selectedBloodGroup = useWatch({ control: form.control, name: 'bloodGroup' }) || '';
  const hasLegacyPractitioner =
    Boolean(selectedPractitioner) &&
    !practitioners.some((p) => p.id === selectedPractitioner || p.name === selectedPractitioner);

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
    const result = await updatePatientClinicalAction(values, locale);

    if (!result.success) {
      setServerError(result.error);
      setServerErrorCode(result.code);
      if (result.fieldErrors) {
        for (const [field, message] of Object.entries(result.fieldErrors)) {
          form.setError(field as keyof AdminUpdateClinicalParsed, { message });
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
      icon={<HeartPulse className="w-4 h-4" />}
      locale={locale}
      isSubmitting={form.formState.isSubmitting}
      isDirty={form.formState.isDirty}
      errorMessage={serverError}
      errorCode={serverErrorCode}
      onReloadLatest={handleReloadLatest}
      onSubmit={onSubmit}
      maxWidthClass="max-w-3xl"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label
            htmlFor="edit-clinical-practitioner"
            className="block text-[13px] font-bold text-[#1C3B2B]"
          >
            {clinCopy.primaryPractitionerLabel}
          </label>
          <select
            id="edit-clinical-practitioner"
            value={selectedPractitioner}
            onChange={(e) =>
              form.setValue('primaryHealthcarePractitioner', e.target.value || null, {
                shouldDirty: true,
              })
            }
            className={INPUT_CLASS}
          >
            <option value="">{dialogCopy.practitionerPlaceholder}</option>
            {hasLegacyPractitioner && (
              <option value={selectedPractitioner}>{selectedPractitioner}</option>
            )}
            {practitioners.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="edit-clinical-blood-group"
            className="block text-[13px] font-bold text-[#1C3B2B]"
          >
            {personalCopy.bloodGroupLabel}
          </label>
          <select
            id="edit-clinical-blood-group"
            value={selectedBloodGroup}
            onChange={(e) =>
              form.setValue(
                'bloodGroup',
                (e.target.value || null) as AdminUpdateClinicalParsed['bloodGroup'],
                { shouldDirty: true }
              )
            }
            className={`${INPUT_CLASS} font-mono`}
          >
            <option value="">{dialogCopy.bloodGroupPlaceholder}</option>
            {PORTAL_BLOOD_GROUPS.map((bg) => (
              <option key={bg} value={bg}>
                {bg}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="edit-clinical-target-weight"
            className="block text-[13px] font-bold text-[#1C3B2B]"
          >
            {tagsCopy.targetWeightLabel}
          </label>
          <input
            id="edit-clinical-target-weight"
            type="number"
            step="0.1"
            placeholder={dialogCopy.targetWeightPlaceholder}
            {...form.register('targetWeightKg')}
            className={`${INPUT_CLASS} font-mono`}
          />
          {form.formState.errors.targetWeightKg?.message && (
            <p role="alert" className="text-xs font-semibold text-rose-600">
              {form.formState.errors.targetWeightKg.message}
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <PrimaryGoalSelectorField
            id="edit-clinical-primary-goal"
            value={useWatch({ control: form.control, name: 'primaryGoal' }) ?? null}
            onChange={(val) =>
              form.setValue('primaryGoal', val ?? null, { shouldDirty: true })
            }
            locale={locale}
            variant="select"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="edit-clinical-smoking"
            className="block text-[13px] font-bold text-[#1C3B2B]"
          >
            {clinCopy.smokingLabel}
          </label>
          <input
            id="edit-clinical-smoking"
            type="text"
            placeholder={dialogCopy.smokingPlaceholder}
            {...form.register('tobaccoCurrentUse')}
            className={INPUT_CLASS}
          />
        </div>

        <div className="sm:col-span-2 space-y-1.5">
          <label
            htmlFor="edit-clinical-tags"
            className="block text-[13px] font-bold text-[#1C3B2B]"
          >
            {tagsCopy.conditionTagsLabel}
          </label>
          <input
            id="edit-clinical-tags"
            type="text"
            placeholder={dialogCopy.conditionTagsPlaceholder}
            {...form.register('clinicalConditionTags')}
            className={INPUT_CLASS}
          />
          <p className="text-[11px] text-[#56685E]">{dialogCopy.conditionTagsHint}</p>
        </div>

        <div className="sm:col-span-2 rounded-xl border border-rose-200 bg-rose-50/50 p-3.5 space-y-2">
          <label
            htmlFor="edit-clinical-allergies"
            className="flex items-center gap-1.5 text-[13px] font-bold text-rose-900"
          >
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{clinCopy.allergiesLabel}</span>
          </label>
          <textarea
            id="edit-clinical-allergies"
            placeholder={dialogCopy.allergiesPlaceholder}
            {...form.register('allergies')}
            className="w-full min-h-[76px] px-3.5 py-2.5 rounded-xl border border-rose-200 bg-white text-sm text-slate-900 focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10 focus:outline-none transition-all resize-y"
          />
          <p className="text-[11px] font-medium text-rose-700">{dialogCopy.allergiesSafetyHint}</p>
        </div>

        <div className="sm:col-span-2 space-y-1.5">
          <label
            htmlFor="edit-clinical-medical-history"
            className="block text-[13px] font-bold text-[#1C3B2B]"
          >
            {clinCopy.medicalHistoryLabel}
          </label>
          <textarea
            id="edit-clinical-medical-history"
            placeholder={dialogCopy.medicalHistoryPlaceholder}
            {...form.register('medicalHistory')}
            className={TEXTAREA_CLASS}
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="edit-clinical-medication"
            className="block text-[13px] font-bold text-[#1C3B2B]"
          >
            {clinCopy.medicationsLabel}
          </label>
          <textarea
            id="edit-clinical-medication"
            placeholder={dialogCopy.medicationsPlaceholder}
            {...form.register('medication')}
            className={TEXTAREA_CLASS}
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="edit-clinical-surgical-history"
            className="block text-[13px] font-bold text-[#1C3B2B]"
          >
            {clinCopy.surgicalHistoryLabel}
          </label>
          <textarea
            id="edit-clinical-surgical-history"
            placeholder={dialogCopy.surgicalHistoryPlaceholder}
            {...form.register('surgicalHistory')}
            className={TEXTAREA_CLASS}
          />
        </div>

        <div className="sm:col-span-2 space-y-1.5">
          <label
            htmlFor="edit-clinical-risk-factors"
            className="block text-[13px] font-bold text-[#1C3B2B]"
          >
            {clinCopy.otherRiskFactorsLabel}
          </label>
          <textarea
            id="edit-clinical-risk-factors"
            placeholder={dialogCopy.otherRiskFactorsPlaceholder}
            {...form.register('otherRiskFactors')}
            className={TEXTAREA_CLASS}
          />
        </div>
      </div>
    </PatientEditDialogShell>
  );
}
