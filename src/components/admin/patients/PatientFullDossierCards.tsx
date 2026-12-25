'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ExternalLink,
  HeartPulse,
  IdCard,
  Pencil,
  ShieldCheck,
  Stethoscope,
  UserRound,
  Users,
  UtensilsCrossed,
  Apple,
  Scale,
  Activity,
} from 'lucide-react';
import type { PatientDoc } from '@/lib/erpnext/types';
import type {
  PatientClinicalFlags,
  SubscriptionExpirySnapshot,
} from '@/lib/patients/patient-profile-metrics';
import type { AdminUiLocale } from '@/config/locale';
import {
  PATIENT_PROFILE_CONFIG,
  type PatientDataSubSectionKey,
} from '@/config/patient-profile';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { PatientProfileCopy } from '@/copy/patient-profile.en';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { SubscriptionStatusBadge } from '@/components/subscriptions/SubscriptionStatusBadge';
import { PatientDossierSectionCard } from '@/components/admin/patients/PatientDossierSectionCard';
import { PatientClinicalGuidancePanel } from '@/components/admin/patients/PatientClinicalGuidancePanel';
import { SectionProposedActionsColumn } from '@/components/admin/patients/SectionProposedActionsColumn';
import {
  evaluateClinicalActions,
  filterActionsForSection,
} from '@/modules/clinical-actions/application/evaluate-clinical-actions.service';
import { BASELINE_CLINICAL_ACTION_RULES } from '@/config/clinical-actions';
import type { ProposedClinicalAction, ClinicalActionRule } from '@/modules/clinical-actions/domain/clinical-action.types';
import type {
  PatientClinicalProfile,
  PatientEatingBehavior,
  PatientDietaryPreferences,
  PatientWeightHistory,
  PatientLifestyleActivity,
  PatientFamilyClinicalHistory,
} from '@/config/clinical-profile';
import { Badge } from '@/components/ui/badge';
import { PatientPinnedFoodRecallCard } from '@/components/admin/patients/PatientPinnedFoodRecallCard';
import { PatientPinnedInBodyCard } from '@/components/admin/patients/PatientPinnedInBodyCard';
import { PatientFoodRecallsView } from '@/components/admin/patients/recalls/PatientFoodRecallsView';
import { PatientPinnedSymptomsCard } from '@/components/admin/patients/symptoms/PatientPinnedSymptomsCard';
import { PatientSymptomsView } from '@/components/admin/patients/symptoms/PatientSymptomsView';
import {
  PinnedFoodRecallSnapshotSchema,
  type PinnedFoodRecallSnapshot,
} from '@/modules/assessments/domain/food-recall.types';
import {
  PinnedSymptomsSnapshotSchema,
  type PinnedSymptomsSnapshot,
} from '@/modules/assessments/domain/symptoms-complaint.types';
import {
  PinnedInBodySnapshotSchema,
  type PinnedInBodySnapshot,
} from '@/modules/service-reports/domain/pinned-inbody.types';
import type { PatientAssessmentLedgerEntry } from '@/modules/assessments/domain/assessment.types';
import type {
  ActivePractitionerOption,
  NutritionEditableSectionKey,
  PatientEditCapabilities,
} from '@/modules/patients/domain/admin-patient-edit.types';
import { EditPatientIdentityDialog } from '@/components/admin/patients/edit/EditPatientIdentityDialog';
import { EditPatientInsuranceDialog } from '@/components/admin/patients/edit/EditPatientInsuranceDialog';
import { EditPatientClinicalDialog } from '@/components/admin/patients/edit/EditPatientClinicalDialog';
import { EditPatientNutritionSectionDialog } from '@/components/admin/patients/edit/EditPatientNutritionSectionDialog';
import { Loader2 } from 'lucide-react';

export interface PatientFullDossierCardsProps {
  readonly profile: PatientDoc;
  readonly age: number | null;
  readonly subscriptionSnapshot: SubscriptionExpirySnapshot;
  readonly clinicalFlags: PatientClinicalFlags;
  readonly layout?: 'grid' | 'stack';
  readonly defaultSubSection?: PatientDataSubSectionKey;
  readonly locale?: AdminUiLocale;
  readonly copy?: PatientProfileCopy;
  readonly proposedActions?: ProposedClinicalAction[];
  readonly assessments?: readonly PatientAssessmentLedgerEntry[];
  readonly isAssessmentsLoading?: boolean;
  readonly editCapabilities?: PatientEditCapabilities;
  readonly practitioners?: readonly ActivePractitionerOption[];
}

interface FieldRowProps {
  readonly label: string;
  readonly value: string | null | undefined;
  readonly fallback: string;
  readonly mono?: boolean;
  readonly dir?: 'ltr' | 'rtl';
}

function DossierFieldRow({ label, value, fallback, mono, dir }: FieldRowProps): React.ReactElement {
  const cleaned = (value ?? '').trim();
  const isPresent = cleaned.length > 0;

  return (
    <div className="rounded-xl bg-[#F9F8F6] border border-slate-100 px-3.5 py-2.5 space-y-0.5">
      <div className="text-[11px] font-semibold text-slate-500">{label}</div>
      <div
        dir={isPresent ? dir : undefined}
        className={`text-xs truncate ${
          isPresent
            ? `font-bold text-slate-900 ${mono ? 'font-mono' : ''}`
            : 'font-medium text-slate-400 italic'
        }`}
        title={isPresent ? cleaned : undefined}
      >
        {isPresent ? cleaned : fallback}
      </div>
    </div>
  );
}

function resolveSexDisplay(sex: string | null | undefined, copy: PatientProfileCopy): string | null {
  const normalized = (sex ?? '').trim().toLowerCase();
  if (normalized === 'male') return copy.header.sexLabels.male;
  if (normalized === 'female') return copy.header.sexLabels.female;
  if (normalized) return copy.header.sexLabels.other;
  return null;
}

type ActiveEditModal =
  | { readonly kind: 'identity' }
  | { readonly kind: 'insurance' }
  | { readonly kind: 'clinical' }
  | { readonly kind: 'nutrition'; readonly section: NutritionEditableSectionKey };

function CardEditButton({
  label,
  sectionTitle,
  testId,
  onClick,
}: {
  readonly label: string;
  readonly sectionTitle: string;
  readonly testId: string;
  readonly onClick: () => void;
}): React.ReactElement {
  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={`${label}: ${sectionTitle}`}
      onClick={onClick}
      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-white/90 hover:bg-[#1C3B2B] text-[#1C3B2B] hover:text-white border border-slate-200/90 hover:border-[#1C3B2B] text-[11px] font-bold transition-colors shadow-2xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1C3B2B]/30"
    >
      <Pencil className="w-3 h-3" />
      <span>{label}</span>
    </button>
  );
}

/**
 * Full Patient Data dossier organized into 2 instant child tabs operating on the same PatientDoc:
 * - "البيانات التعريفية" (Personal Information, Medical Insurance, Subscription & Family Account)
 * - "البيانات الطبية" (Clinical Background, Blood Group, Allergies, Medical History)
 * Each section renders inside a light-tinted, collapsible accordion card.
 */
export function PatientFullDossierCards({
  profile,
  age,
  subscriptionSnapshot,
  clinicalFlags,
  layout = 'grid',
  defaultSubSection = PATIENT_PROFILE_CONFIG.defaultDataSubSection,
  locale = 'ar',
  copy,
  proposedActions,
  assessments = [],
  isAssessmentsLoading = false,
  editCapabilities,
  practitioners = [],
}: PatientFullDossierCardsProps): React.ReactElement {
  const [activeSubTab, setActiveSubTab] = useState<PatientDataSubSectionKey>(defaultSubSection);
  const [activeEditModal, setActiveEditModal] = useState<ActiveEditModal | null>(null);
  const resolvedCopy = copy ?? getPatientProfileCopy(locale);
  const { dossier } = resolvedCopy;
  const editCopy = dossier.edit;
  const maritalDisplay = profile.marital_status
    ? editCopy.maritalStatuses[profile.marital_status] ?? profile.marital_status
    : null;
  const referralDisplay = profile.custom_referral_source
    ? editCopy.referralSources[profile.custom_referral_source] ?? profile.custom_referral_source
    : null;
  const sexDisplay = resolveSexDisplay(profile.sex, resolvedCopy);
  const ageDisplay = age !== null ? resolvedCopy.header.ageYears(age) : null;
  const dobDisplay = profile.dob ? formatDateDDMMYYYY(profile.dob) : null;
  const registrationDisplay = profile.creation ? formatDateDDMMYYYY(profile.creation) : null;
  const primaryPatientId = (profile.custom_primary_patient ?? '').trim();
  const gridContainerClass =
    layout === 'grid' ? 'grid grid-cols-1 lg:grid-cols-2 gap-5 items-start' : 'space-y-5';

  const parseSectionJson = <T,>(raw: unknown, fallback: T): T => {
    if (!raw) return fallback;
    if (typeof raw === 'object') return raw as T;
    try {
      return JSON.parse(String(raw)) as T;
    } catch {
      return fallback;
    }
  };

  const eating = parseSectionJson<Record<string, unknown>>(profile.custom_eating_behavior_json, {});
  const dietary = parseSectionJson<Record<string, unknown>>(profile.custom_dietary_preferences_json, {});
  const weight = parseSectionJson<Record<string, unknown>>(profile.custom_weight_history_json, {});
  const lifestyle = parseSectionJson<Record<string, unknown>>(profile.custom_lifestyle_activity_json, {});
  const family = parseSectionJson<Record<string, unknown>>(profile.custom_family_clinical_history_json, {});

  const pinnedFoodRecall: PinnedFoodRecallSnapshot | null = (() => {
    if (!profile.custom_pinned_food_recall_json) return null;
    try {
      const parsed =
        typeof profile.custom_pinned_food_recall_json === 'string'
          ? JSON.parse(profile.custom_pinned_food_recall_json)
          : profile.custom_pinned_food_recall_json;
      const res = PinnedFoodRecallSnapshotSchema.safeParse(parsed);
      return res.success ? res.data : null;
    } catch {
      return null;
    }
  })();

  const pinnedSymptoms: PinnedSymptomsSnapshot | null = (() => {
    if (!profile.custom_pinned_symptoms_json) return null;
    try {
      const parsed =
        typeof profile.custom_pinned_symptoms_json === 'string'
          ? JSON.parse(profile.custom_pinned_symptoms_json)
          : profile.custom_pinned_symptoms_json;
      const res = PinnedSymptomsSnapshotSchema.safeParse(parsed);
      return res.success ? res.data : null;
    } catch {
      return null;
    }
  })();

  const pinnedInBody: PinnedInBodySnapshot | null = (() => {
    if (!profile.custom_pinned_inbody_json) return null;
    try {
      const parsed =
        typeof profile.custom_pinned_inbody_json === 'string'
          ? JSON.parse(profile.custom_pinned_inbody_json)
          : profile.custom_pinned_inbody_json;
      const res = PinnedInBodySnapshotSchema.safeParse(parsed);
      return res.success ? res.data : null;
    } catch {
      return null;
    }
  })();

  const isEarlyHunger = Boolean(
    profile.custom_early_hunger_flag === 1 ||
    profile.custom_early_hunger_flag === true ||
    eating.earlyHunger === 'yes'
  );

  const computedActions = React.useMemo(() => {
    if (proposedActions) return proposedActions;
    const minimalProfile: PatientClinicalProfile = {
      patientId: profile.name,
      patientName: profile.patient_name || profile.name,
      medicalHistory: profile.medical_history,
      medications: profile.medication,
      allergies: profile.allergies,
      surgicalHistory: profile.surgical_history,
      tobaccoCurrentUse: profile.tobacco_current_use,
      occupation: profile.occupation,
      otherRiskFactors: profile.other_risk_factors,
      maritalStatus: profile.marital_status,
      clinicalConditionTags: (profile.custom_clinical_condition_tags || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      earlyHungerFlag: isEarlyHunger,
      targetWeightKg: profile.custom_target_weight_kg ?? null,
      eatingBehavior: eating as unknown as PatientEatingBehavior,
      dietaryPreferences: dietary as unknown as PatientDietaryPreferences,
      weightHistory: weight as unknown as PatientWeightHistory,
      lifestyleActivity: lifestyle as unknown as PatientLifestyleActivity,
      familyHistory: family as unknown as PatientFamilyClinicalHistory,
      extraFields: {},
    };
    return evaluateClinicalActions(
      minimalProfile,
      BASELINE_CLINICAL_ACTION_RULES as unknown as ClinicalActionRule[]
    );
  }, [profile, proposedActions, eating, dietary, weight, lifestyle, family, isEarlyHunger]);

  const clinicalActions = React.useMemo(
    () => filterActionsForSection(computedActions, 'clinical'),
    [computedActions]
  );
  const eatingActions = React.useMemo(
    () => filterActionsForSection(computedActions, 'eatingBehavior'),
    [computedActions]
  );
  const dietaryActions = React.useMemo(
    () => filterActionsForSection(computedActions, 'dietaryPreferences'),
    [computedActions]
  );
  const weightActions = React.useMemo(
    () => filterActionsForSection(computedActions, 'weightHistory'),
    [computedActions]
  );
  const lifestyleActions = React.useMemo(
    () => filterActionsForSection(computedActions, 'lifestyleActivity'),
    [computedActions]
  );
  const familyActions = React.useMemo(
    () => filterActionsForSection(computedActions, 'familyHistory'),
    [computedActions]
  );

  const nutritionCopy = dossier.nutritionProfile;

  return (
    <div className="space-y-4">
      {/* Instant 2-Child-Tab Switcher (البيانات التعريفية | البيانات الطبية) */}
      <div
        role="tablist"
        aria-label={dossier.childTabs.ariaLabel}
        className="inline-flex items-center gap-1.5 p-1 bg-slate-100/90 border border-slate-200/90 rounded-xl"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'identity'}
          onClick={() => setActiveSubTab('identity')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
            activeSubTab === 'identity'
              ? 'bg-white text-[#1C3B2B] shadow-xs ring-1 ring-emerald-200/80'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <IdCard
            className={`w-3.5 h-3.5 ${
              activeSubTab === 'identity' ? 'text-emerald-700' : 'text-slate-400'
            }`}
          />
          <span>{dossier.childTabs.identity}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'medical'}
          onClick={() => setActiveSubTab('medical')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
            activeSubTab === 'medical'
              ? 'bg-white text-rose-900 shadow-xs ring-1 ring-rose-200/80'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Stethoscope
            className={`w-3.5 h-3.5 ${
              activeSubTab === 'medical' ? 'text-rose-600' : 'text-slate-400'
            }`}
          />
          <span>{dossier.childTabs.medical}</span>
          {clinicalFlags.hasAllergies && (
            <span
              className="w-2 h-2 rounded-full bg-rose-500 shrink-0"
              title={resolvedCopy.kpis.allergyFlagged}
            />
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'food_recall'}
          onClick={() => setActiveSubTab('food_recall')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
            activeSubTab === 'food_recall'
              ? 'bg-white text-emerald-900 shadow-xs ring-1 ring-emerald-200/80'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <UtensilsCrossed
            className={`w-3.5 h-3.5 ${
              activeSubTab === 'food_recall' ? 'text-emerald-700' : 'text-slate-400'
            }`}
          />
          <span>{dossier.childTabs.foodRecall}</span>
          {pinnedFoodRecall && (
            <span
              className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"
              title={locale === 'ar' ? 'يوجد استدعاء غذائي مثبت' : 'Has pinned food recall'}
            />
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'symptoms'}
          onClick={() => setActiveSubTab('symptoms')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
            activeSubTab === 'symptoms'
              ? 'bg-white text-rose-900 shadow-xs ring-1 ring-rose-200/80'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Activity
            className={`w-3.5 h-3.5 ${
              activeSubTab === 'symptoms' ? 'text-rose-600' : 'text-slate-400'
            }`}
          />
          <span>{dossier.childTabs.symptoms}</span>
          {pinnedSymptoms && (
            <span
              className="w-2 h-2 rounded-full bg-rose-500 shrink-0"
              title={locale === 'ar' ? 'يوجد تقييم أعراض مثبت' : 'Has pinned symptoms'}
            />
          )}
        </button>
      </div>

      {/* Child Tab 1: البيانات التعريفية (Non-Medical Data) */}
      {activeSubTab === 'identity' && (
        <div className={gridContainerClass}>
          {/* 1. البيانات الشخصية */}
          <PatientDossierSectionCard
            title={dossier.personal.title}
            subtitle={dossier.personal.subtitle}
            icon={<UserRound className="w-4 h-4" />}
            tone="emerald"
            collapseLabel={dossier.accordion.collapseLabel}
            expandLabel={dossier.accordion.expandLabel}
            headerActions={
              editCapabilities?.canEditIdentity ? (
                <CardEditButton
                  label={editCopy.editButton}
                  sectionTitle={dossier.personal.title}
                  testId="edit-identity-btn"
                  onClick={() => setActiveEditModal({ kind: 'identity' })}
                />
              ) : undefined
            }
          >
            <div className="grid grid-cols-2 gap-2.5">
              <DossierFieldRow
                label={resolvedCopy.header.contactBar.phone}
                value={profile.mobile}
                fallback={dossier.notRecorded}
                mono
                dir="ltr"
              />
              <DossierFieldRow
                label={resolvedCopy.header.contactBar.email}
                value={profile.email}
                fallback={dossier.notRecorded}
                dir="ltr"
              />
              <DossierFieldRow
                label={dossier.personal.dobLabel}
                value={dobDisplay}
                fallback={dossier.notRecorded}
                mono
              />
              <DossierFieldRow
                label={dossier.personal.ageLabel}
                value={ageDisplay}
                fallback={dossier.notRecorded}
              />
              <DossierFieldRow
                label={dossier.personal.sexLabel}
                value={sexDisplay}
                fallback={dossier.notRecorded}
              />
              <DossierFieldRow
                label={dossier.personal.countryLabel}
                value={profile.country}
                fallback={dossier.notRecorded}
              />
              <DossierFieldRow
                label={dossier.personal.maritalStatusLabel}
                value={maritalDisplay}
                fallback={dossier.notRecorded}
              />
              <DossierFieldRow
                label={dossier.personal.occupationLabel}
                value={profile.occupation}
                fallback={dossier.notRecorded}
              />
              <DossierFieldRow
                label={dossier.personal.employerLabel}
                value={profile.custom_job_company}
                fallback={dossier.notRecorded}
              />
              <DossierFieldRow
                label={dossier.personal.referralSourceLabel}
                value={referralDisplay}
                fallback={dossier.notRecorded}
              />
              <DossierFieldRow
                label={dossier.personal.workflowStateLabel}
                value={profile.workflow_state}
                fallback={dossier.notRecorded}
              />
              <DossierFieldRow
                label={dossier.personal.registeredAtLabel}
                value={registrationDisplay}
                fallback={dossier.notRecorded}
                mono
              />
            </div>
          </PatientDossierSectionCard>

          {/* Right Column Stack: التأمين الطبي + الاشتراك وحساب العائلة */}
          <div className="space-y-5">
            <PatientDossierSectionCard
              title={dossier.insurance.title}
              subtitle={dossier.insurance.subtitle}
              icon={<ShieldCheck className="w-4 h-4" />}
              tone="teal"
              collapseLabel={dossier.accordion.collapseLabel}
              expandLabel={dossier.accordion.expandLabel}
              headerActions={
                editCapabilities?.canEditInsurance ? (
                  <CardEditButton
                    label={editCopy.editButton}
                    sectionTitle={dossier.insurance.title}
                    testId="edit-insurance-btn"
                    onClick={() => setActiveEditModal({ kind: 'insurance' })}
                  />
                ) : undefined
              }
              badge={
                <Badge
                  variant="outline"
                  className={
                    clinicalFlags.hasInsurance
                      ? 'bg-white text-teal-800 border-teal-300 text-[11px] font-bold'
                      : 'bg-white/90 text-slate-600 border-slate-200 text-[11px] font-semibold'
                  }
                >
                  {clinicalFlags.hasInsurance
                    ? dossier.insurance.insuredBadge
                    : dossier.insurance.selfPayBadge}
                </Badge>
              }
            >
              {clinicalFlags.hasInsurance ? (
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="col-span-2">
                    <DossierFieldRow
                      label={dossier.insurance.companyLabel}
                      value={profile.custom_insurance_company}
                      fallback={dossier.notRecorded}
                    />
                  </div>
                  <DossierFieldRow
                    label={dossier.insurance.planLabel}
                    value={profile.custom_insurance_plan}
                    fallback={dossier.notRecorded}
                  />
                  <DossierFieldRow
                    label={dossier.insurance.policyNoLabel}
                    value={profile.custom_insurance_policy_no}
                    fallback={dossier.notRecorded}
                    mono
                  />
                  <DossierFieldRow
                    label={dossier.insurance.codeLabel}
                    value={profile.custom_insurance_code}
                    fallback={dossier.notRecorded}
                    mono
                  />
                  <DossierFieldRow
                    label={dossier.insurance.expiryLabel}
                    value={
                      profile.custom_insurance_expiry
                        ? formatDateDDMMYYYY(profile.custom_insurance_expiry)
                        : null
                    }
                    fallback={dossier.notRecorded}
                    mono
                  />
                </div>
              ) : (
                <div className="rounded-xl bg-[#F9F8F6] border border-dashed border-slate-200 p-4 text-center space-y-1">
                  <div className="text-xs font-bold text-slate-700">
                    {dossier.insurance.selfPayEmptyTitle}
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    {dossier.insurance.selfPayEmptyDescription}
                  </p>
                </div>
              )}
            </PatientDossierSectionCard>

            <PatientDossierSectionCard
              title={dossier.billingAndFamily.title}
              subtitle={dossier.billingAndFamily.subtitle}
              icon={<Users className="w-4 h-4" />}
              tone="amber"
              collapseLabel={dossier.accordion.collapseLabel}
              expandLabel={dossier.accordion.expandLabel}
            >
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <DossierFieldRow
                    label={dossier.billingAndFamily.customerAccountLabel}
                    value={profile.customer}
                    fallback={dossier.notRecorded}
                    mono
                  />
                  <div className="rounded-xl bg-[#F9F8F6] border border-slate-100 px-3.5 py-2.5 space-y-1">
                    <div className="text-[11px] font-semibold text-slate-500">
                      {dossier.billingAndFamily.subscriptionTierLabel}
                    </div>
                    <div>
                      <SubscriptionStatusBadge
                        tier={subscriptionSnapshot.tier}
                        status={subscriptionSnapshot.isExpired ? 'expired' : undefined}
                        daysRemaining={subscriptionSnapshot.daysRemaining ?? undefined}
                        isExpiringSoon={subscriptionSnapshot.isExpiringSoon}
                        size="sm"
                        locale={locale}
                      />
                    </div>
                  </div>
                  <DossierFieldRow
                    label={dossier.billingAndFamily.subscriptionExpiryLabel}
                    value={
                      subscriptionSnapshot.expiresAt
                        ? formatDateDDMMYYYY(subscriptionSnapshot.expiresAt)
                        : null
                    }
                    fallback={dossier.notRecorded}
                    mono
                  />
                  <DossierFieldRow
                    label={dossier.billingAndFamily.familyRoleLabel}
                    value={profile.custom_family_role}
                    fallback={dossier.notRecorded}
                  />
                </div>

                {primaryPatientId && (
                  <div className="rounded-xl bg-emerald-50/60 border border-emerald-200/80 px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-emerald-800">
                        {dossier.billingAndFamily.primaryPatientLabel}
                      </div>
                      <div className="text-xs font-mono font-bold text-emerald-950 truncate">
                        {primaryPatientId}
                      </div>
                    </div>
                    <Link
                      href={DIAGNOSTICS_CONFIG.routes.patientBase(primaryPatientId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1C3B2B] hover:bg-[#12251B] text-white text-[11px] font-bold transition shrink-0"
                    >
                      <span>{dossier.billingAndFamily.openPrimaryPatientLabel}</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                )}
              </div>
            </PatientDossierSectionCard>
          </div>
        </div>
      )}

      {/* Child Tab 2: البيانات الطبية (Medical Data) */}
      {activeSubTab === 'medical' && (
        <div className="space-y-5">
          {/* Live Clinical Guidance & Proposed Actions Panel */}
          <PatientClinicalGuidancePanel actions={computedActions} locale={locale} />

          <div className={gridContainerClass}>
            {/* 1. السجل الطبي والإكلينيكي العام */}
          <PatientDossierSectionCard
            title={dossier.clinical.title}
            subtitle={dossier.clinical.subtitle}
            icon={<HeartPulse className="w-4 h-4" />}
            tone="rose"
            collapseLabel={dossier.accordion.collapseLabel}
            expandLabel={dossier.accordion.expandLabel}
            headerActions={
              editCapabilities?.canEditClinical ? (
                <CardEditButton
                  label={editCopy.editButton}
                  sectionTitle={dossier.clinical.title}
                  testId="edit-clinical-btn"
                  onClick={() => setActiveEditModal({ kind: 'clinical' })}
                />
              ) : undefined
            }
            actionsColumn={
              <SectionProposedActionsColumn
                actions={clinicalActions}
                locale={locale}
                copy={dossier.sectionActions}
              />
            }
          >
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <DossierFieldRow
                      label={dossier.clinical.primaryPractitionerLabel}
                      value={profile.primary_healthcare_practitioner}
                      fallback={dossier.notRecorded}
                    />
                    <DossierFieldRow
                      label={dossier.personal.bloodGroupLabel}
                      value={profile.blood_group}
                      fallback={dossier.notRecorded}
                      mono
                    />
                    <DossierFieldRow
                      label={nutritionCopy.tagsAndGoals.targetWeightLabel}
                      value={
                        profile.custom_target_weight_kg
                          ? `${profile.custom_target_weight_kg} kg`
                          : null
                      }
                      fallback={nutritionCopy.tagsAndGoals.notSet}
                      mono
                    />
                    <DossierFieldRow
                      label={nutritionCopy.tagsAndGoals.conditionTagsLabel}
                      value={profile.custom_clinical_condition_tags}
                      fallback={nutritionCopy.tagsAndGoals.notSet}
                    />
                  </div>

                  <div
                    className={`rounded-xl border px-4 py-3.5 space-y-1 ${
                      clinicalFlags.hasAllergies
                        ? 'bg-rose-50/80 border-rose-200'
                        : 'bg-[#F9F8F6] border-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-bold">
                      {clinicalFlags.hasAllergies && (
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                      )}
                      <span
                        className={clinicalFlags.hasAllergies ? 'text-rose-800' : 'text-slate-500'}
                      >
                        {dossier.clinical.allergiesLabel}
                      </span>
                    </div>
                    <p
                      className={`text-xs leading-relaxed whitespace-pre-wrap ${
                        clinicalFlags.hasAllergies
                          ? 'font-bold text-rose-950'
                          : 'text-slate-400 italic'
                      }`}
                    >
                      {clinicalFlags.allergiesText ?? dossier.clinical.noAllergiesRecorded}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#F9F8F6] border border-slate-100 px-4 py-3.5 space-y-1">
                    <div className="text-[11px] font-semibold text-slate-500">
                      {dossier.clinical.medicalHistoryLabel}
                    </div>
                    <p
                      className={`text-xs leading-relaxed whitespace-pre-wrap ${
                        clinicalFlags.hasMedicalHistory
                          ? 'font-medium text-slate-800'
                          : 'text-slate-400 italic'
                      }`}
                    >
                      {clinicalFlags.medicalHistoryText ?? dossier.clinical.noMedicalHistoryRecorded}
                    </p>
                  </div>

                  {profile.medication && (
                    <div className="rounded-xl bg-[#F9F8F6] border border-slate-100 px-4 py-3.5 space-y-1">
                      <div className="text-[11px] font-semibold text-slate-500">
                        {dossier.clinical.medicationsLabel}
                      </div>
                      <p className="text-xs leading-relaxed whitespace-pre-wrap font-medium text-slate-800">
                        {profile.medication}
                      </p>
                    </div>
                  )}

                  {profile.surgical_history && (
                    <div className="rounded-xl bg-[#F9F8F6] border border-slate-100 px-4 py-3.5 space-y-1">
                      <div className="text-[11px] font-semibold text-slate-500">
                        {dossier.clinical.surgicalHistoryLabel}
                      </div>
                      <p className="text-xs leading-relaxed whitespace-pre-wrap font-medium text-slate-800">
                        {profile.surgical_history}
                      </p>
                    </div>
                  )}

                  {profile.tobacco_current_use && (
                    <DossierFieldRow
                      label={dossier.clinical.smokingLabel}
                      value={profile.tobacco_current_use}
                      fallback={dossier.notRecorded}
                    />
                  )}

                  {profile.other_risk_factors && (
                    <div className="rounded-xl bg-[#F9F8F6] border border-slate-100 px-4 py-3.5 space-y-1">
                      <div className="text-[11px] font-semibold text-slate-500">
                        {dossier.clinical.otherRiskFactorsLabel}
                      </div>
                      <p className="text-xs leading-relaxed whitespace-pre-wrap font-medium text-slate-800">
                        {profile.other_risk_factors}
                      </p>
                    </div>
                  )}
                </div>
              </PatientDossierSectionCard>

          {/* 2. سلوكيات ونمط تناول الطعام */}
          <PatientDossierSectionCard
            title={nutritionCopy.eatingBehavior.title}
            subtitle={nutritionCopy.eatingBehavior.subtitle}
            icon={<UtensilsCrossed className="w-4 h-4" />}
            tone="amber"
            collapseLabel={dossier.accordion.collapseLabel}
            expandLabel={dossier.accordion.expandLabel}
            headerActions={
              editCapabilities?.canEditClinical ? (
                <CardEditButton
                  label={editCopy.editButton}
                  sectionTitle={nutritionCopy.eatingBehavior.title}
                  testId="edit-nutrition-eatingBehavior-btn"
                  onClick={() =>
                    setActiveEditModal({ kind: 'nutrition', section: 'eatingBehavior' })
                  }
                />
              ) : undefined
            }
            actionsColumn={
              <SectionProposedActionsColumn
                actions={eatingActions}
                locale={locale}
                copy={dossier.sectionActions}
              />
            }
          >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <DossierFieldRow
                    label={nutritionCopy.eatingBehavior.earlyHungerLabel}
                    value={
                      isEarlyHunger
                        ? nutritionCopy.eatingBehavior.earlyHungerYes
                        : eating.earlyHunger === 'no'
                        ? nutritionCopy.eatingBehavior.earlyHungerNo
                        : null
                    }
                    fallback={nutritionCopy.eatingBehavior.earlyHungerUnknown}
                  />
                  <DossierFieldRow
                    label={nutritionCopy.eatingBehavior.mealsPerDayLabel}
                    value={eating.mealsPerDay ? String(eating.mealsPerDay) : null}
                    fallback={dossier.notRecorded}
                    mono
                  />
                  <DossierFieldRow
                    label={nutritionCopy.eatingBehavior.waterLitersLabel}
                    value={eating.waterLitersPerDay ? String(eating.waterLitersPerDay) : null}
                    fallback={dossier.notRecorded}
                    mono
                  />
                  <DossierFieldRow
                    label={nutritionCopy.eatingBehavior.caffeineCupsLabel}
                    value={
                      eating.caffeineCupsPerDay !== undefined &&
                      eating.caffeineCupsPerDay !== null
                        ? String(eating.caffeineCupsPerDay)
                        : null
                    }
                    fallback={dossier.notRecorded}
                    mono
                  />
                  <DossierFieldRow
                    label={nutritionCopy.eatingBehavior.fastFoodFrequencyLabel}
                    value={eating.fastFoodFrequency ? String(eating.fastFoodFrequency) : null}
                    fallback={dossier.notRecorded}
                  />
                  <DossierFieldRow
                    label={nutritionCopy.eatingBehavior.sodaFrequencyLabel}
                    value={eating.sodaFrequency ? String(eating.sodaFrequency) : null}
                    fallback={dossier.notRecorded}
                  />
                  <DossierFieldRow
                    label={nutritionCopy.eatingBehavior.sweetsOrSavoryLabel}
                    value={
                      eating.sweetsOrSavory === 'sweets'
                        ? nutritionCopy.eatingBehavior.sweets
                        : eating.sweetsOrSavory === 'savory'
                        ? nutritionCopy.eatingBehavior.savory
                        : eating.sweetsOrSavory === 'both'
                        ? nutritionCopy.eatingBehavior.both
                        : eating.sweetsOrSavory === 'none'
                        ? nutritionCopy.eatingBehavior.none
                        : eating.sweetsOrSavory
                        ? String(eating.sweetsOrSavory)
                        : null
                    }
                    fallback={dossier.notRecorded}
                  />
                  <div className="sm:col-span-2">
                    <DossierFieldRow
                      label={nutritionCopy.eatingBehavior.emotionalEatingLabel}
                      value={eating.emotionalEating ? String(eating.emotionalEating) : null}
                      fallback={dossier.notRecorded}
                    />
                  </div>
                  {Boolean(eating.appetiteType) && (
                    <DossierFieldRow
                      label={nutritionCopy.eatingBehavior.appetiteTypeLabel}
                      value={String(eating.appetiteType)}
                      fallback={dossier.notRecorded}
                    />
                  )}
                  {Boolean(eating.earlyHungerNotes) && (
                    <div className="sm:col-span-2">
                      <DossierFieldRow
                        label={nutritionCopy.eatingBehavior.earlyHungerNotesLabel}
                        value={String(eating.earlyHungerNotes)}
                        fallback={dossier.notRecorded}
                      />
                    </div>
                  )}
                </div>
              </PatientDossierSectionCard>

          {/* 3. التفضيلات والرغبات الغذائية */}
          <PatientDossierSectionCard
            title={nutritionCopy.dietaryPreferences.title}
            subtitle={nutritionCopy.dietaryPreferences.subtitle}
            icon={<Apple className="w-4 h-4" />}
            tone="teal"
            collapseLabel={dossier.accordion.collapseLabel}
            expandLabel={dossier.accordion.expandLabel}
            headerActions={
              editCapabilities?.canEditClinical ? (
                <CardEditButton
                  label={editCopy.editButton}
                  sectionTitle={nutritionCopy.dietaryPreferences.title}
                  testId="edit-nutrition-dietaryPreferences-btn"
                  onClick={() =>
                    setActiveEditModal({ kind: 'nutrition', section: 'dietaryPreferences' })
                  }
                />
              ) : undefined
            }
            actionsColumn={
              <SectionProposedActionsColumn
                actions={dietaryActions}
                locale={locale}
                copy={dossier.sectionActions}
              />
            }
          >
            <div className="space-y-2.5">
              <DossierFieldRow
                label={nutritionCopy.dietaryPreferences.breadlessFeasibleLabel}
                value={
                  Array.isArray(dietary.breadlessMealsFeasible)
                    ? (dietary.breadlessMealsFeasible as string[]).join(', ')
                    : dietary.breadlessMealsFeasible
                    ? String(dietary.breadlessMealsFeasible)
                    : null
                }
                fallback={dossier.notRecorded}
              />
              <DossierFieldRow
                label={nutritionCopy.dietaryPreferences.breadlessRoutineLabel}
                value={
                  dietary.breadlessMealRoutine ? String(dietary.breadlessMealRoutine) : null
                }
                fallback={dossier.notRecorded}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <DossierFieldRow
                  label={nutritionCopy.dietaryPreferences.favoriteVegetablesLabel}
                  value={
                    dietary.favoriteVegetables ? String(dietary.favoriteVegetables) : null
                  }
                  fallback={dossier.notRecorded}
                />
                <DossierFieldRow
                  label={nutritionCopy.dietaryPreferences.favoriteProteinsLabel}
                  value={dietary.favoriteProteins ? String(dietary.favoriteProteins) : null}
                  fallback={dossier.notRecorded}
                />
                <DossierFieldRow
                  label={nutritionCopy.dietaryPreferences.favoriteDairyLabel}
                  value={dietary.favoriteDairy ? String(dietary.favoriteDairy) : null}
                  fallback={dossier.notRecorded}
                />
                <DossierFieldRow
                  label={nutritionCopy.dietaryPreferences.dislikedFoodsLabel}
                  value={dietary.dislikedFoods ? String(dietary.dislikedFoods) : null}
                  fallback={dossier.notRecorded}
                />
                {Boolean(dietary.favoriteDrinks) && (
                  <DossierFieldRow
                    label={nutritionCopy.dietaryPreferences.favoriteDrinksLabel}
                    value={String(dietary.favoriteDrinks)}
                    fallback={dossier.notRecorded}
                  />
                )}
                {Boolean(dietary.sweetsCravings) && (
                  <DossierFieldRow
                    label={nutritionCopy.dietaryPreferences.sweetsCravingsLabel}
                    value={String(dietary.sweetsCravings)}
                    fallback={dossier.notRecorded}
                  />
                )}
              </div>
            </div>
          </PatientDossierSectionCard>

          {/* 3.5. فحص InBody المرجعي المثبت */}
          <PatientPinnedInBodyCard
            patientId={profile.name}
            pinnedSnapshot={pinnedInBody}
            locale={locale}
            onNavigateToInBody={() => {
              const url = new URL(window.location.href);
              url.searchParams.set('section', 'inbody');
              window.location.href = url.toString();
            }}
          />

          {/* 4. تاريخ وتجارب الدايت والوزن */}
          <PatientDossierSectionCard
            title={nutritionCopy.weightHistory.title}
            subtitle={nutritionCopy.weightHistory.subtitle}
            icon={<Scale className="w-4 h-4" />}
            tone="emerald"
            collapseLabel={dossier.accordion.collapseLabel}
            expandLabel={dossier.accordion.expandLabel}
            headerActions={
              editCapabilities?.canEditClinical ? (
                <CardEditButton
                  label={editCopy.editButton}
                  sectionTitle={nutritionCopy.weightHistory.title}
                  testId="edit-nutrition-weightHistory-btn"
                  onClick={() =>
                    setActiveEditModal({ kind: 'nutrition', section: 'weightHistory' })
                  }
                />
              ) : undefined
            }
            actionsColumn={
              <SectionProposedActionsColumn
                actions={weightActions}
                locale={locale}
                copy={dossier.sectionActions}
              />
            }
          >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <DossierFieldRow
                    label={nutritionCopy.weightHistory.childhoodTrendLabel}
                    value={
                      weight.childhoodWeightTrend ? String(weight.childhoodWeightTrend) : null
                    }
                    fallback={dossier.notRecorded}
                  />
                  <DossierFieldRow
                    label={nutritionCopy.weightHistory.lastYearWeightLabel}
                    value={weight.lastYearWeightKg ? `${weight.lastYearWeightKg} kg` : null}
                    fallback={dossier.notRecorded}
                    mono
                  />
                  <DossierFieldRow
                    label={nutritionCopy.weightHistory.highestWeightLabel}
                    value={weight.highestWeightKg ? `${weight.highestWeightKg} kg` : null}
                    fallback={dossier.notRecorded}
                    mono
                  />
                  <DossierFieldRow
                    label={nutritionCopy.weightHistory.lowestWeightLabel}
                    value={weight.lowestWeightKg ? `${weight.lowestWeightKg} kg` : null}
                    fallback={dossier.notRecorded}
                    mono
                  />
                  <DossierFieldRow
                    label={nutritionCopy.weightHistory.previousAttemptsLabel}
                    value={
                      weight.previousDietAttemptsCount !== undefined &&
                      weight.previousDietAttemptsCount !== null
                        ? String(weight.previousDietAttemptsCount)
                        : null
                    }
                    fallback={dossier.notRecorded}
                    mono
                  />
                  <DossierFieldRow
                    label={nutritionCopy.weightHistory.weightLostLabel}
                    value={
                      weight.previousDietWeightLostKg
                        ? `${weight.previousDietWeightLostKg} kg`
                        : null
                    }
                    fallback={dossier.notRecorded}
                    mono
                  />
                  <div className="sm:col-span-2">
                    <DossierFieldRow
                      label={nutritionCopy.weightHistory.dietMethodLabel}
                      value={weight.previousDietMethod ? String(weight.previousDietMethod) : null}
                      fallback={dossier.notRecorded}
                    />
                  </div>
                  {Boolean(weight.weightGainOnset) && (
                    <DossierFieldRow
                      label={nutritionCopy.weightHistory.weightGainOnsetLabel}
                      value={String(weight.weightGainOnset)}
                      fallback={dossier.notRecorded}
                    />
                  )}
                  {Boolean(weight.previousDietDuration) && (
                    <DossierFieldRow
                      label={nutritionCopy.weightHistory.previousDietDurationLabel}
                      value={String(weight.previousDietDuration)}
                      fallback={dossier.notRecorded}
                    />
                  )}
                </div>
              </PatientDossierSectionCard>

          {/* 5. النشاط البدني ونمط الحياة */}
          <PatientDossierSectionCard
            title={nutritionCopy.lifestyleActivity.title}
            subtitle={nutritionCopy.lifestyleActivity.subtitle}
            icon={<Activity className="w-4 h-4" />}
            tone="teal"
            collapseLabel={dossier.accordion.collapseLabel}
            expandLabel={dossier.accordion.expandLabel}
            headerActions={
              editCapabilities?.canEditClinical ? (
                <CardEditButton
                  label={editCopy.editButton}
                  sectionTitle={nutritionCopy.lifestyleActivity.title}
                  testId="edit-nutrition-lifestyleActivity-btn"
                  onClick={() =>
                    setActiveEditModal({ kind: 'nutrition', section: 'lifestyleActivity' })
                  }
                />
              ) : undefined
            }
            actionsColumn={
              <SectionProposedActionsColumn
                actions={lifestyleActions}
                locale={locale}
                copy={dossier.sectionActions}
              />
            }
          >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <DossierFieldRow
                    label={nutritionCopy.lifestyleActivity.dailyActivityLabel}
                    value={
                      lifestyle.dailyActivityLevel ? String(lifestyle.dailyActivityLevel) : null
                    }
                    fallback={dossier.notRecorded}
                  />
                  <DossierFieldRow
                    label={nutritionCopy.lifestyleActivity.exercisesRegularlyLabel}
                    value={
                      lifestyle.exercisesRegularly !== undefined &&
                      lifestyle.exercisesRegularly !== null
                        ? lifestyle.exercisesRegularly
                          ? nutritionCopy.tagsAndGoals.yes
                          : nutritionCopy.tagsAndGoals.no
                        : null
                    }
                    fallback={dossier.notRecorded}
                  />
                  <DossierFieldRow
                    label={nutritionCopy.lifestyleActivity.exerciseFrequencyLabel}
                    value={
                      lifestyle.exerciseFrequencyPerWeek !== undefined &&
                      lifestyle.exerciseFrequencyPerWeek !== null
                        ? String(lifestyle.exerciseFrequencyPerWeek)
                        : null
                    }
                    fallback={dossier.notRecorded}
                    mono
                  />
                  <DossierFieldRow
                    label={nutritionCopy.lifestyleActivity.workNatureLabel}
                    value={lifestyle.workNature ? String(lifestyle.workNature) : null}
                    fallback={dossier.notRecorded}
                  />
                  <DossierFieldRow
                    label={nutritionCopy.lifestyleActivity.sleepIssuesLabel}
                    value={
                      lifestyle.sleepQualityIssues ? String(lifestyle.sleepQualityIssues) : null
                    }
                    fallback={dossier.notRecorded}
                  />
                  <DossierFieldRow
                    label={nutritionCopy.lifestyleActivity.stressIssuesLabel}
                    value={
                      lifestyle.severeStressOrDepression
                        ? String(lifestyle.severeStressOrDepression)
                        : null
                    }
                    fallback={dossier.notRecorded}
                  />
                </div>
              </PatientDossierSectionCard>

          {/* 6. التاريخ العائلي والأمراض الوراثية */}
          <PatientDossierSectionCard
            title={nutritionCopy.familyHistory.title}
            subtitle={nutritionCopy.familyHistory.subtitle}
            icon={<Users className="w-4 h-4" />}
            tone="amber"
            collapseLabel={dossier.accordion.collapseLabel}
            expandLabel={dossier.accordion.expandLabel}
            headerActions={
              editCapabilities?.canEditClinical ? (
                <CardEditButton
                  label={editCopy.editButton}
                  sectionTitle={nutritionCopy.familyHistory.title}
                  testId="edit-nutrition-familyHistory-btn"
                  onClick={() =>
                    setActiveEditModal({ kind: 'nutrition', section: 'familyHistory' })
                  }
                />
              ) : undefined
            }
            actionsColumn={
              <SectionProposedActionsColumn
                actions={familyActions}
                locale={locale}
                copy={dossier.sectionActions}
              />
            }
          >
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <DossierFieldRow
                  label={nutritionCopy.familyHistory.hasChronicDiseasesLabel}
                  value={
                    family.familyHasChronicDiseases !== undefined &&
                    family.familyHasChronicDiseases !== null
                      ? family.familyHasChronicDiseases
                        ? nutritionCopy.tagsAndGoals.yes
                        : nutritionCopy.tagsAndGoals.no
                      : null
                  }
                  fallback={dossier.notRecorded}
                />
                <DossierFieldRow
                  label={nutritionCopy.familyHistory.familyWeightTrendLabel}
                  value={family.familyWeightTrend ? String(family.familyWeightTrend) : null}
                  fallback={dossier.notRecorded}
                />
              </div>
              <DossierFieldRow
                label={nutritionCopy.familyHistory.diseaseNatureLabel}
                value={family.familyDiseaseNature ? String(family.familyDiseaseNature) : null}
                fallback={dossier.notRecorded}
              />
              {family.familyAverageWeightKg !== undefined &&
                family.familyAverageWeightKg !== null &&
                family.familyAverageWeightKg !== '' && (
                  <DossierFieldRow
                    label={nutritionCopy.familyHistory.familyAverageWeightLabel}
                    value={`${family.familyAverageWeightKg} kg`}
                    fallback={dossier.notRecorded}
                    mono
                  />
                )}
            </div>
          </PatientDossierSectionCard>
        </div>
      </div>
      )}

      {/* Child Tab 3: تذكر الوجبات (Food Recall) */}
      {activeSubTab === 'food_recall' && (
        <div className="space-y-6">
          {/* Upper Half: Pinned Food Recall Summary Card */}
          <PatientPinnedFoodRecallCard
            patientId={profile.name}
            pinnedSnapshot={pinnedFoodRecall}
            locale={locale}
          />

          {/* Lower Half: Submitted Food Recalls Ledger */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <UtensilsCrossed className="w-4 h-4 text-[#1C3B2B]" />
              <span>{locale === 'ar' ? 'الاستمارات المسجلة لاستدعاء الوجبات' : 'Submitted Food Recalls Ledger'}</span>
            </h3>
            {isAssessmentsLoading && (!assessments || assessments.length === 0) ? (
              <div className="rounded-xl border border-slate-200 p-8 flex items-center justify-center text-xs text-slate-500 gap-2 bg-white">
                <Loader2 className="w-4 h-4 animate-spin text-[#1C3B2B]" />
                <span>{locale === 'ar' ? 'جاري تحميل سجلات الاستدعاء...' : 'Loading food recalls...'}</span>
              </div>
            ) : (
              <PatientFoodRecallsView
                recalls={(assessments || []).filter(
                  (a) => a.assessmentType === 'food_recall' || a.formId === 'nutrishift-food-recall-72h'
                )}
                patientId={profile.name}
                patientName={profile.patient_name || profile.name}
                pinnedAssessmentId={pinnedFoodRecall?.assessmentId}
                locale={locale}
              />
            )}
          </div>
        </div>
      )}

      {/* Child Tab 4: تقييم الأعراض (Symptoms Assessment) */}
      {activeSubTab === 'symptoms' && (
        <div className="space-y-6">
          {/* Upper Half: Pinned Symptoms Assessment Summary Card */}
          <PatientPinnedSymptomsCard
            patientId={profile.name}
            pinnedSnapshot={pinnedSymptoms}
            locale={locale}
          />

          {/* Lower Half: Submitted Symptoms Forms Ledger */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Activity className="w-4 h-4 text-rose-600" />
              <span>{locale === 'ar' ? 'الاستمارات المسجلة لتقييم الأعراض' : 'Submitted Symptoms Forms Ledger'}</span>
            </h3>
            {isAssessmentsLoading && (!assessments || assessments.length === 0) ? (
              <div className="rounded-xl border border-slate-200 p-8 flex items-center justify-center text-xs text-slate-500 gap-2 bg-white">
                <Loader2 className="w-4 h-4 animate-spin text-rose-600" />
                <span>{locale === 'ar' ? 'جاري تحميل استمارات الأعراض...' : 'Loading symptoms forms...'}</span>
              </div>
            ) : (
              <PatientSymptomsView
                symptomsAssessments={(assessments || []).filter(
                  (a) => a.formId === '3-symptoms-complain-form' || a.assessmentType === 'symptoms'
                )}
                patientId={profile.name}
                patientName={profile.patient_name || profile.name}
                pinnedAssessmentId={pinnedSymptoms?.assessmentId}
                locale={locale}
              />
            )}
          </div>
        </div>
      )}

      {activeEditModal?.kind === 'identity' && (
        <EditPatientIdentityDialog
          open
          onOpenChange={(open) => {
            if (!open) setActiveEditModal(null);
          }}
          profile={profile}
          canManageStatus={Boolean(editCapabilities?.canManageStatus)}
          locale={locale}
        />
      )}

      {activeEditModal?.kind === 'insurance' && (
        <EditPatientInsuranceDialog
          open
          onOpenChange={(open) => {
            if (!open) setActiveEditModal(null);
          }}
          profile={profile}
          locale={locale}
        />
      )}

      {activeEditModal?.kind === 'clinical' && (
        <EditPatientClinicalDialog
          open
          onOpenChange={(open) => {
            if (!open) setActiveEditModal(null);
          }}
          profile={profile}
          practitioners={practitioners}
          locale={locale}
        />
      )}

      {activeEditModal?.kind === 'nutrition' && (
        <EditPatientNutritionSectionDialog
          open
          onOpenChange={(open) => {
            if (!open) setActiveEditModal(null);
          }}
          section={activeEditModal.section}
          profile={profile}
          existingData={
            activeEditModal.section === 'eatingBehavior'
              ? eating
              : activeEditModal.section === 'dietaryPreferences'
              ? dietary
              : activeEditModal.section === 'weightHistory'
              ? weight
              : activeEditModal.section === 'lifestyleActivity'
              ? lifestyle
              : family
          }
          locale={locale}
        />
      )}
    </div>
  );
}
