'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, type UseFormRegister } from 'react-hook-form';
import { Activity, Apple, Scale, Users, UtensilsCrossed } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { PatientDoc } from '@/lib/erpnext/types';
import type {
  AdminPatientEditErrorCode,
  AdminUpdateNutritionSectionInput,
  NutritionEditableSectionKey,
} from '@/modules/patients/domain/admin-patient-edit.types';
import { updatePatientNutritionSectionAction } from '@/modules/patients/application/admin-edit-patient.actions';
import {
  dispatchPatientProfileRefreshEvent,
  PatientEditDialogShell,
} from './PatientEditDialogShell';
import { EatingBehaviorFields, type EatingBehaviorFormValues } from './sections/EatingBehaviorFields';
import {
  DietaryPreferencesFields,
  type DietaryPreferencesFormValues,
} from './sections/DietaryPreferencesFields';
import { WeightHistoryFields, type WeightHistoryFormValues } from './sections/WeightHistoryFields';
import {
  LifestyleActivityFields,
  type LifestyleActivityFormValues,
} from './sections/LifestyleActivityFields';
import { FamilyHistoryFields, type FamilyHistoryFormValues } from './sections/FamilyHistoryFields';

export interface EditPatientNutritionSectionDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly section: NutritionEditableSectionKey;
  readonly profile: PatientDoc;
  readonly existingData: Record<string, unknown>;
  readonly locale: AdminUiLocale;
  readonly onSaved?: () => void;
}

type AnyNutritionValues = Record<string, unknown>;

function strVal(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value);
}

function buildSectionDefaults(
  section: NutritionEditableSectionKey,
  existing: Record<string, unknown>,
  profile: PatientDoc
): AnyNutritionValues {
  if (section === 'eatingBehavior') {
    const earlyHunger =
      existing.earlyHunger === 'yes' || existing.earlyHunger === 'no'
        ? existing.earlyHunger
        : profile.custom_early_hunger_flag === 1 || profile.custom_early_hunger_flag === true
        ? 'yes'
        : 'unknown';
    return {
      earlyHunger,
      earlyHungerNotes: strVal(existing.earlyHungerNotes),
      emotionalEating: strVal(existing.emotionalEating),
      appetiteType: strVal(existing.appetiteType),
      mealsPerDay: strVal(existing.mealsPerDay),
      waterLitersPerDay: strVal(existing.waterLitersPerDay),
      caffeineCupsPerDay: strVal(existing.caffeineCupsPerDay),
      fastFoodFrequency: strVal(existing.fastFoodFrequency),
      sodaFrequency: strVal(existing.sodaFrequency),
      sweetsOrSavory: strVal(existing.sweetsOrSavory),
    };
  }
  if (section === 'dietaryPreferences') {
    const breadless = Array.isArray(existing.breadlessMealsFeasible)
      ? (existing.breadlessMealsFeasible as string[]).join(', ')
      : strVal(existing.breadlessMealsFeasible);
    return {
      favoriteVegetables: strVal(existing.favoriteVegetables),
      favoriteProteins: strVal(existing.favoriteProteins),
      favoriteDairy: strVal(existing.favoriteDairy),
      favoriteDrinks: strVal(existing.favoriteDrinks),
      dislikedFoods: strVal(existing.dislikedFoods),
      sweetsCravings: strVal(existing.sweetsCravings),
      breadlessMealsFeasible: breadless,
      breadlessMealRoutine: strVal(existing.breadlessMealRoutine),
    };
  }
  if (section === 'weightHistory') {
    return {
      childhoodWeightTrend: strVal(existing.childhoodWeightTrend),
      lastYearWeightKg: strVal(existing.lastYearWeightKg),
      highestWeightKg: strVal(existing.highestWeightKg),
      lowestWeightKg: strVal(existing.lowestWeightKg),
      weightGainOnset: strVal(existing.weightGainOnset),
      previousDietAttemptsCount: strVal(existing.previousDietAttemptsCount),
      previousDietDuration: strVal(existing.previousDietDuration),
      previousDietWeightLostKg: strVal(existing.previousDietWeightLostKg),
      previousDietMethod: strVal(existing.previousDietMethod),
    };
  }
  if (section === 'lifestyleActivity') {
    return {
      exercisesRegularly: Boolean(existing.exercisesRegularly),
      exerciseFrequencyPerWeek: strVal(existing.exerciseFrequencyPerWeek),
      dailyActivityLevel: strVal(existing.dailyActivityLevel),
      workNature: strVal(existing.workNature),
      sleepQualityIssues: strVal(existing.sleepQualityIssues),
      severeStressOrDepression: strVal(existing.severeStressOrDepression),
    };
  }
  return {
    familyHasChronicDiseases: Boolean(existing.familyHasChronicDiseases),
    familyDiseaseNature: strVal(existing.familyDiseaseNature),
    familyWeightTrend: strVal(existing.familyWeightTrend),
    familyAverageWeightKg: strVal(existing.familyAverageWeightKg),
  };
}

function getSectionMeta(
  section: NutritionEditableSectionKey,
  nutritionCopy: ReturnType<typeof getPatientProfileCopy>['dossier']['nutritionProfile']
): { title: string; icon: React.ReactElement } {
  switch (section) {
    case 'eatingBehavior':
      return { title: nutritionCopy.eatingBehavior.title, icon: <UtensilsCrossed className="w-4 h-4" /> };
    case 'dietaryPreferences':
      return { title: nutritionCopy.dietaryPreferences.title, icon: <Apple className="w-4 h-4" /> };
    case 'weightHistory':
      return { title: nutritionCopy.weightHistory.title, icon: <Scale className="w-4 h-4" /> };
    case 'lifestyleActivity':
      return { title: nutritionCopy.lifestyleActivity.title, icon: <Activity className="w-4 h-4" /> };
    case 'familyHistory':
      return { title: nutritionCopy.familyHistory.title, icon: <Users className="w-4 h-4" /> };
  }
}

/**
 * Reusable light-theme clinical dialog for editing any of the 5 structured Nutrition & Lifestyle JSON sections.
 */
export function EditPatientNutritionSectionDialog({
  open,
  onOpenChange,
  section,
  profile,
  existingData,
  locale,
  onSaved,
}: EditPatientNutritionSectionDialogProps): React.ReactElement {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverErrorCode, setServerErrorCode] = useState<AdminPatientEditErrorCode | null>(null);

  const copy = getPatientProfileCopy(locale);
  const nutritionCopy = copy.dossier.nutritionProfile;
  const dialogCopy = copy.dossier.edit.nutritionDialog;
  const meta = getSectionMeta(section, nutritionCopy);

  const form = useForm<AnyNutritionValues>({
    defaultValues: buildSectionDefaults(section, existingData, profile),
  });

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
    const payload = {
      patientId: profile.name,
      expectedModified: profile.modified ?? undefined,
      section,
      data: values,
    } as unknown as AdminUpdateNutritionSectionInput;

    const result = await updatePatientNutritionSectionAction(payload, locale);
    if (!result.success) {
      setServerError(result.error);
      setServerErrorCode(result.code);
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
      title={meta.title}
      subtitle={dialogCopy.subtitle}
      icon={meta.icon}
      locale={locale}
      isSubmitting={form.formState.isSubmitting}
      isDirty={form.formState.isDirty}
      errorMessage={serverError}
      errorCode={serverErrorCode}
      onReloadLatest={handleReloadLatest}
      onSubmit={onSubmit}
    >
      {section === 'eatingBehavior' && (
        <EatingBehaviorFields
          register={form.register as unknown as UseFormRegister<EatingBehaviorFormValues>}
          copy={nutritionCopy.eatingBehavior}
          selectPlaceholder={dialogCopy.selectPlaceholder}
        />
      )}
      {section === 'dietaryPreferences' && (
        <DietaryPreferencesFields
          register={form.register as unknown as UseFormRegister<DietaryPreferencesFormValues>}
          copy={nutritionCopy.dietaryPreferences}
          breadlessPlaceholder={dialogCopy.breadlessMealsPlaceholder}
          breadlessHint={dialogCopy.breadlessMealsHint}
        />
      )}
      {section === 'weightHistory' && (
        <WeightHistoryFields
          register={form.register as unknown as UseFormRegister<WeightHistoryFormValues>}
          copy={nutritionCopy.weightHistory}
        />
      )}
      {section === 'lifestyleActivity' && (
        <LifestyleActivityFields
          register={form.register as unknown as UseFormRegister<LifestyleActivityFormValues>}
          copy={nutritionCopy.lifestyleActivity}
        />
      )}
      {section === 'familyHistory' && (
        <FamilyHistoryFields
          register={form.register as unknown as UseFormRegister<FamilyHistoryFormValues>}
          copy={nutritionCopy.familyHistory}
        />
      )}
    </PatientEditDialogShell>
  );
}
