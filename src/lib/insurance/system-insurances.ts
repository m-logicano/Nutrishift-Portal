export interface InsurancePlanDefinition {
  id: string;
  name: string;
  category?: 'VIP' | 'Gold' | 'Silver' | 'Standard' | 'Syndicate';
}

export interface InsurancePayorDefinition {
  id: string;
  name: string;
  type: 'Insurance' | 'TPA' | 'Syndicate' | 'Corporate';
  plans: InsurancePlanDefinition[];
}

export const SYSTEM_INSURANCE_PAYORS: InsurancePayorDefinition[] = [
  {
    id: 'AXA',
    name: 'أكسا للتأمين (AXA)',
    type: 'Insurance',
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
    plans: [
      { id: 'GIG-PRESTIGE', name: 'Prestige Plan (خطة برستيج)', category: 'VIP' },
      { id: 'GIG-ELITE', name: 'Elite Care (إيليت كير)', category: 'Gold' },
      { id: 'GIG-PRIME', name: 'Prime Care (برايم كير)', category: 'Silver' },
      { id: 'GIG-ROYAL', name: 'Royal Plan (الخطة الملكية)', category: 'VIP' },
    ],
  },
  {
    id: 'MEDNET',
    name: 'ميدنت للرعاية الصحية (MedNet)',
    type: 'TPA',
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
    plans: [
      { id: 'PRIME-VIP', name: 'VIP Network (شبكة كبار الشخصيات)', category: 'VIP' },
      { id: 'PRIME-SUPER', name: 'Super Golden Network (الشبكة الذهبية الفائقة)', category: 'Gold' },
      { id: 'PRIME-GOLD', name: 'Golden Network (الشبكة الذهبية)', category: 'Gold' },
      { id: 'PRIME-SILVER', name: 'Silver Network (الشبكة الفضية)', category: 'Silver' },
    ],
  },
  {
    id: 'ALLIANZ',
    name: 'أليانز للتأمين (Allianz Egypt)',
    type: 'Insurance',
    plans: [
      { id: 'ALLIANZ-ELITE', name: 'Elite Care (إيليت كير)', category: 'VIP' },
      { id: 'ALLIANZ-BEST', name: 'Best Doctors (بست دكتورز)', category: 'Gold' },
      { id: 'ALLIANZ-CLASSIC', name: 'Classic Care (كلاسيك كير)', category: 'Silver' },
    ],
  },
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
    id: 'CORPORATE_DIRECT',
    name: 'شركة خاصة / تعاقد مباشر',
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
 * Returns available plans for a specific insurance payor name
 */
export function getPlansForPayor(payorName: string): InsurancePlanDefinition[] {
  if (!payorName) return [];
  const found = SYSTEM_INSURANCE_PAYORS.find(
    (p) => p.name.trim().toLowerCase() === payorName.trim().toLowerCase()
  );
  return found ? found.plans : [];
}
