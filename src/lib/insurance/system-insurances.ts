export interface InsurancePlanDefinition {
  id: string;
  name: string;
  category?: 'VIP' | 'Gold' | 'Silver' | 'Standard' | 'Syndicate';
}

export interface InsurancePayorDefinition {
  id: string;
  name: string;
  type: 'Insurance' | 'TPA' | 'Syndicate' | 'Corporate' | 'Government';
  plans: InsurancePlanDefinition[];
  hotline?: string;
  code?: string;
  notes?: string;
}

export const SYSTEM_INSURANCE_PAYORS: InsurancePayorDefinition[] = [
  // ==========================================
  // Direct Medical & Life Insurers
  // ==========================================
  {
    id: 'AXA',
    name: 'أكسا للتأمين (AXA)',
    type: 'Insurance',
    code: 'INS-AXA',
    hotline: '16363',
    plans: [
      { id: 'AXA-APLUS', name: 'Class A+ (VIP / Elite - تغطية شاملة)', category: 'VIP' },
      { id: 'AXA-A', name: 'Class A (Gold - ذهبية)', category: 'Gold' },
      { id: 'AXA-B', name: 'Class B (Silver - فضية)', category: 'Silver' },
      { id: 'AXA-C', name: 'Class C (Bronze - برونزية)', category: 'Standard' },
    ],
  },
  {
    id: 'BUPA',
    name: 'بوبا للرعاية الصحية (Bupa)',
    type: 'Insurance',
    code: 'INS-BUPA',
    hotline: '16816',
    plans: [
      { id: 'BUPA-GLOBAL', name: 'Global Elite (النخبة العالمية)', category: 'VIP' },
      { id: 'BUPA-PREMIER', name: 'Premier (الممتازة)', category: 'Gold' },
      { id: 'BUPA-CLASSIC', name: 'Classic (الكلاسيكية)', category: 'Silver' },
      { id: 'BUPA-ESSENTIAL', name: 'Essential (الأساسية)', category: 'Standard' },
    ],
  },
  {
    id: 'METLIFE',
    name: 'ميتلايف أليكو (MetLife)',
    type: 'Insurance',
    code: 'INS-METLIFE',
    hotline: '19791',
    plans: [
      { id: 'MET-PLATINUM', name: 'Platinum Plan (الخطة البلاتينية)', category: 'VIP' },
      { id: 'MET-GOLD', name: 'Gold Plan (الخطة الذهبية)', category: 'Gold' },
      { id: 'MET-SILVER', name: 'Silver Plan (الخطة الفضية)', category: 'Silver' },
      { id: 'MET-DIAMOND', name: 'Diamond VIP Plan (دياموند لكبار الشخصيات)', category: 'VIP' },
    ],
  },
  {
    id: 'MISR_INS',
    name: 'مصر للتأمين (Misr Insurance)',
    type: 'Insurance',
    code: 'INS-MISR',
    hotline: '19247',
    plans: [
      { id: 'MISR-1-SUPER', name: 'الدرجة الأولى ممتازة (First Class Superior)', category: 'VIP' },
      { id: 'MISR-1', name: 'الدرجة الأولى (First Class)', category: 'Gold' },
      { id: 'MISR-2', name: 'الدرجة الثانية (Second Class)', category: 'Silver' },
      { id: 'MISR-COMP', name: 'وثيقة الرعاية المتكاملة (Comprehensive Care)', category: 'Standard' },
    ],
  },
  {
    id: 'GIG',
    name: 'جي أي جي مصر (GIG Egypt)',
    type: 'Insurance',
    code: 'INS-GIG',
    hotline: '19363',
    plans: [
      { id: 'GIG-PRESTIGE', name: 'Prestige Plan (خطة برستيج)', category: 'VIP' },
      { id: 'GIG-ELITE', name: 'Elite Care (إيليت كير)', category: 'Gold' },
      { id: 'GIG-PRIME', name: 'Prime Care (برايم كير)', category: 'Silver' },
      { id: 'GIG-ROYAL', name: 'Royal Plan (الخطة الملكية)', category: 'VIP' },
    ],
  },
  {
    id: 'ALLIANZ',
    name: 'أليانز للتأمين (Allianz Egypt)',
    type: 'Insurance',
    code: 'INS-ALLIANZ',
    hotline: '19909',
    plans: [
      { id: 'ALLIANZ-ELITE', name: 'Elite Care (إيليت كير)', category: 'VIP' },
      { id: 'ALLIANZ-BEST', name: 'Best Doctors (بست دكتورز)', category: 'Gold' },
      { id: 'ALLIANZ-CLASSIC', name: 'Classic Care (كلاسيك كير)', category: 'Silver' },
    ],
  },
  {
    id: 'MOHANDES',
    name: 'المهندس للتأمين (Mohandes Insurance)',
    type: 'Insurance',
    code: 'INS-MOHANDES',
    hotline: '19163',
    plans: [
      { id: 'MOH-VIP', name: 'خطة كبار الشخصيات الشاملة (VIP Comprehensive)', category: 'VIP' },
      { id: 'MOH-GOLD', name: 'الدرجة الأولى الممتازة (First Class Gold)', category: 'Gold' },
      { id: 'MOH-SILVER', name: 'الدرجة الثانية الفضية (Standard Silver)', category: 'Silver' },
    ],
  },
  {
    id: 'DELTA_INS',
    name: 'الدلتا للتأمين (Delta Insurance)',
    type: 'Insurance',
    code: 'INS-DELTA',
    hotline: '19747',
    plans: [
      { id: 'DLT-ELITE', name: 'Delta Elite (دلتا إيليت - VIP)', category: 'VIP' },
      { id: 'DLT-PRIME', name: 'Delta Prime (دلتا برايم - Gold)', category: 'Gold' },
      { id: 'DLT-BASIC', name: 'Delta Standard (دلتا العادية - Silver)', category: 'Silver' },
    ],
  },
  {
    id: 'ROYAL_INS',
    name: 'رويال للتأمين (Royal Insurance Egypt)',
    type: 'Insurance',
    code: 'INS-ROYAL',
    hotline: '16424',
    plans: [
      { id: 'ROYAL-VIP', name: 'Royal Executive (الخطة التنفيذية الملكية)', category: 'VIP' },
      { id: 'ROYAL-GOLD', name: 'Royal Gold (الخطة الذهبية)', category: 'Gold' },
      { id: 'ROYAL-SILVER', name: 'Royal Silver (الخطة الفضية)', category: 'Silver' },
    ],
  },
  {
    id: 'SUEZ_CANAL_INS',
    name: 'قناة السويس للتأمين (Suez Canal Insurance)',
    type: 'Insurance',
    code: 'INS-SCI',
    hotline: '16292',
    plans: [
      { id: 'SCI-VIP', name: 'Special Care (الرعاية الخاصة VIP)', category: 'VIP' },
      { id: 'SCI-GOLD', name: 'Class A (الدرجة الأولى أ)', category: 'Gold' },
      { id: 'SCI-SILVER', name: 'Class B (الدرجة الثانية ب)', category: 'Silver' },
    ],
  },
  {
    id: 'WATANIA_INS',
    name: 'الشركة الوطنية للتأمين (Watania Insurance)',
    type: 'Insurance',
    code: 'INS-WATANIA',
    hotline: '16565',
    plans: [
      { id: 'WAT-VIP', name: 'Executive Care (الرعاية التنفيذية VIP)', category: 'VIP' },
      { id: 'WAT-GOLD', name: 'Golden Care (الرعاية الذهبية)', category: 'Gold' },
      { id: 'WAT-SILVER', name: 'Silver Care (الرعاية الفضية)', category: 'Silver' },
    ],
  },

  // ==========================================
  // TPAs (Third Party Claim Administrators)
  // ==========================================
  {
    id: 'GLOBEMED',
    name: 'جلوب ميد مصر (GlobeMed Egypt)',
    type: 'TPA',
    code: 'TPA-GLOBEMED',
    hotline: '19575',
    plans: [
      { id: 'GLOBE-TIER1', name: 'Tier 1 / 001 (VIP / Elite - كبار المستشفيات)', category: 'VIP' },
      { id: 'GLOBE-TIER2', name: 'Tier 2 / 002 (Gold - الشبكة الشاملة المعتمدة)', category: 'Gold' },
      { id: 'GLOBE-TIER3', name: 'Tier 3 / 003 (Silver - الشبكة الفضية الموسعة)', category: 'Silver' },
      { id: 'GLOBE-TIER4', name: 'Tier 4 / 004 (Standard - المراكز والعيادات القياسية)', category: 'Standard' },
      { id: 'GLOBE-EXEC', name: 'Executive Plan (الخطة التنفيذية لكبار الشخصيات)', category: 'VIP' },
    ],
  },
  {
    id: 'UNICARE',
    name: 'يوني كير مصر (Unicare Egypt)',
    type: 'TPA',
    code: 'TPA-UNICARE',
    hotline: '19389',
    plans: [
      { id: 'UNI-APLUS', name: 'Network A+ (VIP / Elite - الشبكة الماسية)', category: 'VIP' },
      { id: 'UNI-A', name: 'Network A (Gold - الشبكة الذهبية / الدرجة الأولى)', category: 'Gold' },
      { id: 'UNI-B', name: 'Network B (Silver - الشبكة الفضية / الدرجة الثانية)', category: 'Silver' },
      { id: 'UNI-C', name: 'Network C (Standard - الشبكة البرونزية / الاقتصادية)', category: 'Standard' },
      { id: 'UNI-CORP', name: 'Corporate Customized (عقود الشركات المخصصة)', category: 'Standard' },
    ],
  },
  {
    id: 'MEDRIGHT',
    name: 'ميدرايت لإدارة الخدمات الطبية (MedRight for Medical Claims)',
    type: 'TPA',
    code: 'TPA-MEDRIGHT',
    hotline: '19897',
    plans: [
      { id: 'MR-ELITE', name: 'Elite Network (شبكة إليت - VIP)', category: 'VIP' },
      { id: 'MR-PREMIUM', name: 'Premium Network (الشبكة الممتازة - Gold)', category: 'Gold' },
      { id: 'MR-CLASSIC', name: 'Classic Network (الشبكة الكلاسيكية - Silver)', category: 'Silver' },
      { id: 'MR-REGULAR', name: 'Regular Network (الشبكة الاقتصادية - Standard)', category: 'Standard' },
      { id: 'MR-BASIC', name: 'Basic Network (الشبكة الأساسية - Basic)', category: 'Standard' },
    ],
  },
  {
    id: 'MEDNET',
    name: 'ميدنت للرعاية الصحية (MedNet)',
    type: 'TPA',
    code: 'TPA-MEDNET',
    hotline: '19183',
    plans: [
      { id: 'MEDNET-A', name: 'Comprehensive Network A (الشبكة الشاملة أ)', category: 'Gold' },
      { id: 'MEDNET-B', name: 'Extended Network B (الشبكة الموسعة ب)', category: 'Silver' },
      { id: 'MEDNET-C', name: 'Standard Network C (الشبكة القياسية ج)', category: 'Standard' },
      { id: 'MEDNET-EXEC', name: 'Executive Plan (الخطة التنفيذية)', category: 'VIP' },
    ],
  },
  {
    id: 'NEXTCARE',
    name: 'الرعاية الصحية نكست كير (NextCare)',
    type: 'TPA',
    code: 'TPA-NEXTCARE',
    hotline: '19972',
    plans: [
      { id: 'NEXT-BLUE', name: 'Blue Diamond Network (شبكة بلو دايموند)', category: 'VIP' },
      { id: 'NEXT-DIAMOND', name: 'Diamond Network (الشبكة الماسية)', category: 'Gold' },
      { id: 'NEXT-GOLD', name: 'Gold Network (الشبكة الذهبية)', category: 'Gold' },
      { id: 'NEXT-SILVER', name: 'Silver Network (الشبكة الفضية)', category: 'Silver' },
    ],
  },
  {
    id: 'PRIME_HEALTH',
    name: 'برايم هيلث (Prime Health)',
    type: 'TPA',
    code: 'TPA-PRIME',
    hotline: '19383',
    plans: [
      { id: 'PRIME-VIP', name: 'VIP Network (شبكة كبار الشخصيات)', category: 'VIP' },
      { id: 'PRIME-SUPER', name: 'Super Golden Network (الشبكة الذهبية الفائقة)', category: 'Gold' },
      { id: 'PRIME-GOLD', name: 'Golden Network (الشبكة الذهبية)', category: 'Gold' },
      { id: 'PRIME-SILVER', name: 'Silver Network (الشبكة الفضية)', category: 'Silver' },
    ],
  },
  {
    id: 'CAREPLUS',
    name: 'كير بلس مصر (Care Plus Egypt)',
    type: 'TPA',
    code: 'TPA-CAREPLUS',
    hotline: '17144',
    plans: [
      { id: 'CP-VIP', name: 'VIP Executive Network (شبكة كبار الشخصيات)', category: 'VIP' },
      { id: 'CP-GOLD', name: 'First Class (الدرجة الأولى الذهبية)', category: 'Gold' },
      { id: 'CP-SILVER', name: 'Second Class (الدرجة الثانية الفضية)', category: 'Silver' },
      { id: 'CP-STANDARD', name: 'Standard Network (الشبكة العامة القياسية)', category: 'Standard' },
    ],
  },
  {
    id: 'INAYA',
    name: 'عناية مصر (Inaya Egypt)',
    type: 'TPA',
    code: 'TPA-INAYA',
    hotline: '19659',
    plans: [
      { id: 'INAYA-PREMIUM', name: 'Premium Class (الدرجة الممتازة - VIP)', category: 'VIP' },
      { id: 'INAYA-FIRST', name: 'First Class (الدرجة الأولى - Gold)', category: 'Gold' },
      { id: 'INAYA-STANDARD', name: 'Standard Class (الدرجة العادية - Silver)', category: 'Silver' },
    ],
  },
  {
    id: 'MEDMARK',
    name: 'ميدمارك للرعاية الطبية (Medmark TPA)',
    type: 'TPA',
    code: 'TPA-MEDMARK',
    hotline: '19274',
    plans: [
      { id: 'MM-COMP', name: 'Comprehensive VIP Network (الشبكة الشاملة كبار الشخصيات)', category: 'VIP' },
      { id: 'MM-EXTENDED', name: 'Extended Gold Network (الشبكة الموسعة)', category: 'Gold' },
      { id: 'MM-CORE', name: 'Core Silver Network (الشبكة الأساسية)', category: 'Silver' },
    ],
  },

  // ==========================================
  // Government / Universal Health Schemes
  // ==========================================
  {
    id: 'UHIA',
    name: 'الهيئة العامة للتأمين الصحي الشامل (UHIA)',
    type: 'Government',
    code: 'GOV-UHIA',
    hotline: '15344',
    plans: [
      { id: 'UHIA-STANDARD', name: 'التغطية الأساسية الإلزامية (Universal Basic Coverage)', category: 'Standard' },
      { id: 'UHIA-ENHANCED', name: 'التغطية التكميلية والخدمات الفندقية (Supplementary Tier)', category: 'VIP' },
    ],
  },

  // ==========================================
  // Professional Syndicates
  // ==========================================
  {
    id: 'SYNDICATE_DOCTORS',
    name: 'نقابة الأطباء (Medical Syndicate)',
    type: 'Syndicate',
    plans: [
      { id: 'DOC-PROJECT', name: 'مشروع علاج الأطباء وأسرهم (Standard)', category: 'Syndicate' },
      { id: 'DOC-TAKAFUL', name: 'وثيقة التكافل الصحي المميز (Enhanced)', category: 'Syndicate' },
    ],
  },
  {
    id: 'SYNDICATE_ENGINEERS',
    name: 'نقابة المهندسين (Engineers Syndicate)',
    type: 'Syndicate',
    plans: [
      { id: 'ENG-STANDARD', name: 'مشروع الرعاية الصحية الأساسي (Standard)', category: 'Syndicate' },
      { id: 'ENG-COMP', name: 'الرعاية التكميلية الشاملة (Comprehensive)', category: 'Syndicate' },
    ],
  },
  {
    id: 'SYNDICATE_PHARMACISTS',
    name: 'نقابة الصيادلة (Pharmacists Syndicate)',
    type: 'Syndicate',
    code: 'SYN-PHARM',
    plans: [
      { id: 'PHARM-PROJECT', name: 'مشروع علاج الصيادلة وأسرهم (Standard Care)', category: 'Syndicate' },
      { id: 'PHARM-TAKAFUL', name: 'الرعاية التكافلية التكميلية (Enhanced Takaful)', category: 'Syndicate' },
    ],
  },
  {
    id: 'SYNDICATE_COMMERCIAL',
    name: 'نقابة التجاريين (Commercial Professions Syndicate)',
    type: 'Syndicate',
    code: 'SYN-COMM',
    plans: [
      { id: 'COMM-PROJECT', name: 'مشروع الرعاية الصحية للتجاريين (Standard Care)', category: 'Syndicate' },
    ],
  },
  {
    id: 'SYNDICATE_LAWYERS',
    name: 'نقابة المحامين (Lawyers Syndicate)',
    type: 'Syndicate',
    code: 'SYN-LAW',
    plans: [
      { id: 'LAW-PROJECT', name: 'مشروع علاج المحامين وأسرهم (Standard Care)', category: 'Syndicate' },
    ],
  },

  // ==========================================
  // Corporate Direct Contracts
  // ==========================================
  {
    id: 'CORPORATE_DIRECT',
    name: 'شركة خاصة / تعاقد مباشر (Direct Corporate)',
    type: 'Corporate',
    plans: [
      { id: 'CORP-VIP', name: 'خطة الإدارة العليا (VIP Corporate)', category: 'VIP' },
      { id: 'CORP-STANDARD', name: 'خطة الموظفين العامة (Standard Corporate)', category: 'Standard' },
    ],
  },
];

/**
 * Returns names of all active insurance payors
 */
export function getInsurancePayorNames(): string[] {
  return SYSTEM_INSURANCE_PAYORS.map((p) => p.name);
}

/**
 * Returns available plans for a specific insurance payor name or ID with resilient matching
 */
export function getPlansForPayor(payorName: string): InsurancePlanDefinition[] {
  if (!payorName) return [];
  const normalized = payorName.trim().toLowerCase();
  const found = SYSTEM_INSURANCE_PAYORS.find(
    (p) => p.name.trim().toLowerCase() === normalized || p.id.toLowerCase() === normalized
  );
  return found ? found.plans : [];
}

/**
 * Resolves a canonical insurance payor definition by exact name or ID.
 */
export function findInsurancePayor(payorNameOrId: string): InsurancePayorDefinition | undefined {
  if (!payorNameOrId) return undefined;
  const normalized = payorNameOrId.trim().toLowerCase();
  return SYSTEM_INSURANCE_PAYORS.find(
    (p) => p.name.trim().toLowerCase() === normalized || p.id.toLowerCase() === normalized
  );
}

const PAYOR_TYPE_BADGE_CLASSES: Record<InsurancePayorDefinition['type'], string> = {
  Insurance: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  TPA: 'bg-purple-50 text-purple-700 border-purple-200',
  Syndicate: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Corporate: 'bg-amber-50 text-amber-800 border-amber-200',
  Government: 'bg-sky-50 text-sky-700 border-sky-200',
};

export interface InsuranceComboboxOption {
  value: string;
  label: string;
  subtitle?: string;
  badge?: string;
  badgeClassName?: string;
  keywords?: readonly string[];
}

/**
 * Maps canonical SYSTEM_INSURANCE_PAYORS to SearchableCombobox options.
 */
export function getInsurancePayorOptions(
  typeLabels: Record<InsurancePayorDefinition['type'], string>,
  formatPlansCount: (count: number) => string
): InsuranceComboboxOption[] {
  return SYSTEM_INSURANCE_PAYORS.map((payor) => {
    const subtitleParts = [
      payor.code,
      payor.hotline ? `☎ ${payor.hotline}` : undefined,
      formatPlansCount(payor.plans.length),
    ].filter(Boolean);

    return {
      value: payor.name,
      label: payor.name,
      subtitle: subtitleParts.join(' · '),
      badge: typeLabels[payor.type],
      badgeClassName: PAYOR_TYPE_BADGE_CLASSES[payor.type],
      keywords: [payor.id, payor.code ?? '', payor.type, typeLabels[payor.type], payor.hotline ?? ''],
    };
  });
}

const PLAN_CATEGORY_BADGE_CLASSES: Record<NonNullable<InsurancePlanDefinition['category']>, string> = {
  VIP: 'bg-amber-50 text-amber-800 border-amber-200',
  Gold: 'bg-yellow-50 text-yellow-800 border-yellow-200',
  Silver: 'bg-slate-100 text-slate-700 border-slate-200',
  Standard: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Syndicate: 'bg-teal-50 text-teal-700 border-teal-200',
};

/**
 * Maps plans for a canonical insurance payor to SearchableCombobox options.
 */
export function getInsurancePlanOptions(payorNameOrId: string): InsuranceComboboxOption[] {
  return getPlansForPayor(payorNameOrId).map((plan) => ({
    value: plan.name,
    label: plan.name,
    badge: plan.category,
    badgeClassName: plan.category ? PLAN_CATEGORY_BADGE_CLASSES[plan.category] : undefined,
    keywords: [plan.id, plan.category ?? ''],
  }));
}
