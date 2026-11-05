/**
 * Arabic Localization Dictionary for Notifications & Communications
 * Adheres to Principle II (No Hardcoded Values)
 */

export const NOTIFICATIONS_COPY_AR = {
  bell: {
    tooltip: 'الإشعارات',
    unreadCountLabel: 'إشعار غير مقروء',
  },
  drawer: {
    title: 'مركز الإشعارات',
    allTab: 'الكل',
    unreadTab: 'غير المقروءة',
    markAllAsRead: 'تحديد الكل كمقروء',
    emptyTitle: 'لا توجد إشعارات جديدة',
    emptyDescription: 'أنت مطلع على كل المستجدات! ستظهر الإشعارات الجديدة هنا فور وصولها.',
  },
  item: {
    markAsRead: 'تحديد كمقروء',
    dismiss: 'إخفاء',
    openAction: 'عرض التفاصيل',
    justNow: 'الآن',
    minutesAgo: 'منذ {m} دقيقة',
    hoursAgo: 'منذ {h} ساعة',
    daysAgo: 'منذ {d} يوم',
  },
  categories: {
    appointment: 'المواعيد والعيادة',
    clinical: 'الملف الطبي والتغذية',
    billing: 'الفواتير والمدفوعات',
    system: 'تنبيهات النظام',
    general: 'إشعارات عامة',
  },
  preferences: {
    title: 'تفضيلات قنوات التواصل والإشعارات',
    description: 'تحكم في القنوات التي تفضل استلام التنبيهات من خلالها.',
    inAppChannel: 'داخل المنصة (In-App)',
    whatsappChannel: 'واتساب (WhatsApp)',
    smsChannel: 'الرسائل النصية (SMS)',
    emailChannel: 'البريد الإلكتروني (Email)',
    quietHoursTitle: 'ساعات الهدوء (عدم الإزعاج)',
    saveSuccess: 'تم حفظ التفضيلات بنجاح',
  },
  templates: {
    appointmentDelayedTitle: 'تأخير في موعد الكشف',
    appointmentDelayedBody: 'عزيزي المريض، نود إعلامك بوجود تأخير قدره {minutes} دقيقة في موعدك مع {doctorName}. موعدك المتوقع الجديد هو {projectedTime}.',
    paymentReceiptTitle: 'إيصال دفع إلكتروني',
    paymentReceiptBody: 'تم استلام دفعتك بقيمة {amount} جنيه بنجاح للفاتورة رقم {invoiceId}.',
    dietPlanReadyTitle: 'الخطة الغذائية جاهزة',
    dietPlanReadyBody: 'قام أخصائي التغذية {doctorName} بتحديث خطتك الغذائية. يمكنك استعراضها الآن عبر حسابك.',
  },
} as const;
