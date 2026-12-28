import type { AdminUiLocale } from '@/config/locale';

export interface PatientMergeCopy {
  readonly headerQuickButton: string;
  readonly title: string;
  readonly subtitle: string;
  readonly modeAbsorbLead: string;
  readonly modeMergePatients: string;
  readonly targetPatientLabel: string;
  readonly targetPatientBadge: string;
  readonly sourcePatientLabel: string;
  readonly sourceLeadLabel: string;
  readonly sourceLeadPlaceholder: string;
  readonly loadingLeads: string;
  readonly noLeadsFound: string;
  readonly loadingPreflight: string;
  readonly preflightErrorFallback: string;
  readonly survivorColumnTitle: string;
  readonly sourceColumnTitle: string;
  readonly syntheticBadge: string;
  readonly hasPortalLoginBadge: string;
  readonly countsTitle: string;
  readonly appointmentsCount: (n: number) => string;
  readonly vitalsCount: (n: number) => string;
  readonly invoicesCount: (n: number) => string;
  readonly subscriptionsCount: (n: number) => string;
  readonly filesCount: (n: number) => string;
  readonly localRecordsCount: (n: number) => string;
  readonly keepEmailLabel: string;
  readonly keepPhoneLabel: string;
  readonly useTargetValue: (val: string) => string;
  readonly useSourceValue: (val: string) => string;
  readonly notRecorded: string;
  readonly reasonLabel: string;
  readonly reasonPlaceholder: string;
  readonly confirmHint: (keyword: string) => string;
  readonly confirmKeyword: string;
  readonly submitBtn: string;
  readonly submittingBtn: string;
  readonly cancelBtn: string;
  readonly successTitle: string;
  readonly successSummary: (targetId: string, winningEmail: string | null) => string;
  readonly dispositionLabels: {
    readonly hard_merged: string;
    readonly deleted: string;
    readonly disabled_archived: string;
    readonly skipped: string;
  };
  readonly doneBtn: string;
}

const AR_COPY: PatientMergeCopy = {
  headerQuickButton: 'دمج حساب',
  title: 'دمج الحسابات وربط الدخول (Google / المكرر)',
  subtitle:
    'ضم حساب عميل غير مربوط (سجّل عبر Google) أو دمج ملف مريض مكرر في الملف الرئيسي مع نقل كافة المواعيد والفحوصات والفواتير.',
  modeAbsorbLead: 'ضم حساب Google / عميل غير مربوط',
  modeMergePatients: 'دمج ملف مريض مكرر',
  targetPatientLabel: 'الملف الطبي الرئيسي (الباقي)',
  targetPatientBadge: 'الملف الرئيسي الباقي',
  sourcePatientLabel: 'اختر ملف المريض المكرر (سيُدمج ويُزال/يُعطّل)',
  sourceLeadLabel: 'ابحث عن حساب العميل / Gmail غير المربوط (Lead)',
  sourceLeadPlaceholder: 'ابحث بالبريد الإلكتروني أو الاسم أو CUST...',
  loadingLeads: 'جارٍ البحث عن حسابات البوابة غير المربوطة...',
  noLeadsFound: 'لا توجد حسابات عملاء غير مربوطة مطابقة للبحث.',
  loadingPreflight: 'جارٍ فحص السجلات المرتبطة في ERPNext وقاعدة البيانات...',
  preflightErrorFallback: 'تعذر تحميل بيانات المعاينة قبل الدمج.',
  survivorColumnTitle: 'الملف الرئيسي (الباقي)',
  sourceColumnTitle: 'الحساب المصدر (سيُدمج)',
  syntheticBadge: 'بريد تلقائي',
  hasPortalLoginBadge: 'لديه دخول بوابة',
  countsTitle: 'السجلات المرتبطة التي ستجتمع في الملف الرئيسي',
  appointmentsCount: (n) => `${n} موعد`,
  vitalsCount: (n) => `${n} قياس`,
  invoicesCount: (n) => `${n} فاتورة`,
  subscriptionsCount: (n) => `${n} اشتراك`,
  filesCount: (n) => `${n} ملف`,
  localRecordsCount: (n) => `${n} سجل محلي (تقييمات / InBody / تحاليل)`,
  keepEmailLabel: 'البريد الإلكتروني المعتمد بعد الدمج (دخول Google / البوابة)',
  keepPhoneLabel: 'رقم الهاتف المعتمد بعد الدمج',
  useTargetValue: (val) => `الاحتفاظ بـ الرئيسي: ${val}`,
  useSourceValue: (val) => `اعتماد المصدر: ${val}`,
  notRecorded: 'غير مسجل',
  reasonLabel: 'سبب الدمج (اختياري — يُحفظ في سجل التدقيق)',
  reasonPlaceholder: 'مثال: المريض سجّل عبر Gmail قبل ربط ملف العيادة',
  confirmHint: (kw) => `اكتب كلمة (${kw}) لتأكيد تنفيذ الدمج:`,
  confirmKeyword: 'MERGE',
  submitBtn: 'تنفيذ الدمج الآمن الآن',
  submittingBtn: 'جارٍ نقل السجلات والدمج...',
  cancelBtn: 'إلغاء',
  successTitle: 'تم دمج الحسابين بنجاح!',
  successSummary: (targetId, winningEmail) =>
    winningEmail
      ? `تم توحيد كافة السجلات داخل الملف الرئيسي ${targetId} وتفعيل الدخول بالبريد ${winningEmail}.`
      : `تم توحيد كافة السجلات داخل الملف الرئيسي ${targetId}.`,
  dispositionLabels: {
    hard_merged: 'تم الدمج والحذف النهائي في ERPNext',
    deleted: 'تم حذف السجل المكرر نهائياً',
    disabled_archived: 'تم تعطيل وأرشفة السجل المكرر وتفريغ بريده بأمان',
    skipped: 'لا يتطلب تعديلاً',
  },
  doneBtn: 'إغلاق وتحديث',
};

const EN_COPY: PatientMergeCopy = {
  headerQuickButton: 'Merge Account',
  title: 'Merge Accounts & Link Login (Google / Duplicate)',
  subtitle:
    'Absorb an unlinked Google/Portal Lead customer or merge a duplicate patient chart into the surviving primary file with full clinical and billing transfer.',
  modeAbsorbLead: 'Absorb Unlinked Google / Lead',
  modeMergePatients: 'Merge Duplicate Patient',
  targetPatientLabel: 'Primary Patient File (Survivor)',
  targetPatientBadge: 'Surviving Primary File',
  sourcePatientLabel: 'Select Duplicate Patient (Will Be Merged/Archived)',
  sourceLeadLabel: 'Search Unlinked Portal Lead / Gmail Customer',
  sourceLeadPlaceholder: 'Search by Gmail, name, phone, or CUST ID...',
  loadingLeads: 'Searching unlinked portal leads...',
  noLeadsFound: 'No matching unlinked portal leads found.',
  loadingPreflight: 'Inspecting linked records across ERPNext and MariaDB...',
  preflightErrorFallback: 'Failed to load merge preflight inspection.',
  survivorColumnTitle: 'Surviving Primary',
  sourceColumnTitle: 'Source Account (To Merge)',
  syntheticBadge: 'Auto Email',
  hasPortalLoginBadge: 'Has Portal Login',
  countsTitle: 'Linked Records Consolidated Into Primary',
  appointmentsCount: (n) => `${n} appointments`,
  vitalsCount: (n) => `${n} vitals`,
  invoicesCount: (n) => `${n} invoices`,
  subscriptionsCount: (n) => `${n} subscriptions`,
  filesCount: (n) => `${n} files`,
  localRecordsCount: (n) => `${n} local clinical records (assessments / InBody / labs)`,
  keepEmailLabel: 'Canonical Email After Merge (Google / Portal Login)',
  keepPhoneLabel: 'Canonical Phone Number After Merge',
  useTargetValue: (val) => `Keep Primary: ${val}`,
  useSourceValue: (val) => `Use Source: ${val}`,
  notRecorded: 'Not recorded',
  reasonLabel: 'Merge Reason (Optional — Saved to Audit Log)',
  reasonPlaceholder: 'e.g., Patient signed in with Gmail before clinic chart was linked',
  confirmHint: (kw) => `Type (${kw}) to confirm merge execution:`,
  confirmKeyword: 'MERGE',
  submitBtn: 'Execute Audited Merge',
  submittingBtn: 'Transferring records & merging...',
  cancelBtn: 'Cancel',
  successTitle: 'Accounts Merged Successfully!',
  successSummary: (targetId, winningEmail) =>
    winningEmail
      ? `All records have been consolidated into ${targetId} with active login ${winningEmail}.`
      : `All records have been consolidated into ${targetId}.`,
  dispositionLabels: {
    hard_merged: 'Hard-merged & removed in ERPNext',
    deleted: 'Duplicate record deleted in ERPNext',
    disabled_archived: 'Duplicate disabled & archived with cleared email',
    skipped: 'No change needed',
  },
  doneBtn: 'Close & Refresh',
};

export function getPatientMergeCopy(locale: AdminUiLocale | string): PatientMergeCopy {
  return locale === 'en' ? EN_COPY : AR_COPY;
}
