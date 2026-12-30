/**
 * Idempotent Resource Registry Seed Script: seed-resource-defaults.ts
 * Seeds default categories, migrates "25 Tips Before Starting Diet" into app_resources
 * with male/female variants, and seeds starter bilingual templates.
 * Run: pnpm seed:resources
 */
import fs from 'node:fs';
import path from 'node:path';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { RESOURCE_DEFAULT_CATEGORIES } from '@/config/resources';
import { messageTemplateRepo } from '@/modules/communications/infrastructure/templates/message-template.repo';
import { registeredAssetRepo } from '@/modules/resources/infrastructure/repos/registered-asset.repo';
import { resourceCategoryRepo } from '@/modules/resources/infrastructure/repos/resource-category.repo';
import { getMariaDbPool } from '@/server/db/pool';

function loadLocalEnv(): void {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadLocalEnv();

const MALE_TIPS_URL =
  process.env.SEED_WEIGHT_LOSS_TIPS_MALE_URL ||
  'https://drive.google.com/file/d/11Jpcj7g6isyu-LN7d14R1g8Giw8gis2Q/view?usp=drive_link';

const FEMALE_TIPS_URL =
  process.env.SEED_WEIGHT_LOSS_TIPS_FEMALE_URL ||
  'https://drive.google.com/file/d/1o2iKFaubxOELUlZp_7H3vmn6fNpFmgtc/view?usp=drive_link';

export async function seedResourceDefaults(): Promise<void> {
  const tenantId = getRequiredDefaultTenantId();
  const pool = getMariaDbPool();
  if (!pool) {
    throw new Error('[seed-resource-defaults] MariaDB pool is not available.');
  }

  const categoryDefs = [
    {
      slug: RESOURCE_DEFAULT_CATEGORIES.booksGuides,
      nameAr: 'الكتب والأدلة الإرشادية',
      nameEn: 'Books & Guides',
      descriptionAr: 'كتب PDF وأدلة تعليمية للمرضى مع دعم نسخ حسب النوع أو الهدف.',
      descriptionEn: 'PDF books and patient guides with sex/goal variants.',
      iconKey: 'book_open' as const,
      colorTone: 'forest' as const,
      sortOrder: 10,
      isActive: true,
    },
    {
      slug: RESOURCE_DEFAULT_CATEGORIES.assessments,
      nameAr: 'التقييمات والنماذج الطبية',
      nameEn: 'Clinical Assessments',
      descriptionAr: 'مرتبطة تلقائياً بجدول assessment_forms مع تعبئة مسبقة لبيانات المريض.',
      descriptionEn: 'Live-linked from assessment_forms with prefilled patient URLs.',
      iconKey: 'clipboard_list' as const,
      colorTone: 'indigo' as const,
      sortOrder: 20,
      isActive: true,
    },
    {
      slug: RESOURCE_DEFAULT_CATEGORIES.digitalProducts,
      nameAr: 'المنتجات والكتب الرقمية (المتجر)',
      nameEn: 'Digital Store Products',
      descriptionAr: 'مرتبطة تلقائياً بمنتجات ERPNext مع إمكانية تفعيل الصلاحية للعميل.',
      descriptionEn: 'Live-linked from ERPNext items with Customer entitlement support.',
      iconKey: 'package' as const,
      colorTone: 'ochre' as const,
      sortOrder: 30,
      isActive: true,
    },
    {
      slug: RESOURCE_DEFAULT_CATEGORIES.patientLinks,
      nameAr: 'روابط البوابة والخدمة الذاتية',
      nameEn: 'Portal & Self-Service Links',
      descriptionAr: 'روابط الحجز والقياسات ومنتجات العميل داخل البوابة.',
      descriptionEn: 'Direct links to booking, measurements, and portal sections.',
      iconKey: 'link' as const,
      colorTone: 'teal' as const,
      sortOrder: 40,
      isActive: true,
    },
    {
      slug: RESOURCE_DEFAULT_CATEGORIES.messageTemplates,
      nameAr: 'قوالب الرسائل الجاهزة',
      nameEn: 'Message Templates',
      descriptionAr: 'قوالب رسائل عربية وإنجليزية قابلة لإعادة الاستخدام مع متغيرات ديناميكية.',
      descriptionEn: 'Reusable AR/EN message templates with dynamic placeholders.',
      iconKey: 'message_square' as const,
      colorTone: 'amber' as const,
      sortOrder: 50,
      isActive: true,
    },
  ];

  const categories = new Map<string, string>();
  for (const def of categoryDefs) {
    const saved = await resourceCategoryRepo.upsert(tenantId, def, 'system_seed');
    categories.set(saved.slug, saved.id);
  }

  const booksCatId = categories.get(RESOURCE_DEFAULT_CATEGORIES.booksGuides)!;
  const tplCatId = categories.get(RESOURCE_DEFAULT_CATEGORIES.messageTemplates)!;

  // Seed default bilingual template for the 25 tips guide
  const existingTpl = await messageTemplateRepo.findBySlug(tenantId, 'weight-loss-25-tips-intro');
  const template =
    existingTpl ??
    (
      await messageTemplateRepo.upsert(
        tenantId,
        {
          slug: 'weight-loss-25-tips-intro',
          templateKey: 'resources.weight_loss_25_tips',
          isSystem: true,
          ownerModule: 'resources',
          direction: 'outbound_clinic_to_patient',
          categoryId: tplCatId,
          titleAr: 'إرسال دليل 25 نصيحة قبل بدء الدايت',
          titleEn: '25 Tips Before Starting Diet Delivery',
          supportedChannels: ['whatsapp', 'email', 'telegram', 'in_app'],
          subjectAr: 'دليلك المخصص: {{resourceTitle}}',
          subjectEn: 'Your Guide: {{resourceTitle}}',
          bodyAr: [
            'أهلاً {{patientName}}، شكراً لثقتك في عيادات نوتري شفت!',
            'جهزنالك "{{resourceTitle}}" المخصص لك قبل بدء الدايت.',
            'اضغط على الرابط التالي لبدء التحميل المباشر:',
            '{{resourceUrl}}',
            'نتمنى لك رحلة صحية موفقة!',
          ].join('\n'),
          bodyEn: [
            'Hi {{patientName}}, thank you for choosing NutriShift!',
            'Here is your personalized guide "{{resourceTitle}}" before starting your diet.',
            'Direct download link:',
            '{{resourceUrl}}',
            'Wishing you a healthy journey!',
          ].join('\n'),
          variablesHint: ['patientName', 'resourceTitle', 'resourceUrl'],
          requiredVariables: ['patientName', 'resourceTitle', 'resourceUrl'],
          channelOverrides: [],
          isActive: true,
        },
        { actorId: 'system_seed', actorRole: 'system' }
      )
    ).template;

  // Seed default bilingual template for sending Assessment Public Recommendations
  const existingRecTpl = await messageTemplateRepo.findBySlug(
    tenantId,
    'assessment-public-recommendations'
  );
  if (!existingRecTpl) {
    await messageTemplateRepo.upsert(
      tenantId,
      {
        slug: 'assessment-public-recommendations',
        templateKey: 'assessments.public_recommendations',
        isSystem: true,
        ownerModule: 'assessments',
        direction: 'outbound_clinic_to_patient',
        categoryId: tplCatId,
        titleAr: 'توصيات التقييم الإكلينيكي للمريض',
        titleEn: 'Clinical Assessment Recommendations',
        supportedChannels: ['whatsapp', 'email', 'telegram', 'sms', 'in_app'],
        subjectAr: 'توصيات التقييم الإكلينيكي — {{formTitle}}',
        subjectEn: 'Your Clinical Assessment Recommendations — {{formTitle}}',
        bodyAr: [
          'أهلاً بحضرتك يا {{salutation}}،',
          '',
          'بناءً على مراجعة {{formTitle}}، إليك أهم التوصيات الإكلينيكية والغذائية المخصصة لك:',
          '',
          '{{recommendations}}',
          '',
          'مع أطيب التمنيات بدوام الصحة — فريق نيوتري شيفت 🌿',
        ].join('\n'),
        bodyEn: [
          'Hello {{salutation}},',
          '',
          'Following the clinical review of your {{formTitle}}, here are your personalized recommendations:',
          '',
          '{{recommendations}}',
          '',
          'Wishing you continued health — NutriShift Care Team 🌿',
        ].join('\n'),
        variablesHint: [
          'salutation',
          'patientName',
          'formTitle',
          'recommendations',
          'practitionerName',
          'assessmentDate',
        ],
        requiredVariables: ['salutation', 'formTitle', 'recommendations'],
        channelOverrides: [],
        isActive: true,
      },
      { actorId: 'system_seed', actorRole: 'system' }
    );
  }

  // Seed the canonical registered book asset with male/female variants
  const existingBook = await registeredAssetRepo.findBySlug(tenantId, 'weight-loss-25-tips');
  if (!existingBook) {
    await registeredAssetRepo.upsert(
      tenantId,
      {
        categoryId: booksCatId,
        slug: 'weight-loss-25-tips',
        resourceKind: 'book',
        titleAr: '25 نصيحة قبل بدء الدايت',
        titleEn: '25 Tips Before Starting Diet',
        descriptionAr: 'دليل عملي مصمم قبل بداية خطة إنقاص الوزن بنسختين للرجال والسيدات.',
        descriptionEn: 'Practical pre-diet onboarding guide with male and female variants.',
        tags: ['weight_loss', 'onboarding', 'tips', 'diet'],
        defaultUrl: null,
        deliveryMode: 'direct_download',
        autoConvertDriveUrl: true,
        defaultTemplateId: template.id,
        metadata: {},
        isActive: true,
        variants: [
          {
            variantKey: 'male',
            labelAr: 'نسخة الرجال',
            labelEn: 'Male Edition',
            matchDimension: 'sex',
            matchValue: 'Male',
            url: MALE_TIPS_URL,
            priority: 10,
            isActive: true,
          },
          {
            variantKey: 'female',
            labelAr: 'نسخة السيدات',
            labelEn: 'Female Edition',
            matchDimension: 'sex',
            matchValue: 'Female',
            url: FEMALE_TIPS_URL,
            priority: 10,
            isActive: true,
          },
        ],
      },
      'system_seed'
    );
  }

  console.log(`[seed-resource-defaults] Seeded default categories, template, and book asset for tenant "${tenantId}".`);
}

if (typeof require !== 'undefined' && require.main === module) {
  seedResourceDefaults()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[seed-resource-defaults] Fatal error:', err);
      process.exit(1);
    });
}
