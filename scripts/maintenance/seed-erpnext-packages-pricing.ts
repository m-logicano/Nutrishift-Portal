import { erpnext } from '../../src/lib/erpnext/client';
import { z } from 'zod';

const packagesPayload = [
  {
    id: 'prod_VGuLgXBRxzwktA',
    marketing_title_ar: 'باقة الأساس',
    marketing_title_en: 'Basic Package',
    marketing_subtitle_ar: 'لحياة صحية وتنسيق القوام',
    marketing_subtitle_en: 'For a healthy lifestyle and body shaping',
    page_content: JSON.stringify({
      key: 'basic',
      badge_ar: 'خطة شهرية مرنة',
      badge_en: 'Flexible Monthly Plan',
      popular: false,
      original_monthly_rate_usd: 33,
      pricing_matrix: {
        '1': { EGP: 598, SAR: 198, AED: 132, USD: 33 },
        '3': { EGP: 899, SAR: 299, AED: 199, USD: 49 },
        '6': { EGP: 1599, SAR: 599, AED: 349, USD: 89, badge_ar: 'توفير إضافي', badge_en: 'Extra Savings' },
        '12': { EGP: 2699, SAR: 999, AED: 599, USD: 159, badge_ar: 'أفضل قيمة', badge_en: 'Best Value' },
      },
      clinical_features_ar: [
        'تصميم خطة مرنة للوجبات وتحديثها شهرياً',
        'دعم فني طبي عبر واتساب خلال 48 ساعة',
        'تقييم ومتابعة شهرية مع أخصائي التغذية',
        'كتيب الوصفات الصحية لتسهيل الطبخ الصحي',
        'مناسبة للأصحاء وحالات خسارة أو زيادة الوزن البسيطة',
      ],
      clinical_features_en: [
        'Flexible meal plan design updated monthly',
        'Technical medical support via WhatsApp within 48 hours',
        'Monthly evaluation and follow-up with clinical dietitian',
        'Healthy recipe booklet for easy cooking',
        'Tailored for healthy individuals and basic weight management',
      ],
    }),
  },
  {
    id: 'prod_VGuLgsySQx2YWO',
    marketing_title_ar: 'باقة الرعاية الشاملة 🌟',
    marketing_title_en: 'Comprehensive Care Plan 🌟',
    marketing_subtitle_ar: 'للتغذية السليمة والحالات الخاصة والأمراض المزمنة',
    marketing_subtitle_en: 'Highly recommended medically for chronic conditions',
    page_content: JSON.stringify({
      key: 'comprehensive',
      badge_ar: 'الأكثر طلباً 🌟',
      badge_en: 'Most Popular 🌟',
      popular: true,
      original_monthly_rate_usd: 66,
      pricing_matrix: {
        '1': { EGP: 1132, SAR: 332, AED: 266, USD: 66 },
        '3': { EGP: 1699, SAR: 499, AED: 399, USD: 99 },
        '6': { EGP: 2999, SAR: 799, AED: 699, USD: 179, badge_ar: 'توفير إضافي', badge_en: 'Extra Savings' },
        '12': { EGP: 4899, SAR: 1499, AED: 1199, USD: 299, badge_ar: 'أفضل قيمة', badge_en: 'Best Value' },
      },
      clinical_features_ar: [
        'استشارة أونلاين بالفيديو (Google Meet / Zoom) شهرياً',
        'تحديث الخطة الغذائية مرتين شهرياً وفق استجابتك',
        'دعم فني طبي وتوجيه مستمر خلال 24 ساعة',
        'متابعة سريرية نصف شهرية لتدقيق التحاليل والقياسات',
        'إدارة طبية متخصصة للأمراض المزمنة (السكري، الغدة، تكيس المبايض)',
        'دمج التغذية العلاجية مع الأدوية لضمان الأمان الطبي الكامل',
      ],
      clinical_features_en: [
        'Monthly live video consultation (Google Meet / Zoom)',
        'Bi-weekly meal plan updates based on progress',
        'Continuous medical support and guidance within 24 hours',
        'Bi-weekly clinical audits for blood work and vitals',
        'Specialized medical management for chronic diseases (Diabetes, Thyroid, PCOS)',
        'Seamless integration of clinical nutrition with prescribed medications',
      ],
    }),
  },
  {
    id: 'prod_VGuLKzWMT9TVVE',
    marketing_title_ar: 'باقة المتابعة المكثفة',
    marketing_title_en: 'Intensive Care Plan',
    marketing_subtitle_ar: 'لتغيير العادات والتحفيز المستمر للوصول للهدف',
    marketing_subtitle_en: 'For maximum commitment, habit change and motivation',
    page_content: JSON.stringify({
      key: 'intensive',
      badge_ar: 'تحفيز والتزام أسبوعي',
      badge_en: 'Weekly Motivation',
      popular: false,
      original_monthly_rate_usd: 100,
      pricing_matrix: {
        '1': { EGP: 1798, SAR: 398, AED: 398, USD: 100 },
        '3': { EGP: 2699, SAR: 599, AED: 599, USD: 149 },
        '6': { EGP: 4899, SAR: 1099, AED: 1099, USD: 279, badge_ar: 'توفير إضافي', badge_en: 'Extra Savings' },
        '12': { EGP: 8299, SAR: 1999, AED: 1899, USD: 499, badge_ar: 'أفضل قيمة', badge_en: 'Best Value' },
      },
      clinical_features_ar: [
        'جلستان استشارة أونلاين بالفيديو شهرياً (كل أسبوعين)',
        'تحديث دوري للخطة أسبوعياً حسب تغير الوزن والمقاسات',
        'دعم فني وتوجيه سريع عبر واتساب خلال 8 ساعات',
        'تدقيق أسبوعي لاستبيان المتابعة وسلوكيات الأكل',
        'قوائم مشتريات ذكية وكتيبات التغذية لتسهيل التسوق',
        'معالجة ثبات الوزن وكسر حلقة الأكل العاطفي',
      ],
      clinical_features_en: [
        'Two live online video sessions monthly (every 2 weeks)',
        'Weekly nutrition plan updates adjusted to weight & body measurements',
        'Fast medical response and habit coaching within 8 hours',
        'Weekly audit of intake assessments and lifestyle logs',
        'Smart grocery shopping lists and healthy meal prep guides',
        'Targeted behavioral coaching to overcome plateaus and emotional eating',
      ],
    }),
  },
  {
    id: 'prod_VGuLP2wWqCwfU4',
    marketing_title_ar: 'باقة VIP النخبة',
    marketing_title_en: 'VIP Elite Concierge',
    marketing_subtitle_ar: 'إدارة صحية شاملة تناسب رجال الأعمال وأصحاب الجداول المزدحمة',
    marketing_subtitle_en: 'Elite executive healthcare management for busy professionals',
    page_content: JSON.stringify({
      key: 'vip',
      badge_ar: 'رعاية استثنائية لكبار الشخصيات',
      badge_en: 'VIP Elite Concierge',
      popular: false,
      original_monthly_rate_usd: 266,
      pricing_matrix: {
        '1': { EGP: 4132, SAR: 998, AED: 998, USD: 266 },
        '3': { EGP: 6199, SAR: 1499, AED: 1499, USD: 399 },
        '6': { EGP: 11199, SAR: 2699, AED: 2799, USD: 749, badge_ar: 'توفير إضافي', badge_en: 'Extra Savings' },
        '12': { EGP: 18899, SAR: 4999, AED: 4999, USD: 1299, badge_ar: 'أفضل قيمة', badge_en: 'Best Value' },
      },
      clinical_features_ar: [
        'جلستان استشارة بالفيديو أسبوعياً (8 جلسات شهرياً)',
        'تعديل فوري للخطة يومياً عند الحاجة (أثناء السفر والمناسبات)',
        'رد واستجابة فورية عبر واتساب خلال ساعة واحدة',
        'متابعة يومية لصيقة مع استشاري التغذية العلاجية',
        'تنسيق مباشر مع الأطباء المعالجين ومراجعة شاملة لجميع الفحوصات',
        'أولوية قصوى وخدمة كونسيرج مخصصة بالكامل',
      ],
      clinical_features_en: [
        'Two video consultations weekly (8 live sessions monthly)',
        'Same-day dynamic meal adjustments for business travel and dining out',
        'Immediate concierge response within 1 hour via WhatsApp',
        'Close daily oversight with Senior Clinical Nutrition Consultant',
        'Direct clinical coordination with primary care physicians and lab audits',
        'Highest executive priority with end-to-end bespoke concierge care',
      ],
    }),
  },
];

async function seed() {
  console.log('Seeding ERPNext Care Packages pricing matrix and features into Item.page_content...');
  const AnySchema = z.record(z.string(), z.unknown());

  for (const pkg of packagesPayload) {
    console.log(`Updating ${pkg.id}...`);
    const res = await erpnext.put(
      `/api/resource/Item/${encodeURIComponent(pkg.id)}`,
      AnySchema,
      {
        marketing_title_ar: pkg.marketing_title_ar,
        marketing_title_en: pkg.marketing_title_en,
        marketing_subtitle_ar: pkg.marketing_subtitle_ar,
        marketing_subtitle_en: pkg.marketing_subtitle_en,
        page_content: pkg.page_content,
      }
    );
    console.log(`Successfully updated ${pkg.id}:`, res.name);
  }
  console.log('ERPNext Care Packages Seeding Completed Successfully!');
}

seed().catch(err => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
