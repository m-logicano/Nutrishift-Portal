import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { PatientDoc } from '@/lib/erpnext/types';
import {
  computeClinicalFlags,
  computePatientAge,
  computeSubscriptionExpirySnapshot,
} from '@/lib/patients/patient-profile-metrics';
import { PatientFullDossierCards } from '../PatientFullDossierCards';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => React.createElement('a', { href, className }, children),
}));

describe('PatientFullDossierCards', () => {
  const refDate = new Date('2026-11-18T10:00:00Z');

  const fullPatient: PatientDoc = {
    name: 'PAT-100',
    patient_name: 'Mona Hassan',
    customer: 'CUST-100',
    mobile: '+201012345678',
    email: 'mona.hassan@example.com',
    sex: 'Female',
    dob: '1992-04-15',
    blood_group: 'O+',
    country: 'Egypt',
    status: 'Active',
    occupation: 'Software Engineer',
    custom_job_company: 'NutriTech Labs',
    custom_referral_source: 'Instagram',
    workflow_state: 'Verified',
    creation: '2026-01-10 09:00:00',
    primary_healthcare_practitioner: 'Dr. Amr Khaled',
    allergies: 'Lactose, Tree Nuts',
    medical_history: 'PCOS and Vitamin D deficiency',
    custom_insurance_company: 'Bupa Global',
    custom_insurance_plan: 'Gold Family',
    custom_insurance_policy_no: 'POL-998877',
    custom_insurance_code: 'MEM-5544',
    custom_insurance_expiry: '2027-06-30',
    custom_subscription_tier: 'vip',
    custom_family_role: 'Spouse',
    custom_primary_patient: 'PAT-050',
  };

  it('renders identity sub-tab by default with collapsible personal, insurance, and family cards without demographics label', () => {
    const html = renderToStaticMarkup(
      React.createElement(PatientFullDossierCards, {
        profile: fullPatient,
        age: computePatientAge(fullPatient.dob, refDate),
        subscriptionSnapshot: computeSubscriptionExpirySnapshot(
          fullPatient.custom_subscription_tier,
          '2026-12-30',
          refDate
        ),
        clinicalFlags: computeClinicalFlags(fullPatient),
      })
    );

    expect(html).toContain('البيانات التعريفية');
    expect(html).toContain('البيانات الطبية');
    expect(html).toContain('تذكر الوجبات');
    expect(html).toContain('تقييم الأعراض');
    expect(html).toContain('البيانات الشخصية');
    expect(html).not.toContain('والديموغرافية');
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('رقم الهاتف');
    expect(html).toContain('+201012345678');
    expect(html).toContain('البريد الإلكتروني');
    expect(html).toContain('mona.hassan@example.com');
    expect(html).toContain('dir="ltr"');
    expect(html).toContain('Software Engineer');
    expect(html).toContain('NutriTech Labs');
    expect(html).toContain('Instagram');
    expect(html).toContain('Bupa Global');
    expect(html).toContain('Gold Family');
    expect(html).toContain('POL-998877');
    expect(html).toContain('MEM-5544');
    expect(html).toContain('CUST-100');
    expect(html).toContain('Spouse');
    expect(html).toContain('href="/admin/patients/PAT-050"');
    expect(html).not.toContain('PCOS and Vitamin D deficiency');
  });

  it('should render fallback label without ltr direction when phone and email are missing', () => {
    const patientWithoutContact: PatientDoc = {
      ...fullPatient,
      mobile: null,
      email: '   ',
    };
    const html = renderToStaticMarkup(
      React.createElement(PatientFullDossierCards, {
        profile: patientWithoutContact,
        age: computePatientAge(patientWithoutContact.dob, refDate),
        subscriptionSnapshot: computeSubscriptionExpirySnapshot(
          patientWithoutContact.custom_subscription_tier,
          '2026-12-30',
          refDate
        ),
        clinicalFlags: computeClinicalFlags(patientWithoutContact),
        locale: 'en',
      })
    );

    expect(html).toContain('Phone Number');
    expect(html).toContain('Email Address');
    expect(html).not.toContain('+201012345678');
    expect(html).not.toContain('mona.hassan@example.com');
    expect(html).toContain('Not recorded');
  });

  it('renders medical sub-tab with blood group, primary practitioner, allergies, and medical history', () => {
    const html = renderToStaticMarkup(
      React.createElement(PatientFullDossierCards, {
        profile: fullPatient,
        age: computePatientAge(fullPatient.dob, refDate),
        subscriptionSnapshot: computeSubscriptionExpirySnapshot(
          fullPatient.custom_subscription_tier,
          '2026-12-30',
          refDate
        ),
        clinicalFlags: computeClinicalFlags(fullPatient),
        defaultSubSection: 'medical',
      })
    );

    expect(html).toContain('Dr. Amr Khaled');
    expect(html).toContain('O+');
    expect(html).toContain('Lactose, Tree Nuts');
    expect(html).toContain('PCOS and Vitamin D deficiency');
    expect(html).toContain('grid grid-cols-1 lg:grid-cols-2 gap-5 items-start');
  });

  it('renders explicit self-pay and unrecorded clinical states when optional fields are absent', () => {
    const minimalPatient: PatientDoc = {
      name: 'PAT-200',
      patient_name: 'Karim Adel',
      status: 'Active',
      custom_subscription_tier: 'free',
    };

    const identityHtml = renderToStaticMarkup(
      React.createElement(PatientFullDossierCards, {
        profile: minimalPatient,
        age: computePatientAge(minimalPatient.dob, refDate),
        subscriptionSnapshot: computeSubscriptionExpirySnapshot(
          minimalPatient.custom_subscription_tier,
          null,
          refDate
        ),
        clinicalFlags: computeClinicalFlags(minimalPatient),
        defaultSubSection: 'identity',
      })
    );

    const medicalHtml = renderToStaticMarkup(
      React.createElement(PatientFullDossierCards, {
        profile: minimalPatient,
        age: computePatientAge(minimalPatient.dob, refDate),
        subscriptionSnapshot: computeSubscriptionExpirySnapshot(
          minimalPatient.custom_subscription_tier,
          null,
          refDate
        ),
        clinicalFlags: computeClinicalFlags(minimalPatient),
        defaultSubSection: 'medical',
      })
    );

    expect(identityHtml).toContain('مريض دفع شخصي');
    expect(identityHtml).not.toContain('href="/admin/patients/');
    expect(medicalHtml).toContain('لم تُسجل أي حساسية');
    expect(medicalHtml).toContain('لا توجد ملاحظات تاريخ طبي');
  });

  it('renders medical sub-tab with 5 nutrition cards and evaluated clinical guidance actions when profile has nutrition data', () => {
    const nutritionPatient: PatientDoc = {
      ...fullPatient,
      custom_early_hunger_flag: 1,
      custom_target_weight_kg: 68,
      custom_clinical_condition_tags: 'IBS, Insulin Resistance',
      custom_eating_behavior_json: JSON.stringify({
        earlyHunger: 'yes',
        mealsPerDay: 3,
        waterLitersPerDay: 2.5,
        caffeineCupsPerDay: 2,
        emotionalEating: 'Stress snacking at night',
      }),
      custom_dietary_preferences_json: JSON.stringify({
        breadlessMealsFeasible: ['Lunch', 'Dinner'],
        dislikedFoods: 'Eggplant, Okra',
      }),
      custom_weight_history_json: JSON.stringify({
        childhoodWeightTrend: 'Normal weight in childhood',
        highestWeightKg: 95,
        lowestWeightKg: 62,
      }),
      custom_lifestyle_activity_json: JSON.stringify({
        exercisesRegularly: true,
        exerciseFrequencyPerWeek: 3,
        workNature: 'Desk job 8 hours',
      }),
      custom_family_clinical_history_json: JSON.stringify({
        familyHasChronicDiseases: true,
        familyDiseaseNature: 'Type 2 Diabetes (Mother)',
      }),
    };

    const medicalHtml = renderToStaticMarkup(
      React.createElement(PatientFullDossierCards, {
        profile: nutritionPatient,
        age: computePatientAge(nutritionPatient.dob, refDate),
        subscriptionSnapshot: computeSubscriptionExpirySnapshot(
          nutritionPatient.custom_subscription_tier,
          '2026-12-30',
          refDate
        ),
        clinicalFlags: computeClinicalFlags(nutritionPatient),
        defaultSubSection: 'medical',
        locale: 'ar',
      })
    );

    // Nutrition Cards titles
    expect(medicalHtml).toContain('سلوكيات ونمط تناول الطعام');
    expect(medicalHtml).toContain('التفضيلات والرغبات الغذائية');
    expect(medicalHtml).toContain('تاريخ وتجارب الدايت والوزن');
    expect(medicalHtml).toContain('النشاط البدني ونمط الحياة');
    expect(medicalHtml).toContain('التاريخ العائلي والأمراض الوراثية');

    // Values inside cards
    expect(medicalHtml).toContain('Stress snacking at night');
    expect(medicalHtml).toContain('Lunch, Dinner');
    expect(medicalHtml).toContain('95 kg');
    expect(medicalHtml).toContain('Desk job 8 hours');
    expect(medicalHtml).toContain('Type 2 Diabetes (Mother)');
    expect(medicalHtml).toContain('68 kg');
    expect(medicalHtml).toContain('IBS, Insulin Resistance');

    // Clinical Guidance Panel triggered actions
    expect(medicalHtml).toContain('بروتوكول الشبع الحجمي (Volumetric Diet)');

    // 25% Proposed Actions Column checks inside medical cards (US1, US2, US3)
    expect(medicalHtml).toContain('lg:grid-cols-4');
    expect(medicalHtml).toContain('lg:col-span-3');
    expect(medicalHtml).toContain('lg:col-span-1');
    expect(medicalHtml).toContain('الإجراءات المقترحة');
    expect(medicalHtml).toContain('لا توجد إجراءات مطلوبة');
  });

  it('preserves clean full-width layout without actions column in identity tab', () => {
    const html = renderToStaticMarkup(
      React.createElement(PatientFullDossierCards, {
        profile: fullPatient,
        age: computePatientAge(fullPatient.dob, refDate),
        subscriptionSnapshot: computeSubscriptionExpirySnapshot(
          fullPatient.custom_subscription_tier,
          '2026-12-30',
          refDate
        ),
        clinicalFlags: computeClinicalFlags(fullPatient),
        defaultSubSection: 'identity',
      })
    );

    expect(html).not.toContain('lg:grid-cols-4');
    expect(html).not.toContain('الإجراءات المقترحة');
  });

  it('renders food_recall sub-tab with pinned card in upper half and submitted recalls ledger in lower half', () => {
    const patientWithFoodRecall: PatientDoc = {
      ...fullPatient,
      custom_pinned_food_recall_json: JSON.stringify({
        assessmentId: 'b7c86862-2432-40f4-a4f6-80f4f98114f3',
        recallScope: '72-h',
        dateRange: '2026-11-15 - 2026-11-17',
        recordedDays: 3,
        avgCaloriesKcal: 1850,
        avgProteinG: 90,
        avgCarbsG: 220,
        avgFatG: 60,
        avgFiberG: 20,
        macroSplitPct: { proteinPct: 20, carbsPct: 50, fatPct: 30 },
        topDefects: ['انخفاض نسبة البروتين'],
        pinnedAt: '2026-11-18T10:00:00Z',
        pinnedBy: 'dietitian-1',
      }),
    };

    const html = renderToStaticMarkup(
      React.createElement(PatientFullDossierCards, {
        profile: patientWithFoodRecall,
        age: computePatientAge(patientWithFoodRecall.dob, refDate),
        subscriptionSnapshot: computeSubscriptionExpirySnapshot(
          patientWithFoodRecall.custom_subscription_tier,
          '2026-12-30',
          refDate
        ),
        clinicalFlags: computeClinicalFlags(patientWithFoodRecall),
        defaultSubSection: 'food_recall',
      })
    );

    // Upper half pinned summary card
    expect(html).toContain('استدعاء الوجبات الغذائية المعتمد');
    expect(html).toContain('1850');
    expect(html).toContain('2026-11-15 - 2026-11-17');
    expect(html).toContain('انخفاض نسبة البروتين');

    // Lower half submitted recalls ledger
    expect(html).toContain('الاستمارات المسجلة لاستدعاء الوجبات');
    expect(html).toContain('سجل استدعاء الوجبات الغذائية (Food Recall)');
  });

  it('renders symptoms sub-tab with pinned card in upper half and submitted symptoms ledger in lower half', () => {
    const patientWithSymptoms: PatientDoc = {
      ...fullPatient,
      custom_pinned_symptoms_json: JSON.stringify({
        assessmentId: 'a1b2c3d4-e5f6-4a5b-8c9d-0e1f2a3b4c5d',
        submittedAt: '2026-11-20T10:00:00Z',
        pinnedAt: '2026-11-20T12:00:00Z',
        pinnedBy: 'dr-nouran',
        totalReported: 2,
        items: [
          {
            order: 1,
            symptom: 'انتفاخ مزمن وعسر هضم',
            severity: 8,
            duration: 'منذ 3 أشهر',
            aggravatingFactors: 'البقوليات والحليب',
            relievingFactors: 'شاي النعناع والراحة',
            notes: 'مصحوب بتقلصات صباحية',
          },
        ],
        generalRemarks: 'Worse after fatty meals',
      }),
    };

    const html = renderToStaticMarkup(
      React.createElement(PatientFullDossierCards, {
        profile: patientWithSymptoms,
        age: computePatientAge(patientWithSymptoms.dob, refDate),
        subscriptionSnapshot: computeSubscriptionExpirySnapshot(
          patientWithSymptoms.custom_subscription_tier,
          '2026-12-30',
          refDate
        ),
        clinicalFlags: computeClinicalFlags(patientWithSymptoms),
        defaultSubSection: 'symptoms',
      })
    );

    // Upper half pinned summary card
    expect(html).toContain('تقييم الأعراض والشكاوى الرئيسية المثبت');
    expect(html).toContain('انتفاخ مزمن وعسر هضم');
    expect(html).toContain('البقوليات والحليب');
    expect(html).toContain('شاي النعناع والراحة');

    // Lower half submitted symptoms ledger
    expect(html).toContain('الاستمارات المسجلة لتقييم الأعراض');
    expect(html).toContain('سجل استمارات تقييم الأعراض المسجلة');
  });

  it('renders Edit buttons strictly per editCapabilities without nested button tags', () => {
    const identityHtml = renderToStaticMarkup(
      React.createElement(PatientFullDossierCards, {
        profile: { ...fullPatient, marital_status: 'Married', other_risk_factors: 'Sedentary' },
        age: computePatientAge(fullPatient.dob, refDate),
        subscriptionSnapshot: computeSubscriptionExpirySnapshot(
          fullPatient.custom_subscription_tier,
          '2026-12-30',
          refDate
        ),
        clinicalFlags: computeClinicalFlags(fullPatient),
        defaultSubSection: 'identity',
        editCapabilities: {
          canEditIdentity: true,
          canEditInsurance: true,
          canEditClinical: false,
          canManageStatus: false,
        },
      })
    );

    expect(identityHtml).toContain('data-testid="edit-identity-btn"');
    expect(identityHtml).toContain('data-testid="edit-insurance-btn"');
    expect(identityHtml).toContain('متزوج / متزوجة');
    expect(identityHtml).not.toMatch(/<button[^>]*>(?:(?!<\/button>)[\s\S])*<button/);

    const medicalReadOnlyHtml = renderToStaticMarkup(
      React.createElement(PatientFullDossierCards, {
        profile: { ...fullPatient, other_risk_factors: 'Sedentary lifestyle' },
        age: computePatientAge(fullPatient.dob, refDate),
        subscriptionSnapshot: computeSubscriptionExpirySnapshot(
          fullPatient.custom_subscription_tier,
          '2026-12-30',
          refDate
        ),
        clinicalFlags: computeClinicalFlags(fullPatient),
        defaultSubSection: 'medical',
        editCapabilities: {
          canEditIdentity: true,
          canEditInsurance: true,
          canEditClinical: false,
          canManageStatus: false,
        },
      })
    );

    expect(medicalReadOnlyHtml).not.toContain('data-testid="edit-clinical-btn"');
    expect(medicalReadOnlyHtml).not.toContain('data-testid="edit-nutrition-eatingBehavior-btn"');
    expect(medicalReadOnlyHtml).toContain('Sedentary lifestyle');

    const medicalEditableHtml = renderToStaticMarkup(
      React.createElement(PatientFullDossierCards, {
        profile: fullPatient,
        age: computePatientAge(fullPatient.dob, refDate),
        subscriptionSnapshot: computeSubscriptionExpirySnapshot(
          fullPatient.custom_subscription_tier,
          '2026-12-30',
          refDate
        ),
        clinicalFlags: computeClinicalFlags(fullPatient),
        defaultSubSection: 'medical',
        editCapabilities: {
          canEditIdentity: false,
          canEditInsurance: false,
          canEditClinical: true,
          canManageStatus: false,
        },
      })
    );

    expect(medicalEditableHtml).toContain('data-testid="edit-clinical-btn"');
    expect(medicalEditableHtml).toContain('data-testid="edit-nutrition-eatingBehavior-btn"');
    expect(medicalEditableHtml).toContain('data-testid="edit-nutrition-familyHistory-btn"');
  });
});
