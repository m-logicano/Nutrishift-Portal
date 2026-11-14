/**
 * Seed Definitions for Assessment Forms Catalog & Assignment Rules
 * Feature: 061-assessment-forms-settings-and-directory-ux
 *
 * Declarative single source of truth for platform bootstrap defaults.
 */

import type {
  AssessmentFormDefinition,
  AssessmentAssignmentRule,
} from '@/modules/assessments/domain/assessment.types';

export type SeedAssessmentForm = Omit<AssessmentFormDefinition, 'createdAt' | 'updatedAt'>;
export type SeedAssignmentRule = Omit<AssessmentAssignmentRule, 'createdAt' | 'updatedAt'>;

export const SEEDED_ASSESSMENT_FORMS: SeedAssessmentForm[] = [
  {
    formId: 'evu5SnvQzaus',
    formKind: 'external',
    titleAr: 'التقييم الغذائي والطبي الشامل (Fillout)',
    titleEn: 'Comprehensive Nutrition & Medical Assessment (Fillout)',
    descriptionAr:
      'استمارة تقييم إكلينيكية شاملة للعادات الغذائية، التاريخ المرضي، والقياسات الحيوية الأولية.',
    descriptionEn:
      'Comprehensive clinical questionnaire covering nutrition history, medical conditions, and baseline vitals.',
    platform: 'fillout',
    baseUrl: 'https://forms.fillout.com/t/evu5SnvQzaus',
    urlParams: {
      codeKey: 'code',
      appointmentKey: 'appointment',
      phoneKey: 'phone',
      nameKey: 'name',
    },
    erpnextTemplateName: 'Nutrition Assessment Template',
    formSchema: null,
    schemaAdapterKey: 'fillout_evu5SnvQzaus_v1',
    allowMultiplePerAppointment: false,
    isDefaultFallback: true,
    isActive: true,
    sortOrder: 10,
    updatedBy: 'system_seed',
  },
  {
    formId: 'nutrishift-internal-intake',
    formKind: 'internal',
    titleAr: 'استمارة التقييم الغذائي المباشر (داخلي)',
    titleEn: 'Nutrishift Native Nutrition Intake (Internal)',
    descriptionAr:
      'استمارة تقييم مباشرة وسريعة تُعبأ داخل بوابة نوتري شفت وتتزامن تلقائياً مع ملف المريض في ERPNext.',
    descriptionEn:
      'Native internal intake questionnaire rendered inside Nutrishift portal and synced to ERPNext.',
    platform: 'internal',
    baseUrl: '/portal/assessments/nutrishift-internal-intake',
    urlParams: {
      codeKey: 'code',
      appointmentKey: 'appointment',
      phoneKey: 'phone',
      nameKey: 'name',
    },
    erpnextTemplateName: 'Nutrition Assessment Template',
    formSchema: {
      sections: [
        {
          id: 'vitals_section',
          titleAr: 'القياسات الحيوية الأساسية',
          titleEn: 'Baseline Vitals',
          descriptionAr: 'يرجى إدخال الوزن والطول التقريبي للمتابعة الإكلينيكية.',
          fields: [
            {
              id: 'weight',
              labelAr: 'الوزن الحالي (كجم)',
              labelEn: 'Current Weight (kg)',
              type: 'number',
              required: true,
              min: 20,
              max: 300,
              placeholderAr: 'مثال: 75',
              erpnextParameter: 'Weight',
            },
            {
              id: 'height',
              labelAr: 'الطول (سم)',
              labelEn: 'Height (cm)',
              type: 'number',
              required: true,
              min: 50,
              max: 250,
              placeholderAr: 'مثال: 170',
              erpnextParameter: 'Height',
            },
          ],
        },
        {
          id: 'lifestyle_section',
          titleAr: 'النمط الغذائي والصحي',
          titleEn: 'Dietary & Lifestyle Habits',
          fields: [
            {
              id: 'daily_water',
              labelAr: 'معدل شرب الماء اليومي',
              labelEn: 'Daily Water Intake',
              type: 'select',
              required: true,
              options: [
                { labelAr: 'أقل من لتر واحد', labelEn: '< 1 Liter', value: 'less_than_1l' },
                { labelAr: '1 إلى 2 لتر', labelEn: '1 - 2 Liters', value: '1_to_2l' },
                { labelAr: 'أكثر من 2 لتر', labelEn: '> 2 Liters', value: 'more_than_2l' },
              ],
              erpnextParameter: 'Daily Water Intake',
            },
            {
              id: 'activity_level',
              labelAr: 'مستوى النشاط البدني والحركة',
              labelEn: 'Physical Activity Level',
              type: 'radio',
              required: true,
              options: [
                { labelAr: 'خامل (عمل مكتبي بدون رياضة)', labelEn: 'Sedentary', value: 'sedentary' },
                { labelAr: 'نشاط خفيف (مشي 1-3 أيام أسبوعياً)', labelEn: 'Light', value: 'light' },
                { labelAr: 'نشاط متوسط إلى عالي (تمارين منتظمة)', labelEn: 'Active', value: 'active' },
              ],
              erpnextParameter: 'Physical Activity',
            },
            {
              id: 'chronic_conditions',
              labelAr: 'هل تعاني من أي أمراض مزمنة؟',
              labelEn: 'Do you have any chronic conditions?',
              type: 'textarea',
              required: false,
              placeholderAr: 'مثل السكري، ضغط الدم، الغدة الدرقية، أو اكتب "لا يوجد"',
              erpnextParameter: 'Medical History Notes',
            },
            {
              id: 'commitment_scale',
              labelAr: 'مدى جاهزيتك للالتزام بالنظام الغذائي (1 إلى 10)',
              labelEn: 'Commitment Readiness (1 - 10)',
              type: 'scale',
              required: true,
              min: 1,
              max: 10,
              erpnextParameter: 'Readiness Score',
            },
          ],
        },
      ],
    },
    schemaAdapterKey: 'internal_form_v1',
    allowMultiplePerAppointment: false,
    isDefaultFallback: false,
    isActive: true,
    sortOrder: 20,
    updatedBy: 'system_seed',
  },
];

export const SEEDED_ASSESSMENT_RULES: SeedAssignmentRule[] = [
  {
    id: 'rule_seed_consultation_auto',
    formId: 'evu5SnvQzaus',
    ruleName: 'كشف عيادة أولي — إرسال التقييم الشامل تلقائياً',
    assignmentMode: 'auto_on_booking',
    matchScope: 'service_type',
    matchValue: 'consultation',
    priority: 10,
    triggerTiming: 'on_booking',
    dispatchChannels: ['whatsapp'],
    isActive: true,
    updatedBy: 'system_seed',
  },
  {
    id: 'rule_seed_online_program_auto',
    formId: 'evu5SnvQzaus',
    ruleName: 'متابعة أونلاين — إرسال التقييم الشامل تلقائياً',
    assignmentMode: 'auto_on_booking',
    matchScope: 'service_type',
    matchValue: 'online_nutrition_program',
    priority: 20,
    triggerTiming: 'on_booking',
    dispatchChannels: ['whatsapp'],
    isActive: true,
    updatedBy: 'system_seed',
  },
  {
    id: 'rule_seed_follow_up_attach',
    formId: 'evu5SnvQzaus',
    ruleName: 'متابعة عيادة — إرفاق في القائمة وإرسال يدوي',
    assignmentMode: 'auto_attach_manual_send',
    matchScope: 'service_type',
    matchValue: 'follow_up',
    priority: 30,
    triggerTiming: 'on_booking',
    dispatchChannels: ['whatsapp'],
    isActive: true,
    updatedBy: 'system_seed',
  },
  {
    id: 'rule_seed_package_session_attach',
    formId: 'evu5SnvQzaus',
    ruleName: 'جلسة باقة — إرفاق في القائمة وإرسال يدوي',
    assignmentMode: 'auto_attach_manual_send',
    matchScope: 'service_type',
    matchValue: 'package_session',
    priority: 40,
    triggerTiming: 'on_booking',
    dispatchChannels: ['whatsapp'],
    isActive: true,
    updatedBy: 'system_seed',
  },
];
