/**
 * Centralized Copy & Localization Dictionary for Services and Packages
 * Adheres to Constitution Principle II (No Hardcoded Strings in Code)
 */

export const SERVICES_COPY = {
  ar: {
    services: {
      // 3 Canonical Nutrition Services
      new_visit: 'كشف تغذية',
      '1st_revisit': 'متابعة تغذية أولى',
      '2nd_revisit': 'متابعة تغذية ثانية',

      // Consultation variants
      vip_visit: 'كشف استشاري مميز (VIP)',
      free_visit: 'كشف مجاني (استثنائي)',
      'SRV-COUNSELING': 'جلسة استشارة تغذية سريرية',

      // Diagnostic & Scans
      inbody_scan: 'فحص تكوين الجسم (InBody)',
      'SRV-INBODY-BASIC': 'تقييم مكونات الجسم (InBody الأساسي)',
      'SRV-INBODY-H40': 'تقييم مكونات الجسم الشامل (InBody H40)',
      'SRV-INBODY-OMRON-BF511': 'تقييم مكونات الجسم (Omron BF511)',
      'SRV-INBODY-770': 'فحص تكوين الجسم InBody 770',
      ecg: 'تخطيط قلب (ECG)',

      // Packages
      prod_VGuLP2wWqCwfU4: 'باقة VIP للمتابعة الشاملة',
      prod_VGuLKzWMT9TVVE: 'باقة المتابعة المكثفة',
      prod_VGuLgsySQx2YWO: 'باقة الرعاية الشاملة',
      prod_VGuLgXBRxzwktA: 'باقة التغذية الأساسية',
      'SRV-NUTRI-PLAN-VIP': 'خطة تغذية علاجية VIP',
      'SRV-NUTRI-PLAN-INT': 'خطة تغذية مكثفة',
      'SRV-NUTRI-PLAN-COMP': 'خطة تغذية علاجية شاملة',
      'SRV-NUTRI-PLAN-BASIC': 'خطة تغذية أساسية',
      'SRV-NUTRITION-PLAN': 'خطة تغذية شهرية',
      'pkg-basic': 'باقة التغذية الأساسية',
      'pkg-pro': 'باقة التغذية المتقدمة',
      'pkg-vip': 'باقة VIP الشاملة',

      // Online Care
      online_nutrition_program: 'جلسة رعاية وتغذية أونلاين',
    } as Record<string, string>,

    categories: {
      consultation: 'كشف تغذية',
      follow_up_1: 'متابعة أولى',
      follow_up_2: 'متابعة ثانية',
      vip: 'كشف VIP',
      free: 'مجاني',
      inbody_scan: 'فحص إنبودي',
      package: 'باقة متابعة',
      online: 'رعاية أونلاين',
      general: 'خدمة عيادة',
    },

    fallbacks: {
      defaultServiceName: 'كشف عيادة',
      unnamedPackage: 'باقة رعاية ومتابعة',
    },
  },

  en: {
    services: {
      // 3 Canonical Nutrition Services
      new_visit: 'Nutrition Consultation',
      '1st_revisit': 'Nutrition Follow-up 1',
      '2nd_revisit': 'Nutrition Follow-up 2',

      // Consultation variants
      vip_visit: 'VIP Consultation',
      free_visit: 'Free Consultation',
      'SRV-COUNSELING': 'Clinical Nutrition Counseling',

      // Diagnostic & Scans
      inbody_scan: 'InBody Body Composition Scan',
      'SRV-INBODY-BASIC': 'InBody Basic Assessment',
      'SRV-INBODY-H40': 'InBody H40 Comprehensive Assessment',
      'SRV-INBODY-OMRON-BF511': 'Omron BF511 Body Composition Assessment',
      'SRV-INBODY-770': 'InBody 770 Scan',
      ecg: 'Electrocardiogram (ECG)',

      // Packages
      prod_VGuLP2wWqCwfU4: 'VIP Comprehensive Care Package',
      prod_VGuLKzWMT9TVVE: 'Intensive Follow-up Package',
      prod_VGuLgsySQx2YWO: 'Complete Care Package',
      prod_VGuLgXBRxzwktA: 'Basic Nutrition Package',
      'SRV-NUTRI-PLAN-VIP': 'Therapeutic Nutrition Plan VIP',
      'SRV-NUTRI-PLAN-INT': 'Intensive Nutrition Plan',
      'SRV-NUTRI-PLAN-COMP': 'Comprehensive Nutrition Plan',
      'SRV-NUTRI-PLAN-BASIC': 'Basic Nutrition Plan',
      'SRV-NUTRITION-PLAN': 'Monthly Nutrition Plan',
      'pkg-basic': 'Basic Nutrition Package',
      'pkg-pro': 'Pro Nutrition Package',
      'pkg-vip': 'VIP Comprehensive Package',

      // Online Care
      online_nutrition_program: 'Online Nutrition Session',
    } as Record<string, string>,

    categories: {
      consultation: 'Consultation',
      follow_up_1: '1st Follow-up',
      follow_up_2: '2nd Follow-up',
      vip: 'VIP Visit',
      free: 'Free Visit',
      inbody_scan: 'InBody Scan',
      package: 'Package Unit',
      online: 'Online Care',
      general: 'Clinic Service',
    },

    fallbacks: {
      defaultServiceName: 'Clinic Service',
      unnamedPackage: 'Nutrition Care Package',
    },
  },
} as const;
