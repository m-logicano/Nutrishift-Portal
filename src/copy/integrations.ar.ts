export const INTEGRATIONS_COPY_AR = {
  statuses: {
    pending: 'قيد المزامنة',
    synced: 'مرتبط بنجاح',
    failed: 'فشل الربط',
  },
  actions: {
    retrySync: 'إعادة محاولة المزامنة',
    retrySuccess: 'تمت مزامنة ملف المريض مع النظام الخارجي بنجاح.',
    retryQueued: 'تمت جدولة إعادة المزامنة في الخلفية.',
  },
  errors: {
    invalidInput: 'بيانات طلب المزامنة غير صالحة.',
    patientNotFound: 'لم يتم العثور على ملف المريض في السجل الطبي.',
    targetNotConfigured: 'لم يتم تفعيل الربط لهذا النظام في إعدادات العيادة.',
    syncFailed: 'تعذر مزامنة الحساب مع MdiDiet في الوقت الحالي.',
  },
} as const;
