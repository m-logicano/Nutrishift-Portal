import type { PlanDefinition, PlanTier } from './types';

/**
 * Single source of truth for all plan definitions and limits.
 * Matching the exact plans offered on the Nutrishift portal.
 */
export const PLANS: Record<PlanTier, PlanDefinition> = {
  starter: {
    id: 'starter',
    nameAr: 'الباقة الأساسية',
    nameEn: 'Starter Plan',
    subAr: 'تنسيق القوام والنزول البسيط',
    priceEGP: 1500,
    priceUSD: 49,
    stripePriceId: process.env.STRIPE_PRICE_STARTER || '',
    popular: false,
    features: [
      'خطة تغذية إكلينيكية مخصصة وفق أهدافك',
      'تحديث وتعديل شهري على جدول الوجبات',
      'متابعة القياسات والمؤشرات الأيضية في البوابة',
      'دعم خلال 48 ساعة للاستفسارات السريعة',
    ],
    limits: {
      aiTokensPerDay: 1000,
      appointmentsPerMonth: 2,
      supportResponseHours: 48,
    },
  },
  vip: {
    id: 'vip',
    nameAr: 'باقة الرعاية الشاملة 🌟',
    nameEn: 'Comprehensive Care (VIP)',
    subAr: 'للأمراض المزمنة (مقاومة إنسولين، غدة، تكيس مبايض)',
    priceEGP: 2900,
    priceUSD: 99,
    stripePriceId: process.env.STRIPE_PRICE_VIP || '',
    popular: true,
    badge: 'الأكثر طلباً',
    features: [
      'تحديث الخطة مرتين شهرياً وفق تطور التحاليل',
      'استشارة فيديو شهرية مباشرة مع الطبيب',
      'بروتوكول ضبط هرمونات الشبع ومقاومة الإنسولين',
      'دعم طبي مستمر خلال 24 ساعة عبر الواتساب',
      'دخول كامل لمكتبة الكتب والأدوات الرقمية',
    ],
    limits: {
      aiTokensPerDay: 5000,
      appointmentsPerMonth: 4,
      supportResponseHours: 24,
    },
  },
  intensive: {
    id: 'intensive',
    nameAr: 'باقة المتابعة المكثفة',
    nameEn: 'Intensive Tracking',
    subAr: 'تغيير العادات وكسر الثبات العنيد',
    priceEGP: 4500,
    priceUSD: 149,
    stripePriceId: process.env.STRIPE_PRICE_INTENSIVE || '',
    popular: false,
    features: [
      'تحديث الخطة أسبوعياً حسب نتائج التحاليل',
      'جلستان استشارة فيديو أونلاين شهرياً',
      'دعم سريع ومباشر خلال 8 ساعات',
      'تنسيق مباشر مع فحوصات ومختبرات الدم',
    ],
    limits: {
      aiTokensPerDay: 10000,
      appointmentsPerMonth: 8,
      supportResponseHours: 8,
    },
  },
  elite: {
    id: 'elite',
    nameAr: 'باقة النخبة (VIP Elite)',
    nameEn: 'VIP Elite Plan',
    subAr: 'رعاية يومية لرجال الأعمال وصعوبة الالتزام',
    priceEGP: 12000,
    priceUSD: 399,
    stripePriceId: process.env.STRIPE_PRICE_ELITE || '',
    popular: false,
    badge: 'VIP Elite',
    features: [
      'تحديث يومي وفق جدول سفرك ومطاعمك',
      'دعم طارئ ومباشر خلال 60 دقيقة',
      'جلستان أونلاين أسبوعياً مع الفريق الاستشاري',
      'تنسيق متكامل مع طبيبك المعالج',
    ],
    limits: {
      aiTokensPerDay: 50000,
      appointmentsPerMonth: 999,
      supportResponseHours: 1,
    },
  },
};

export function getPlanById(id: string): PlanDefinition | null {
  return PLANS[id as PlanTier] || null;
}

export function getAllPlans(): PlanDefinition[] {
  return Object.values(PLANS);
}
