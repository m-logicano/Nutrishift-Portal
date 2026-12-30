/**
 * Arabic Localization & Copy Dictionary for Permissions & General Settings
 * Location: src/copy/settings.ts
 */

import type { PermissionDomain, PermissionKey, PermissionRiskLevel } from '@/config/permissions';

export const DOMAIN_LABELS: Record<PermissionDomain, { title: string; description: string; icon: string }> = {
  clinical: {
    title: 'العمليات الإكلينيكية والعيادة',
    description: 'المواعيد، طابور الانتظار، السجلات الطبية، وملاحظات الكشف الطبي',
    icon: 'Stethoscope',
  },
  financial: {
    title: 'الشؤون المالية والخزينة',
    description: 'الفواتير، تحصيل المدفوعات، المرتجعات، وتقفيل الوردية اليومية',
    icon: 'Receipt',
  },
  catalog: {
    title: 'كتالوج الخدمات والباقات',
    description: 'الخدمات العلاجية، الباقات، وتخصيصات أسعار الأطباء وعقود العمولات',
    icon: 'Package2',
  },
  admin: {
    title: 'إدارة النظام والأمان',
    description: 'الإعدادات العامة للعيادة، مصفوفة الصلاحيات، وإدارة حسابات الطاقم',
    icon: 'ShieldAlert',
  },
};

export const RISK_LEVEL_LABELS: Record<PermissionRiskLevel, { label: string; badgeVariant: 'secondary' | 'gold' | 'destructive' }> = {
  standard: {
    label: 'قراءة / قياسي',
    badgeVariant: 'secondary',
  },
  operational: {
    label: 'إجراء تشغيلي',
    badgeVariant: 'gold',
  },
  critical: {
    label: 'حرج / مالي / أمان',
    badgeVariant: 'destructive',
  },
};

export const ROLE_LABELS: Record<string, { title: string; description: string }> = {
  admin: {
    title: 'مدير النظام (Super Admin)',
    description: 'صلاحيات كاملة وشاملة لإدارة كافة أقسام المنظومة وحسابات الطاقم',
  },
  clinic_manager: {
    title: 'مدير العيادة',
    description: 'الإشراف على العمليات اليومية والمالية ومراجعة تقفيلات الورديات',
  },
  dietitian: {
    title: 'أخصائي التغذية الإكلينيكية',
    description: 'إجراء الكشف الطبي، كتابة الحميات والأنظمة الغذائية وطلب الفحوصات',
  },
  receptionist: {
    title: 'موظف الاستقبال',
    description: 'تسجيل المرضى، حجز المواعيد، وإصدار الفواتير وتحصيل المدفوعات',
  },
  nurse: {
    title: 'طاقم التمريض',
    description: 'أخذ القياسات الحيوية، قياسات InBody وتنظيم دخول المرضى للعيادة',
  },
  accountant: {
    title: 'المحاسب المالي',
    description: 'إدارة الخزينة، تدقيق الإيرادات والتحصيلات، ومستحقات الأطباء',
  },
};

export const PERMISSION_COPY: Record<PermissionKey, { title: string; description: string }> = {
  // Clinical
  'clinical:appointments:read': {
    title: 'عرض المواعيد وجدول الحجوزات',
    description: 'الاطلاع على تقويم المواعيد ومكتب الاستقبال دون إمكانية التعديل',
  },
  'clinical:appointments:create': {
    title: 'حجز مواعيد جديدة',
    description: 'إنشاء حجوزات جديدة للمرضى واختيار الفترات المتاحة',
  },
  'clinical:appointments:reschedule': {
    title: 'تعديل ونقل المواعيد',
    description: 'تغيير مواعيد الحجوزات ونقلها لأطباء أو فترات أخرى',
  },
  'clinical:appointments:cancel': {
    title: 'إلغاء المواعيد',
    description: 'إلغاء مواعيد المرضى مع تسجيل سبب الإلغاء في السجل',
  },
  'clinical:appointments:delete': {
    title: 'حذف المواعيد نهائياً',
    description: 'الحذف النهائي للمواعيد الخالية من أي سجلات مالية أو سريرية مرتبطة (إجراء حرج)',
  },
  'clinical:queue:call': {
    title: 'نداء المريض ودخوله للغرفة',
    description: 'تحديث حالة المريض إلى قيد الكشف وتغيير رقمه في شاشة الانتظار',
  },
  'clinical:queue:manage': {
    title: 'إدارة وترتيب طابور الانتظار',
    description: 'تأجيل أو تقديم دور المريض وإدارة حالات الحضور بالعيادة',
  },
  'clinical:medical_records:read': {
    title: 'الاطلاع على السجلات الطبية',
    description: 'عرض الملاحظات السريرية، قياسات InBody، وتاريخ الزيارات السابقة',
  },
  'clinical:medical_records:write': {
    title: 'تدوين الملاحظات والخطط الطبية',
    description: 'كتابة الأنظمة الغذائية وتحديث قياسات المريض ورفع المستندات',
  },
  'clinical:medical_records:export': {
    title: 'تصدير وتحميل الملفات الطبية',
    description: 'تنزيل التقارير الطبية الكاملة وقياسات المرضى كملفات PDF/Excel',
  },
  'clinical:patients:deactivate': {
    title: 'تعطيل وإعادة تفعيل حسابات المرضى',
    description: 'تعطيل ملف المريض وإيقاف دخول البوابة وإبطال الجلسات النشطة مع حماية الحسابات العائلية',
  },
  'clinical:patients:delete': {
    title: 'حذف ملفات المرضى غير المرتبطة',
    description: 'الحذف النهائي لملفات المرضى التي لا تحتوي على سجلات طبية أو مالية مرتبطة (إجراء حرج)',
  },
  'clinical:service_reports:create': {
    title: 'تسجيل تقارير الخدمات التشخيصية',
    description: 'إنشاء مسودات تقارير InBody والخدمات الطبية وربطها بالفواتير أو الباقات',
  },
  'clinical:service_reports:extract': {
    title: 'استخراج نتائج التقارير بالذكاء الاصطناعي',
    description: 'رفع مستندات InBody وتشغيل الاستخراج الآلي أو إدخال قراءات شاشة الجهاز',
  },
  'clinical:service_reports:verify': {
    title: 'اعتماد ومزامنة تقارير الخدمات',
    description: 'مراجعة واعتماد تقارير الخدمات الإكلينيكية وترحيلها إلى ملف المريض وERPNext',
  },
  'clinical:service_reports:amend': {
    title: 'تعديل تقارير الخدمات المعتمدة',
    description: 'إجراء تعديلات موثقة على التقارير المعتمدة مع تسجيل سجل التعديلات الإكلينيكي',
  },
  'clinical:service_reports:sync': {
    title: 'إعادة محاولة مزامنة تقارير الخدمات',
    description: 'إعادة تشغيل المزامنة الفاشلة مع سجل قياسات InBody أو نظام ERPNext',
  },
  'clinical:inbody:read': {
    title: 'عرض سجل قياسات InBody للمريض',
    description: 'الاطلاع على سجل تقييمات مكونات الجسم والكتلة العضلية والدهون المعتمدة',
  },
  'clinical:investigations:read': {
    title: 'عرض التحاليل والأشعة والتقارير التشخيصية',
    description: 'الاطلاع على طلبات التحاليل والنتائج المستخرجة ومنحنيات المؤشرات الحيوية للمرضى',
  },
  'clinical:investigations:order': {
    title: 'طلب تحاليل وأشعة للمرضى',
    description: 'إنشاء طلبات الفحوصات الخارجية وإصدار نماذج الطلب المطبوعة وروابط الرفع للمرضى',
  },
  'clinical:investigations:ingest': {
    title: 'رفع واستخراج ملفات التحاليل والأشعة',
    description: 'رفع مستندات الفحوصات الخارجية وتشغيل الاستخراج الذكي وربطها بالطلبات القائمة',
  },
  'clinical:investigations:verify': {
    title: 'اعتماد نتائج التحاليل والأشعة',
    description: 'مراجعة واعتماد نتائج الفحوصات وترحيل المؤشرات الحيوية وسجل Marely HMS',
  },
  'clinical:investigations:amend': {
    title: 'تعديل نتائج التحاليل المعتمدة',
    description: 'إجراء تعديلات موثقة على تقارير التحاليل والأشعة المعتمدة مع تسجيل سجل التدقيق',
  },
  'clinical:investigations:catalog_manage': {
    title: 'إدارة كتالوج التحاليل والمعدلات المرجعية',
    description: 'إضافة وتعديل الفحوصات والمرادفات والوحدات والقيم المرجعية ومجموعات الطلب',
  },
  'clinical:investigations:export': {
    title: 'تصدير وطباعة تقارير الفحوصات المعتمدة',
    description: 'إصدار وطباعة تقارير الفحوصات المعتمدة وأوراق طلب التحاليل للمرضى',
  },
  'clinical:communications:read': {
    title: 'عرض سجل التواصل والرسائل للمريض',
    description: 'الاطلاع على الرسائل المباشرة والآلية وحالة جاهزية القنوات وسير العمل للمريض',
  },
  'clinical:communications:send': {
    title: 'إرسال رسائل وموارد مباشرة للمرضى',
    description: 'إرسال رسائل مباشرة عبر واتساب والبريد وSMS وتيليجرام وإشعارات البوابة مع إدراج الموارد',
  },
  'clinical:workflows:trigger': {
    title: 'تشغيل مسارات العمل يدوياً للمريض',
    description: 'إطلاق مسارات الأتمتة المسموح بتشغيلها يدوياً من ملف المريض',
  },

  // Financial
  'financial:invoices:read': {
    title: 'الاطلاع على الفواتير وسجل الخزينة',
    description: 'عرض قائمة الفواتير وحالات السداد والمبالغ المستحقة',
  },
  'financial:invoices:create': {
    title: 'إصدار الفواتير المالية',
    description: 'إنشاء فواتير مقابل الخدمات الطبية والباقات العلاجية',
  },
  'financial:payments:collect': {
    title: 'تحصيل المدفوعات النقدية والإلكترونية',
    description: 'تسجيل سندات القبض وتأكيد استلام المبالغ من المرضى',
  },
  'financial:refunds:execute': {
    title: 'تنفيذ المرتجعات المالية وإلغاء القيود',
    description: 'إرجاع المبالغ للمرضى وإلغاء الفواتير المسددة (إجراء مالي حرج)',
  },
  'financial:closeout:submit': {
    title: 'تسليم وتقفيل الوردية اليومية',
    description: 'إنشاء تقرير ختام الوردية ومطابقة النقدية الفعلية مع المسجل',
  },
  'financial:closeout:audit': {
    title: 'اعتماد وتدقيق تقفيلات الخزينة',
    description: 'المراجعة الإدارية والترحيل النهائي لوردية الخزينة إلى الإدارة',
  },
  'financial:accruals:view': {
    title: 'الاطلاع على مستحقات وعمولات الأطباء',
    description: 'عرض تقارير نسب الاستشاريين والأرباح المحققة من الكشوفات',
  },
  'financial:reports:export': {
    title: 'تصدير التقارير المالية والضريبية',
    description: 'تحميل جداول الإيرادات التفصيلية وإحصائيات الدخل',
  },

  // Catalog
  'catalog:services:read': {
    title: 'عرض كتالوج الخدمات والأسعار',
    description: 'الاطلاع على قائمة الخدمات المتاحة وأسعارها المعلنة',
  },
  'catalog:services:manage': {
    title: 'إدارة وتعديل كتالوج الخدمات',
    description: 'إضافة خدمات جديدة أو تعديل الأسعار الرسمية ومدد الكشوفات',
  },
  'catalog:packages:manage': {
    title: 'إدارة الباقات والاشتراكات العلاجية',
    description: 'إنشاء وتحديث الباقات متعددة الجلسات وتحديد شروط صلاحيتها',
  },
  'catalog:practitioners:customize': {
    title: 'تخصيص أسعار الأطباء وعقود العمولات',
    description: 'ربط الأطباء بخدمات محددة وتحديد نسب الاستحقاق المالي',
  },
  'catalog:discounts:manage': {
    title: 'إدارة الخصومات والعروض المؤقتة',
    description: 'إنشاء وتعديل وتفعيل قواعد الخصم المؤقت على الخدمات لفترة محددة',
  },
  'catalog:resources:read': {
    title: 'تصفح مكتبة الموارد والأصول',
    description: 'عرض الكتب والأدلة والتقييمات والمنتجات الرقمية وقوالب الرسائل وإدراجها للمرضى',
  },
  'catalog:resources:manage': {
    title: 'إدارة مكتبة الموارد والأصول والقوالب',
    description: 'إنشاء وتعديل وأرشفة الكتب والنسخ المخصصة والتصنيفات وقوالب الرسائل المركزية',
  },

  // Admin
  'admin:settings:general': {
    title: 'تعديل الإعدادات العامة للعيادة',
    description: 'ساعات العمل الرسمية، الفترات الزمنية الافتراضية، وقيم الحجز السريع',
  },
  'admin:settings:privileges': {
    title: 'إدارة وتعديل مصفوفة الصلاحيات',
    description: 'تخصيص وتعديل الصلاحيات الممنوحة لكل دور وظيفي في المنظومة',
  },
  'admin:settings:staff_roles': {
    title: 'إدارة أدوار واستثناءات الطاقم',
    description: 'تعيين الأدوار الوظيفية لمستخدمي العيادة ومنح الاستثناءات الفردية',
  },
  'admin:settings:audit_logs': {
    title: 'الاطلاع على سجل الأمان والعمليات',
    description: 'مراجعة كافة عمليات التعديل الحساسة وجلسات المحاكاة',
  },
  'admin:ops:telemetry': {
    title: 'الاطلاع على خوادم ومؤشرات النظام',
    description: 'مراقبة حالة اتصال الخوادم وتكامل ERPNext وقاعدة بيانات Redis',
  },
  'admin:impersonation:assume': {
    title: 'محاكاة الأدوار والمعاينة الحية (View As)',
    description: 'التبديل المؤقت لعرض المنظومة بصلاحيات أي دور أو موظف للاختبار والدعم',
  },
  'admin:ai:read': {
    title: 'عرض منصة الذكاء الاصطناعي والوسائط',
    description: 'الاطلاع على مزودي الذكاء الاصطناعي وحالة المفاتيح وإحصائيات الاستهلاك',
  },
  'admin:ai:manage_providers': {
    title: 'إدارة مخططات مزودي الذكاء الاصطناعي',
    description: 'إنشاء وتعديل مخططات المزودين وحقول الاعتماد وتعيينات البروتوكول (صلاحية عليا)',
  },
  'admin:ai:manage_accounts': {
    title: 'إدارة مفاتيح الذكاء الاصطناعي للعيادة',
    description: 'إضافة وتدوير مفاتيح الحسابات المخصصة للعيادة والفروع واختبار اتصالها',
  },
  'admin:ai:manage_shared_vault': {
    title: 'إدارة الخزينة المشتركة وتوزيع العيادات',
    description: 'إضافة الحسابات العالمية والمشتركة وتعيينها للعيادات وتحديد حصص الاستهلاك',
  },
  'admin:ai:manage_profiles': {
    title: 'إدارة ملفات توجيه الذكاء الاصطناعي والبدائل',
    description: 'إعداد سلاسل البدائل الافتراضية وتخصيص نماذج الاستخراج والمحادثة للعيادة',
  },
  'admin:communications:templates_manage': {
    title: 'إدارة قوالب الرسائل الموحدة',
    description: 'تعديل قوالب الرسائل الأساسية والمخصصة، القنوات المتعددة، واستعادة النسخ السابقة',
  },
};

export const SETTINGS_COPY = {
  generalSettingsTitle: 'الإعدادات العامة والتحكم',
  generalSettingsDesc: 'المركز الرئيسي للتحكم بالعيادة، إدارة الصلاحيات، الطاقم، وسجلات التدقيق.',
  navGroups: {
    identityOps: 'الهوية والتشغيل',
    staffRoles: 'الطاقم والصلاحيات',
    securitySystem: 'الأمان والتكاملات',
  },
  domainGroups: {
    facility: {
      title: 'إعدادات المنشأة والتشغيل',
      subtitle: 'إدارة الملف التعريفي للمنشأة، شاشات صالة الانتظار، سياسات وقواعد الحجز، والعملات وأسعار الصرف',
    },
    staff: {
      title: 'إدارة الطاقم والصلاحيات',
      subtitle: 'مصفوفة الأدوار والصلاحيات، إدارة حسابات الطاقم، جدول دوام الورديات، والعطلات الرسمية',
    },
    security: {
      title: 'الأمان والتكاملات والنظام',
      subtitle: 'سجل العمليات والأمان، بوابات الربط والتكاملات الخارجية، وملف تكوين وتشخيص النظام',
    },
  },
  tabs: {
    general: 'الملف التعريفي والمنشأة',
    branches: 'فروع ومقرات المنشأة',
    queueDisplay: 'صالة الانتظار والشاشات',
    bookingPolicies: 'سياسات وقواعد الحجز',
    currencies: 'العملات وأسعار الصرف',
    companies: 'الشركات وجهات العمل',
    occupations: 'المهن وألقاب المخاطبة',
    assessments: 'نماذج وقواعد التقييم',
    privileges: 'مصفوفة الأدوار والصلاحيات',
    staff: 'إدارة الطاقم والأدوار',
    portalUsers: 'حسابات بوابة العملاء',
    holidays: 'العطلات الرسمية',
    audit: 'سجل العمليات والأمان',
    integrations: 'بوابات الربط والتكاملات',
    system: 'ملف التكوين والتشخيص',
  },
  tabDescriptions: {
    general: 'إدارة هوية الشركة والمقر القانوني، الشعار، والبيانات الرسمية الموحدة للمنشأة',
    branches: 'إدارة الفروع والمقرات الفيزيائية، مواعيد فتح وإغلاق الأبواب، وغرف الكشف ومراكز التكلفة',
    queueDisplay: 'ضبط معايير وتوقيتات طابور الانتظار وتنبيهات الطبيب وشريط إعلانات شاشة التلفزيون',
    bookingPolicies: 'تحديد مدد الكشوفات، الفواصل الزمنية، المهل المسموحة للإلغاء وقيم الحجز المسبق',
    assessments: 'إدارة وتخصيص استبيانات التقييم الإكلينيكية، قواعد التعيين التلقائي، والمزامنة مع ERPNext',
    currencies: 'إدارة العملة الرسمية للمنشأة، العملات المدعومة وتحديث أسعار الصرف (FX Rates)',
    privileges: 'إدارة وتخصيص مصفوفة الصلاحيات الممنوحة للأدوار الوظيفية المختلفة',
    staff: 'إدارة حسابات مستخدمي المنظومة وتعيين أدوار الطاقم والاستثناءات',
    portalUsers: 'متابعة حسابات العملاء والمرضى على البوابة (Website Users)',
    holidays: 'جدول العطلات الرسمية والإجازات السنوية المعتمدة للمركز الطبي',
    audit: 'مراجعة كافة عمليات التعديل الحساسة وسجلات الدخول والأمان',
    integrations: 'متابعة الحالة الحية لاتصال ERPNext، خادم Redis، وبوابات المراسلة والدفع',
    system: 'معاينة ملف التكوين الخام (JSON Schema) وإعادة مزامنة الذاكرة المؤقتة',
  },
  saveSuccess: 'تم حفظ وتحديث الإعدادات بنجاح.',
  saveError: 'فشل في حفظ التعديلات. يرجى مراجعة تفاصيل الخطأ.',
  profile: {
    title: 'بيانات وهوية العيادة الرسمية',
    desc: 'البيانات المعروضة على الفواتير، التذاكر، وصفحة الحجز العامة للمرضى.',
    nameAr: 'اسم العيادة (بالعربية)',
    nameEn: 'اسم العيادة (بالإنجليزية)',
    legalName: 'الاسم القانوني للشركة / المؤسسة',
    taxId: 'الرقم الضريبي (VAT / Tax ID)',
    commercialRegister: 'رقم السجل التجاري',
    phone: 'رقم الهاتف الأساسي',
    phoneSecondary: 'رقم هاتف إضافي / أرضي',
    whatsapp: 'رقم الواتساب الرسمي',
    email: 'البريد الإلكتروني للعيادة',
    supportEmail: 'بريد الدعم والاستقبال',
    website: 'الموقع الإلكتروني',
    addressStreet: 'عنوان الشارع والمقر الرئيسي',
    city: 'المدينة / المحافظة',
    country: 'الدولة',
    googleMapsUrl: 'رابط الموقع على خرائط Google',
    operatingHoursTitle: 'مواعيد فتح وإغلاق المقر الفيزيائي',
    operatingHoursDesc: 'تحدد فترة فتح أبواب المركز واستقبال المراجعين.',
    doorsOpen: 'فتح الأبواب (صباحاً)',
    doorsClose: 'إغلاق الأبواب (مساءً)',
    defaultDuration: 'مدة الكشف الافتراضية (بالدقائق)',
    saveButton: 'حفظ الملف التعريفي للمنشأة',
  },
  branches: {
    title: 'فروع ومقرات المنشأة والتشغيل',
    desc: 'إدارة الفروع الفيزيائية التابعة للمنشأة، تحديد مواعيد العمل لكل مقر، وتخصيص غرف الكشف ومراكز التكلفة.',
    addBranchButton: 'إضافة فرع جديد',
    primaryBadge: 'الفرع الرئيسي',
    activeStatus: 'نشط',
    inactiveStatus: 'غير نشط',
    roomsCount: 'غرف الكشف',
    roomsCountSuffix: 'غرف',
    costCenterLabel: 'مركز التكلفة بـ ERPNext',
    operatingHoursLabel: 'أوقات العمل واستقبال المراجعين',
    workingDaysLabel: 'أيام العمل',
    dialog: {
      createTitle: 'إضافة فرع فيزيائي جديد',
      editTitle: 'تعديل بيانات الفرع',
      nameAr: 'اسم الفرع (بالعربية)',
      nameEn: 'اسم الفرع (بالإنجليزية)',
      code: 'رمز الفرع (الكود المختصر، مثل: MDI, ZAY)',
      isPrimary: 'تعيين كفرع رئيسي افتراضي للمنظومة',
      isActive: 'الفرع نشط ومتاح للحجز',
      phone: 'رقم هاتف الاستقبال المباشر للفرع',
      whatsapp: 'رقم واتساب الخاص بالفرع (اختياري)',
      whatsappHint: 'يستخدم رقم واتساب العيادة العام تلقائياً إذا تُرك فارغاً',
      addressStreet: 'عنوان المقر التفصيلي',
      city: 'المدينة / المحافظة',
      googleMapsUrl: 'رابط الموقع على خرائط Google',
      doorsOpen: 'فتح الأبواب (صباحاً)',
      doorsClose: 'إغلاق الأبواب (مساءً)',
      costCenter: 'مركز التكلفة في ERPNext',
      roomsSectionTitle: 'غرف الكشف والوحدات السريرية (Service Units)',
      addRoomButton: 'إضافة غرفة كشف',
      roomNameAr: 'اسم الغرفة (مثال: عيادة كشف 1)',
      roomType: 'نوع الوحدة السريرية',
      roomTypes: {
        consultation: 'عيادة كشف واستشارة',
        inbody: 'غرفة فحص InBody',
        procedure: 'غرفة إجراءات وسحب عينات',
        triage: 'غرفة فرز وقياسات حيوية',
      },
      serviceUnitDocName: 'اسم الوحدة في ERPNext (Healthcare Service Unit)',
      saveButton: 'حفظ بيانات الفرع',
      cancelButton: 'إلغاء',
    },
    alerts: {
      createdSuccess: 'تم إضافة الفرع الجديد بنجاح.',
      updatedSuccess: 'تم تحديث بيانات الفرع بنجاح.',
      deletedSuccess: 'تم حذف الفرع بنجاح.',
      cannotDeletePrimary: 'لا يمكن حذف الفرع الرئيسي للمنظومة.',
      confirmDelete: 'هل أنت متأكد من رغبتك في حذف هذا الفرع؟',
    },
  },
  queueDisplay: {
    title: 'إعدادات صالة الانتظار والشاشة الرقمية',
    desc: 'ضبط خوارزميات التنبؤ بموعد الكشف وتخصيص شريط التنبيهات المباشر للتلفزيون.',
    openTvButton: 'فتح شاشة التلفزيون المباشرة',
    timingTitle: 'معايير حساب الانتظار وتنبيهات تأخير الأطباء',
    projectionWindowRank: 'نطاق التأكيد عالي الدقة (الترتيب في الطابور)',
    delayThreshold: 'حد تنبيه التأخير (بالدقائق)',
    turnaroundBuffer: 'الفارق الزمني بين المراجعين (دقائق)',
    adaptivePacingTitle: 'حساب وتيرة الكشف التكيفية (Adaptive Pacing Multiplier)',
    minSamples: 'الحد الأدنى للكشوفات لتفعيل الوتيرة',
    minDuration: 'الحد الأدنى لتقدير الكشف (دقائق)',
    maxDuration: 'الحد الأقصى لتقدير الكشف (دقائق)',
    marqueeTitle: 'عنوان شريط التنبيهات المتحرك',
    marqueeSpeed: 'سرعة تحريك الشريط (بالثواني)',
    announcementsTitle: 'شريط التنبيهات وإرشادات صالة الانتظار',
    addAnnouncement: 'إضافة تنبيه جديد',
    publicNotesTitle: 'ملاحظات وتعليمات الانتظار العامة',
    saveButton: 'حفظ إعدادات الصالة والشاشات',
  },
  bookingPolicies: {
    title: 'سياسات وقواعد الحجز',
    desc: 'الضوابط التشغيلية للمواعيد وقيم الإلغاء والمهل الزمنية لحجز المرضى.',
    defaultDuration: 'المدة الافتراضية للخدمة (دقائق)',
    slotInterval: 'الفاصل الزمني لشبكة المواعيد (دقائق)',
    advanceHorizon: 'أقصى مدى للحجز المستقبلي (بالأيام)',
    cancellationCutoff: 'الحد الأدنى لساعات إلغاء الموعد قبل بدئه',
    reschedulingCutoff: 'الحد الأدنى لساعات إعادة جدولة الموعد',
    slotHoldTimeout: 'مهلة حجز المقعد المؤقت أثناء الدفع (بالدقائق)',
    leadTimeSectionTitle: 'مهلة الحجز المسبق حسب قناة الحجز (بالدقائق)',
    leadTimeSectionDesc:
      'الحد الأدنى من الدقائق المطلوب قبل موعد اليوم الحالي لإظهار الخانات المتاحة لكل قناة.',
    leadTimeChannels: {
      staff: {
        label: 'حجز الاستقبال والطاقم (دقائق)',
        hint: '0 دقيقة يسمح بالحجز الفوري (Walk-in) في أي وقت متاح خلال الدوام.',
      },
      patient_portal: {
        label: 'بوابة المريض المسجل (دقائق)',
        hint: 'مهلة التحضير قبل السماح للمريض بالحجز الذاتي لنفس اليوم (افتراضياً 30 دقيقة).',
      },
      public: {
        label: 'صفحة الحجز العامة (دقائق)',
        hint: 'مهلة التحضير لحجوزات الزوار عبر الرابط العام لنفس اليوم (افتراضياً 30 دقيقة).',
      },
    },
    autoConfirm: 'تأكيد الحجوزات الإلكترونية تلقائياً دون انتظار مراجعة الاستقبال',
    intakeTitle: 'القيم الافتراضية لتسجيل المراجع السريع',
    defaultSex: 'الجنس الافتراضي',
    defaultCountry: 'الدولة الافتراضية',
    defaultCustomerGroup: 'فئة العميل الافتراضية',
    saveButton: 'حفظ سياسات الحجز',
  },
  manualPayments: {
    title: 'قنوات وطرق الدفع اليدوي المباشر (مصر)',
    desc: 'إدارة حسابات ومحافظ التحويل المباشر (إنستاباي، فودافون كاش، تحويل بنكي) لإتاحة الدفع المسبق للمرضى وتأكيد الحجز الفوري.',
    enableAdvancePayments: 'تفعيل خيار الدفع المسبق على قسيمة الحجز الإلكتروني',
    addChannelBtn: 'إضافة قناة تحويل جديدة',
    channelNameLabel: 'اسم القناة / الخدمة',
    channelTypeLabel: 'نوع القناة',
    types: {
      instapay: 'إنستاباي (InstaPay)',
      vodafone_cash: 'فودافون كاش / محفظة إلكترونية',
      bank_transfer: 'تحويل بنكي مباشر (CIB / البنك الأهلي)',
      other: 'أخرى',
    },
    accountIdentifierLabel: 'عنوان التحويل / رقم المحفظة / IBAN',
    accountIdentifierPlaceholder: 'مثال: user@instapay أو رقم الهاتف',
    accountHolderLabel: 'اسم المستلم / صاحب الحساب',
    paymentUrlLabel: 'رابط الدفع المباشر (اختياري)',
    qrCodeUrlLabel: 'مسار / رابط رمز QR (اختياري)',
    instructionsLabel: 'إرشادات التحويل للمريض',
    activeToggle: 'مفعلة للحجز',
    saveSuccess: 'تم تحديث قنوات الدفع اليدوي بنجاح.',
  },
  currencies: {
    title: 'العملات وأسعار الصرف (FX Rates)',
    desc: 'تحديد العملة الأساسية للحسابات وإدارة أسعار تحويل العملات الإضافية.',
    baseCurrency: 'العملة الأساسية المعتمدة للمنشأة',
    supportedCurrencies: 'العملات المقبولة في المنظومة',
    fxRatesTitle: 'جدول أسعار صرف العملات مقابل العملة الأساسية',
    decimalPrecision: 'عدد الخانات العشرية المعروضة',
    saveButton: 'حفظ إعدادات العملات وأسعار الصرف',
  },
  integrations: {
    title: 'بوابات الربط والخدمات الخارجية',
    desc: 'مراقبة اتصال المنظومة بالخدمات الأساسية وبوابات التواصل والمدفوعات.',
    erpnext: 'نظام ERPNext Healthcare',
    redis: 'خادم الذاكرة السريعة Redis',
    communicationsVault: 'بوابات المراسلة والرسائل',
    communicationsVaultDesc: 'إدارة حسابات Meta WhatsApp وTwilio وخدمات البريد الإلكتروني.',
    openVault: 'الانتقال لبوابات المراسلة',
    paymentGateways: 'بوابات الدفع الإلكتروني',
    paymentGatewaysDesc: 'ربط بوابات الدفع الإلكتروني وفواتير Stripe وPayPal.',
  },
  systemDiagnostics: {
    title: 'ملف التكوين العام وتشخيص النظام',
    desc: 'معاينة مباشرة لهيكل JSON المخزن في ERPNext Note وإدارة الذاكرة المؤقتة.',
    resyncButton: 'إعادة المزامنة وتفريغ الذاكرة المؤقتة',
    resyncSuccess: 'تم تفريغ كاش Redis وإعادة تحميل التكوين من ERPNext بنجاح.',
    jsonPreview: 'معاينة كائن التكوين الحي (Live JSON Schema)',
  },
  impersonation: {
    bannerTitle: 'وضع المحاكاة والمعاينة نشط',
    bannerNotice: 'تتصفح حالياً بصلاحية:',
    exitButton: 'إنهاء المحاكاة والعودة كمدير',
    restrictedAlert: 'غير مصرح: لا يمكن تنفيذ هذه العملية أثناء وضع المحاكاة.',
  },
  privileges: {
    superAdminLockedBadge: 'مغلق لمدير النظام',
    superAdminImmutableFeedback:
      'صلاحيات مدير النظام (Super Admin) شاملة وثابتة ولا يمكن تعديلها أو سحب أي منها.',
    superAdminImmutableBanner:
      'يمتلك مدير النظام (Super Admin) جميع صلاحيات المنظومة بشكل دائم ولا يمكن تعطيل أي صلاحية منه.',
  },
};
