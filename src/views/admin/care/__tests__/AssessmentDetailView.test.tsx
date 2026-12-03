import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { AssessmentDetailView, type AssessmentDetailViewProps } from '../AssessmentDetailView';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock('@/actions/online-care', () => ({
  transitionAssessmentStatusAction: vi.fn(),
  getAssessmentProfileDiffServerAction: vi.fn(),
  approveAndSyncAssessmentServerAction: vi.fn(),
}));

vi.mock('@/modules/assessments/application/resolve-conflict.action', () => ({
  resolveAssessmentConflictAction: vi.fn(),
}));

describe('AssessmentDetailView DB-Schema-Driven Architecture & Theme', () => {
  const baseProps: AssessmentDetailViewProps = {
    assessmentId: 'ASSESS-UUID-1',
    displayTitle: 'ASSESS-UUID-1',
    formTitle: 'استمارة التقييم الشامل',
    docStatus: 'Submitted',
    dateLabel: '2026-11-19 09:30',
    patientId: 'PAT-42',
    patientName: 'أحمد محمود',
    patientPhone: '01012345678',
    version: 1,
    conflictReason: null,
    staffNotes: 'ملاحظة أولية',
    rawUnmappedQuestions: [
      { id: 'q1', name: 'هل تمارس رياضة المشي؟', type: 'text', value: 'نعم يومياً' },
    ],
    syncStatus: {
      mariadb: { status: 'synced', remoteId: 'LEDGER-1' },
      erpnext_vitals: { status: 'pending' },
      erpnext_assessment: { status: 'synced', remoteId: 'ERP-ASSESS-1' },
    },
    vitals: {
      weightKg: 85,
      heightCm: 175,
      bmi: 27.8,
      age: 34,
      gender: 'Male',
      hasChronicDiseases: true,
      hasMedications: true,
      hasAllergies: false,
      isPregnantOrLactating: false,
    },
    schemaSections: [
      {
        id: 'personal_history',
        titleAr: 'البيانات الشخصية والديموغرافية',
        titleEn: 'Personal & Demographic Data',
        fields: [
          { id: 'fullName', labelAr: 'الاسم الكامل', labelEn: 'Full Name', type: 'text', required: true, icon: 'User' },
          { id: 'phone', labelAr: 'الهاتف', labelEn: 'Phone Number', type: 'text', required: true, icon: 'Phone' },
        ],
      },
      {
        id: 'obesity_activity',
        titleAr: 'القياسات الحيوية الأساسية',
        titleEn: 'Baseline Anthropometry',
        fields: [
          { id: 'currentWeightKg', labelAr: 'الوزن الحالي (كجم)', labelEn: 'Current Weight (kg)', type: 'number', required: false, prefillSource: 'weightKg', icon: 'Scale' },
          { id: 'currentHeightCm', labelAr: 'الطول (سم)', labelEn: 'Height (cm)', type: 'number', required: false, prefillSource: 'heightCm', icon: 'Ruler' },
        ],
      },
      {
        id: 'medical_history',
        titleAr: 'التاريخ الصحي والإكلينيكي',
        titleEn: 'Medical & Clinical History',
        fields: [
          { id: 'medicationsList', labelAr: 'قائمة الأدوية', labelEn: 'Medications List', type: 'textarea', required: false, icon: 'Pill' },
        ],
      },
    ],
    allSectionsData: {
      personalHistory: { fullName: 'أحمد محمود', phone: '01012345678' },
      obesityActivity: {},
      medicalHistory: { medicationsList: 'Metformin' },
    },
    locale: 'ar',
  };

  it('renders DB schema sections with Nutrishift light clinical theme and resolves vitals', () => {
    const html = renderToStaticMarkup(<AssessmentDetailView {...baseProps} />);

    expect(html).not.toContain('bg-slate-950');
    expect(html).not.toContain('bg-slate-900');
    expect(html).not.toContain('max-w-6xl');

    expect(html).toContain('w-full space-y-6');
    expect(html).toContain('bg-white');
    expect(html).toContain('border-slate-200');
    expect(html).toContain('<h1 class="text-xl md:text-2xl font-black text-slate-900 tracking-tight">استمارة التقييم الشامل</h1>');
    expect(html).toContain('#ASSESS-UUID-1');

    expect(html).toContain('أحمد محمود');
    expect(html).toContain('Metformin');
    // Resolved from vitals when obesityActivity section object is empty
    expect(html).toContain('85');
    expect(html).toContain('175');
    // Must never leak rawUnmappedQuestions into schema fields
    expect(html).toContain('هل تمارس رياضة المشي؟');
    expect(html).toContain('نعم يومياً');
  });

  it('renders dynamic field icons from fieldIcons prop in DB schema cards', () => {
    const html = renderToStaticMarkup(
      <AssessmentDetailView
        {...baseProps}
        fieldIcons={{
          medicationsList: 'Pill',
          currentWeightKg: 'Scale',
        }}
      />
    );

    expect(html).toContain('lucide-pill');
    expect(html).toContain('lucide-scale');
  });

  it('renders clinical alert badges and sync targets', () => {
    const html = renderToStaticMarkup(<AssessmentDetailView {...baseProps} />);

    expect(html).toContain('bg-rose-50 text-rose-700 border-rose-200');
    expect(html).toContain('bg-sky-50 text-sky-700 border-sky-200');
    expect(html).toContain('حالة المزامنة مع النظام الطبي (ERPNext)');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('/3 •');
    expect(html).not.toContain('قاعدة بيانات البوابة');
  });

  it('renders in English (LTR) with localized strings when locale is en', () => {
    const html = renderToStaticMarkup(
      <AssessmentDetailView
        {...baseProps}
        locale="en"
        formTitle="Comprehensive Assessment Form"
      />
    );

    expect(html).toContain('dir="ltr"');
    expect(html).toContain('Back to Assessments Review Queue');
    expect(html).toContain('Personal &amp; Demographic Data');
    expect(html).toContain('Baseline Anthropometry');
  });

  it('renders conflict warning banner when status is Conflict or patientId is null', () => {
    const html = renderToStaticMarkup(
      <AssessmentDetailView
        {...baseProps}
        docStatus="Conflict"
        patientId={null}
        conflictReason="Name mismatch on submitted phone"
      />
    );

    expect(html).toContain('bg-rose-50');
    expect(html).toContain('Name mismatch on submitted phone');
    expect(html).toContain('حل التعارض');
  });

  it('surfaces explicit missing-schema notice and renders recorded sections dynamically without hardcoded 6 intake cards', () => {
    const html = renderToStaticMarkup(
      <AssessmentDetailView
        {...baseProps}
        missingSchemaFormId="custom-unconfigured-form"
        schemaSections={[]}
        allSectionsData={{
          eatingBehavior: { earlyHunger: 'نعم', mealsPerDay: 2 },
        }}
      />
    );

    expect(html).toContain('custom-unconfigured-form');
    expect(html).toContain('Eating Behavior');
    expect(html).toContain('Early Hunger');
    expect(html).toContain('Meals Per Day');
    expect(html).toContain('2');
    // Must NOT render hardcoded 6 legacy intake card titles when DB schema is missing
    expect(html).not.toContain('تفضيلات الأطعمة والمشروبات');
    expect(html).not.toContain('تاريخ زيادة الوزن والنشاط البدني');
  });

  it('renders Food Recall assessment with telemetry banner and day cards, with zero intake cards', () => {
    const html = renderToStaticMarkup(
      <AssessmentDetailView
        {...baseProps}
        assessmentType="food_recall"
        recallScope="72-h"
        formTitle="جدول تذكر الاكل في 3 ايام ماضية"
        schemaSections={[
          {
            id: 'day_1_recall',
            titleAr: 'استدعاء وجبات اليوم الأول',
            titleEn: 'Day 1 Food Recall',
            fields: [
              { id: 'breakfast', labelAr: 'الإفطار', labelEn: 'Breakfast', type: 'textarea', required: false, icon: 'Utensils' },
              { id: 'lunch', labelAr: 'الغداء', labelEn: 'Lunch', type: 'textarea', required: false, icon: 'Utensils' },
            ],
          },
        ]}
        allSectionsData={{
          day_1_recall: {
            breakfast: 'بيض مسلوق وتفاحة',
            lunch: 'فراخ مشوية وسلطة خضراء',
          },
          foodRecallAnalysis: {
            recallMeta: {
              recallId: 'rec-1',
              recallScope: '72-h',
              totalDays: 3,
              recordedDays: 1,
              coveragePct: 33,
            },
            recallDays: [],
            overallAverages: {
              recordedDaysCount: 1,
              avgDailyCaloriesKcal: 1850,
              avgDailyProteinG: 110,
              avgDailyCarbsG: 180,
              avgDailyFatG: 55,
              avgDailyFiberG: 28,
              avgDailyWaterLiters: 2.5,
              macroCalorieSplitPct: { proteinPct: 25, carbsPct: 45, fatPct: 30 },
            },
            clinicalAssessment: {
              identifiedNutritionalDefects: [
                {
                  category: 'macronutrient_imbalance',
                  issue: 'نقص في البروتين النباتي',
                  evidenceFromLog: 'الاعتماد الكلي على البروتين الحيواني',
                  severity: 'moderate',
                },
              ],
              proposedNutritionalFixes: [
                {
                  targetMealOrHabit: 'الغداء',
                  currentChoice: 'فراخ يومياً',
                  recommendedSwap: 'إدخال البقوليات مرتين أسبوعياً',
                  clinicalRationale: 'لزيادة الألياف وخفض الدهون المشبعة',
                },
              ],
              summaryOfAnalysis: 'نمط غذائي جيد يحتاج إلى تنويع مصادر الألياف.',
            },
          },
        }}
      />
    );

    expect(html).toContain('المتوسطات التراكمية');
    expect(html).toContain('1850');
    expect(html).toContain('استدعاء وجبات اليوم الأول');
    expect(html).toContain('بيض مسلوق وتفاحة');
    expect(html).not.toContain('البيانات الشخصية والديموغرافية');
    expect(html).not.toContain('العمليات السابقة');
  });

  it('renders original-question hover info trigger and deduplicates matched unmapped questions from bottom card', () => {
    const html = renderToStaticMarkup(
      <AssessmentDetailView
        {...baseProps}
        schemaSections={[
          {
            id: 'eating_behavior',
            titleAr: 'سلوكيات الأكل والشرب',
            titleEn: 'Eating Behavior',
            fields: [
              {
                id: 'fastFoodFrequencyPerWeek',
                labelAr: 'مرات الوجبات السريعة أسبوعياً',
                labelEn: 'Fast Food / Week',
                type: 'number',
                required: false,
                originalQuestionAr: 'كم مرة أسبوعيًا؟',
                icon: 'Flame',
              },
            ],
          },
        ]}
        allSectionsData={{ eatingBehavior: {} }}
        rawUnmappedQuestions={[
          { id: 'ipzyETtz1PQ2272DiPrEHs', name: 'كم مرة أسبوعيًا؟', type: 'NumberInput', value: 2 },
          { id: 'extra_unknown', name: 'سؤال غير معروف فعلياً', type: 'text', value: 'قيمة إضافية' },
        ]}
      />
    );

    expect(html).toContain('مرات الوجبات السريعة أسبوعياً');
    expect(html).toContain('2');
    expect(html).toContain('title="كم مرة أسبوعيًا؟"');
    // Matched unmapped question should NOT appear again in AssessmentUnmappedAnswersCard
    expect(html).not.toContain('bg-[#F9F8F6] border border-slate-200/80 px-4.5 py-3.5 space-y-1"><div class="text-slate-500 font-bold text-xs md:text-sm">كم مرة أسبوعيًا؟</div>');
    // Genuinely unmapped question remains visible
    expect(html).toContain('سؤال غير معروف فعلياً');
    expect(html).toContain('قيمة إضافية');
  });

  it('renders multi-choice answers as 2-per-line bullets, dossier section tones, and 1/3 AI + editable Doctor Analysis column', () => {
    const html = renderToStaticMarkup(
      <AssessmentDetailView
        {...baseProps}
        schemaSections={[
          {
            id: 'personal_history',
            titleAr: 'البيانات الشخصية والديموغرافية',
            titleEn: 'Personal & Demographic Data',
            fields: [
              { id: 'fullName', labelAr: 'الاسم الكامل', labelEn: 'Full Name', type: 'text', required: true, icon: 'User' },
            ],
          },
          {
            id: 'food_preferences',
            titleAr: 'تفضيلات الوجبات والبدائل',
            titleEn: 'Meal & Food Preferences',
            fields: [
              {
                id: 'breadlessMealsFeasible',
                labelAr: 'وجبات مناسبة بدون عيش/أرز',
                labelEn: 'Feasible Breadless Meals',
                type: 'textarea',
                required: false,
                icon: 'Salad',
              },
            ],
          },
        ]}
        allSectionsData={{
          personalHistory: { fullName: 'ندى العيانة' },
          foodPreferences: {
            breadlessMealsFeasible: ['فراخ + سلطة', 'لحمة + سلطة', 'سمك مشوي + سلطة'],
          },
          sectionAiAnalysis: {
            food_preferences: {
              sectionId: 'food_preferences',
              summaryAr: 'مرونة ممتازة في تقبل البروتين والسلطة بدون خبز',
              riskLevel: 'low',
              pros: [
                {
                  textAr: 'تنوع جيد في مصادر البروتين المناسبة بدون خبز',
                  fieldIds: ['breadlessMealsFeasible'],
                },
              ],
              cons: [
                {
                  textAr: 'تحتاج لتحديد بدائل العشاء الخفيفة',
                  fieldIds: ['breadlessMealsFeasible'],
                },
              ],
              suggestedActions: [
                {
                  textAr: 'إدخال وجبة بدون نشويات في الغداء',
                  fieldIds: ['breadlessMealsFeasible'],
                },
              ],
              matchedFields: [
                {
                  fieldId: 'breadlessMealsFeasible',
                  valueSummary: '3 اختيارات',
                  findingAr: 'يدعم بروتوكول التحكم في الأنسولين',
                  severity: 'advisory',
                },
              ],
            },
          },
          doctorSectionNotes: {
            food_preferences: {
              note: 'اعتماد بديل الفراخ المشوية والسلطة 3 مرات أسبوعياً',
              updatedBy: 'Dr. Mahmoud',
              updatedAt: '2026-11-26T01:00:00.000Z',
            },
          },
          aiAnalysisMeta: {
            googleDocUrl: 'https://docs.google.com/document/d/TEST-INTAKE-DOC/edit',
          },
        }}
      />
    );

    // Collective 2-column AI + Doctor Analysis panel under collapsible "ملخص تحليل التقييم" header
    expect(html).toContain('ملخص تحليل التقييم');
    expect(html).toContain('data-testid="collective-analysis-panel"');
    expect(html).toContain('grid grid-cols-1 sm:grid-cols-2 gap-3');
    expect(html).toContain('aria-label="تعديل تحليل الذكاء الاصطناعي: تفضيلات الوجبات والبدائل"');
    expect(html).toContain('aria-label="تعديل التحليل: تفضيلات الوجبات والبدائل"');

    // Multi-choice renders in <ul> max 2 per line with sm:col-span-2 card span
    expect(html).toContain('<ul class="grid grid-cols-1 sm:grid-cols-2');
    expect(html).toContain('فراخ + سلطة');
    expect(html).toContain('لحمة + سلطة');
    expect(html).toContain('سمك مشوي + سلطة');

    // Patient Profile dossier section header tones (personal_history -> emerald, food_preferences -> teal)
    // Plus 2 cards per row & collapsible accordion controls
    expect(html).toContain('bg-emerald-50/90');
    expect(html).toContain('bg-teal-50/90');
    expect(html).toContain('grid-cols-1 lg:grid-cols-2 gap-6 items-start');
    expect(html).toContain('aria-expanded="true"');

    // 2/3 fields + 1/3 analysis column
    expect(html).toContain('lg:grid-cols-3');
    expect(html).toContain('lg:col-span-2');
    expect(html).toContain('lg:col-span-1');

    // Upper AI-Analysis + structured Pros/Cons/SuggestedActions + numbered field ref + no duplicated matchedFields
    expect(html).toContain('data-testid="section-ai-analysis"');
    expect(html).toContain('mt-[2px] w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-none');
    expect(html).toContain('whitespace-normal leading-tight');
    expect(html).toContain('bg-emerald-50/50 border border-emerald-200/70');
    expect(html).not.toContain('مرونة ممتازة في تقبل البروتين والسلطة بدون خبز');
    expect(html).toContain('bg-emerald-50 border-emerald-200/90 text-emerald-900');
    expect(html).toContain('الإيجابيات');
    expect(html).toContain('التحديات والسلبيات');
    expect(html).toContain('الإجراءات المقترحة');
    expect(html).toContain('aria-label="1: وجبات مناسبة بدون عيش/أرز"');
    // Compact AI reference chip (14px, 9px font) vs subtle slate circular field number badge
    expect(html).toContain('min-w-3.5 h-3.5 px-0.5 rounded-[3px] bg-emerald-50');
    expect(html).toContain('text-[9px] font-mono font-bold');
    expect(html).toContain('min-w-5 h-5 px-1 rounded-full bg-slate-100 border border-slate-200/90 text-[11px] font-mono font-bold text-slate-500');
    expect(html).not.toContain('الحقول المرتبطة بالتحليل');
    expect(html).not.toContain('يدعم بروتوكول التحكم في الأنسولين');
    expect(html).toContain('https://docs.google.com/document/d/TEST-INTAKE-DOC/edit');
    expect(html.match(/https:\/\/docs\.google\.com\/document\/d\/TEST-INTAKE-DOC\/edit/g) ?? []).toHaveLength(1);

    // Lower Doctor's Analysis ("تحليل الطبيب") + icon-only edit trigger
    expect(html).toContain('data-testid="section-doctor-analysis"');
    expect(html).toContain('تحليل الطبيب');
    expect(html).not.toContain('تحليل وتوصية الأخصائي');
    expect(html).toContain('اعتماد بديل الفراخ المشوية والسلطة 3 مرات أسبوعياً');
    expect(html).toContain('aria-label="تعديل التحليل"');
    expect(html).not.toContain('<span>تعديل التحليل</span>');
  });

  it('surfaces AI validationDefects alert banner and keeps section analysisGuidance hidden from UI cards', () => {
    const html = renderToStaticMarkup(
      <AssessmentDetailView
        {...baseProps}
        formTitle="استمارة تقييم الأعراض والشكاوى (5 خطوات)"
        schemaSections={[
          {
            id: 'anemia_symptoms',
            titleAr: '1- أعراض الأنيميا',
            titleEn: '1- Anemia Symptoms',
            analysisGuidanceAr: 'تقييم الدوخة والهبوط وربطها بمخزون الحديد.',
            fields: [
              {
                id: 'anemiaSymptoms',
                labelAr: 'أعراض الأنيميا',
                labelEn: 'Anemia Symptoms',
                type: 'checkbox',
                required: false,
              },
            ],
          },
        ]}
        allSectionsData={{
          anemia_symptoms: { anemiaSymptoms: ['هبوط', 'دوخة'] },
          sectionAiAnalysis: {
            anemia_symptoms: {
              sectionId: 'anemia_symptoms',
              pros: [],
              cons: [{ textAr: 'وجود أعراض دوخة متكررة', fieldIds: ['anemiaSymptoms'] }],
              suggestedActions: [{ textAr: 'طلب صورة دم كاملة وفيريتين', fieldIds: ['anemiaSymptoms'] }],
            },
          },
          aiAnalysisMeta: {
            validationDefects: [
              {
                code: 'INVALID_FIELD_REF',
                sectionId: 'anemia_symptoms',
                fieldId: 'bogusField',
                message: 'Field bogusField does not exist in section anemia_symptoms',
              },
            ],
          },
        }}
      />
    );

    expect(html).toContain('data-testid="ai-validation-defects-banner"');
    expect(html).toContain('INVALID_FIELD_REF');
    expect(html).not.toContain('إرشادات التحليل الإكلينيكي');
    expect(html).not.toContain('تقييم الدوخة والهبوط وربطها بمخزون الحديد.');
    expect(html).toContain('aria-label="1: أعراض الأنيميا"');
  });

  it('drives telemetryBanner, ClinicalTriageSummaryCard, and outputStructure strictly from DB analysisConfig', () => {
    const html = renderToStaticMarkup(
      <AssessmentDetailView
        {...baseProps}
        assessmentType="intake"
        analysisConfig={{
          schemaVersion: 'clinical_analysis_v2',
          webhookPath: 'nutrishift-primary-intake-ai-analysis',
          telemetryBanner: 'none',
          strictValidation: true,
          outputStructure: ['cons', 'suggestedActions'],
          uiPanels: {
            showOverallTriage: true,
            showPriorityActions: true,
            showClinicalDataQuality: true,
            showCalculatedMetrics: true,
            showSectionSummary: true,
          },
        }}
        schemaSections={[
          {
            id: 'medical_history',
            titleAr: 'التاريخ الصحي والإكلينيكي',
            titleEn: 'Medical & Clinical History',
            fields: [
              { id: 'medicationsList', labelAr: 'قائمة الأدوية', labelEn: 'Medications List', type: 'textarea', required: false },
            ],
          },
        ]}
        allSectionsData={{
          medicalHistory: { medicationsList: 'Metformin' },
          sectionAiAnalysis: {
            medical_history: {
              sectionId: 'medical_history',
              summaryAr: 'ملخص قسم التاريخ الصحي المعروض عبر التهيئة',
              riskLevel: 'high',
              pros: [{ textAr: 'نقطة إيجابية مخفية بواسطة outputStructure', fieldIds: ['medicationsList'] }],
              cons: [{ textAr: 'استخدام دواء مزمن يتطلب متابعة B12', fieldIds: ['medicationsList'] }],
              suggestedActions: [{ textAr: 'طلب تحليل B12', fieldIds: ['medicationsList'] }],
            },
          },
          aiAnalysisMeta: {
            overallSummaryAr: 'تقييم سريري شامل يتطلب مراجعة دوائية',
            clinicalRiskTier: 'high',
            priorityActions: ['طلب تحاليل أساسية قبل الحمية'],
            clinicalDataQuality: {
              redFlags: ['مؤشر خطورة دوائي مرتفع'],
              missingInfoFlags: [],
              followUpChecklist: ['تأكيد جرعة الميتفورمين'],
              dietitianReviewFlags: [],
            },
            calculatedMetrics: {
              bmi: 27.8,
              bmiClass: 'Overweight',
              bmrKcal: 1780,
            },
          },
        }}
      />
    );

    expect(html).toContain('data-testid="clinical-triage-summary-card"');
    expect(html).toContain('تقييم سريري شامل يتطلب مراجعة دوائية');
    expect(html).toContain('مؤشر خطورة دوائي مرتفع');
    expect(html).toContain('1780 kcal');
    expect(html).toContain('ملخص قسم التاريخ الصحي المعروض عبر التهيئة');
    expect(html).not.toContain('نقطة إيجابية مخفية بواسطة outputStructure');
    expect(html).toContain('استخدام دواء مزمن يتطلب متابعة B12');
  });
});
