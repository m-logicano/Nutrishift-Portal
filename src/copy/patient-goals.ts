import type { PatientPrimaryGoal } from '@/config/clinical-profile';

export interface PatientGoalCopyEntry {
  readonly label: string;
  readonly description: string;
}

export interface PatientGoalsCopy {
  readonly fieldLabel: string;
  readonly placeholder: string;
  readonly optionalHint: string;
  readonly clearLabel: string;
  readonly options: Readonly<Record<PatientPrimaryGoal, PatientGoalCopyEntry>>;
}

export const PATIENT_GOALS_COPY: Readonly<Record<'ar' | 'en', PatientGoalsCopy>> = {
  ar: {
    fieldLabel: 'الهدف الرئيسي من المتابعة',
    placeholder: 'اختر هدفك الصحي...',
    optionalHint: 'اختياري — يساعدنا على تجهيز الخطة والإرشادات المناسبة لك',
    clearLabel: 'إزالة الاختيار',
    options: {
      weight_loss: {
        label: 'إنقاص الوزن',
        description: 'خطة صحية لخسارة الدهون بشكل آمن ومستدام',
      },
      weight_gain: {
        label: 'زيادة الوزن',
        description: 'بناء الكتلة العضلية وزيادة الوزن بطريقة صحية',
      },
      maintenance: {
        label: 'تثبيت الوزن',
        description: 'الحفاظ على الوزن الحالي وتوازن الطاقة',
      },
      chronic_disease_nutrition: {
        label: 'تغذية الأمراض المزمنة',
        description: 'دعم غذائي علاجي للسكري، الضغط، الكوليسترول وغيرها',
      },
      healthy_lifestyle: {
        label: 'نمط حياة صحي',
        description: 'تحسين العادات الغذائية والطاقة اليومية والوقاية',
      },
    },
  },
  en: {
    fieldLabel: 'Primary Nutrition Goal',
    placeholder: 'Select your primary goal...',
    optionalHint: 'Optional — helps us tailor your plan and pre-diet resources',
    clearLabel: 'Clear selection',
    options: {
      weight_loss: {
        label: 'Weight Loss',
        description: 'Safe, sustainable fat loss and metabolic support',
      },
      weight_gain: {
        label: 'Weight Gain',
        description: 'Healthy weight and lean muscle gain',
      },
      maintenance: {
        label: 'Weight Maintenance',
        description: 'Maintain current weight and balanced energy',
      },
      chronic_disease_nutrition: {
        label: 'Chronic Disease Nutrition',
        description: 'Therapeutic nutrition for diabetes, BP, lipids & more',
      },
      healthy_lifestyle: {
        label: 'Healthy Lifestyle',
        description: 'Better daily habits, energy, and preventive wellness',
      },
    },
  },
} as const;

export function getPatientGoalsCopy(locale: string): PatientGoalsCopy {
  return locale === 'en' ? PATIENT_GOALS_COPY.en : PATIENT_GOALS_COPY.ar;
}
