/**
 * Centralized Configuration & Localized Copy for "الملف الطبي السريع" (PatientQuickCardModal)
 * Strictly complies with Constitution Principle II (No Hardcoded Values)
 */

export const PATIENT_QUICK_CARD_CONFIG = {
  layout: {
    modalMaxWidth: 'w-[95vw] max-w-4xl lg:max-w-5xl',
    modalMaxHeight: 'max-h-[90vh]',
    contentPadding: 'p-6 sm:p-7',
    gridColumns: 'grid-cols-1 lg:grid-cols-12',
  },
  statusMap: {
    'Scheduled': {
      label: 'مجدول بالانتظار',
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    },
    'Open': {
      label: 'مفتوح',
      badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
    },
    'Checked In': {
      label: 'حاضر بالعيادة',
      badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    },
    'In Examination': {
      label: 'داخل غرفة الكشف',
      badgeClass: 'bg-blue-100 text-blue-900 border-blue-300',
    },
    'Closed': {
      label: 'مكتمل (تم إنهاء الكشف)',
      badgeClass: 'bg-slate-200 text-slate-800 border-slate-300',
    },
    'No-Show': {
      label: 'غياب (لم يحضر)',
      badgeClass: 'bg-rose-100 text-rose-900 border-rose-300',
    },
    'Cancelled': {
      label: 'ملغي',
      badgeClass: 'bg-zinc-200 text-zinc-700 border-zinc-300',
    },
  } as Record<string, { label: string; badgeClass: string }>,
  copy: {
    loadingText: 'جاري فتح بطاقة المريض والتحقق من الحسابات...',
    defaultErrorText: 'تعذر تحميل بيانات المريض.',
    statusUpdateError: 'فشل تحديث الحالة.',
    unexpectedError: 'حدث خطأ غير متوقع أثناء تحديث الحالة.',
    closeAriaLabel: 'إغلاق بطاقة المريض',
    copiedPatientIdNotice: 'تم نسخ رقم الملف الطبي إلى الحافظة ✓',
    copyIdTitle: 'اضغط لنسخ رقم الملف الطبي',
    actions: {
      whatsApp: 'واتساب',
      fullMedicalRecord: 'الملف الطبي الشامل',
    },
    tabs: {
      overview: 'إجراءات الكشف والمسار السريري',
      financial: 'المعاملات المالية والتحصيل',
    },
    encounter: {
      cardTitle: 'بيانات الكشف النشط اليوم',
      doctorLabel: 'الطبيب المعالج:',
      serviceLabel: 'نوع الخدمة الطبية:',
      tokenBadge: (seq: number) => `تذكرة الحجز #${seq}`,
      turnBadge: (turn: number) => `الدور الحالي #${turn}`,
      noActiveEncounter: 'لا يوجد موعد كشف نشط مسجل لهذا المريض اليوم.',
    },
    stepper: {
      title: 'إجراءات المسار السريري والدور:',
      currentStatusLabel: 'الحالة الحالية:',
      btnCheckIn: 'تسجيل الحضور',
      btnCheckInDone: 'تم تسجيل الحضور ✓',
      btnAdmit: 'إدخال للكشف',
      btnFinish: 'إنهاء الكشف',
      btnRevertWait: 'إعادة للانتظار',
      btnCancelCheckIn: 'إلغاء الحضور',
      btnNoShow: 'تسجيل غياب',
      tooltips: {
        checkIn: 'تسجيل حضور المريض في صالة الانتظار',
        admit: 'إدخال المريض إلى غرفة الكشف مع الطبيب',
        finish: 'إنهاء الكشف وإغلاق الموعد',
        revertWait: 'إعادة المريض إلى صالة الانتظار',
        cancelCheckIn: 'إلغاء الحضور وإعادة الموعد لمجدول',
        noShow: 'تسجيل غياب المريض',
      },
    },
    auditTrail: {
      cardTitle: 'سجل حجز الموعد والتدقيق الداخلي (Internal Audit)',
      bookingIdLabel: 'معرف الحجز:',
      scheduledDateLabel: 'تاريخ الموعد:',
      scheduledTimeLabel: 'الموعد الأصلي المجدول:',
      tokenSequenceLabel: 'تذكرة الحجز (Token):',
      actualArrivalLabel: 'تسجيل الحضور الفعلي:',
      notCheckedInYet: 'لم يسجل بعد',
      varianceLabel: 'فارق الحضور عن الموعد الأصلي:',
      onTime: 'حضر في موعده المحدد تماماً ✓',
      late: (min: number) => `حضر متأخراً +${min} دقيقة عن موعده المجدول`,
      early: (min: number) => `حضر مبكراً ${Math.abs(min)} دقيقة قبل موعده المجدول ✓`,
    },
    financialStation: {
      currentFeeTitle: 'الحساب المالي للزيارة الحالية',
      feePaid: 'مدفوع بالكامل ✓',
      feeUnpaid: 'غير مسدد ⚠️',
      feePartial: 'مسدد جزئياً',
      feeFree: 'مجاني ✓',
      feeInsurance: 'تأمين طبي',
      feeUnderReview: 'قيد المراجعة 💳',
      feeRefunded: 'مسترد',
      feeAmountLabel: 'رسوم الكشف الصافية:',
      discountSavedLabel: (amount: number) => `خصم -${amount} ج.م`,
      paidBreakdownLabel: (paid: number, remaining: number) =>
        `مدفوع ${paid} ج.م · متبقي ${remaining} ج.م`,
      printReceipt: 'طباعة الإيصال',
      debtAlertTitle: 'تنبيه مديونية سابقة مستحقة على المريض!',
      debtAlertBody: (debt: number) =>
        `يوجد رصيد متبقي غير مسدد في سجل الفواتير السابقة بقيمة ${debt} ج.م. يرجى التنسيق مع موظف الخزينة لتحصيل الرسوم السابقة.`,
      lifetimeTitle: 'سجل المريض التراكمي:',
      totalAppointments: 'عدد الزيارات الكلية',
      totalSpend: 'إجمالي الإنفاق التراكمي',
      outstandingBalance: 'الرصيد المستحق',
      currencyUnit: 'ج.م',
    },
    packages: {
      cardTitle: (count: number) => `الباقات العلاجية السارية (${count})`,
      btnIssue: 'إصدار باقة للمريض',
      noPackages: 'لا توجد باقات علاجية سارية لهذا المريض.',
      expiresOn: (date: string) => `سارية حتى ${date}`,
      quotaRemaining: (srvId: string, remaining: number, total: number) =>
        `${srvId}: ${remaining} / ${total} متبقية`,
    },
    financialTab: {
      noEncounterPayment: 'لا يوجد كشف محدد لتسجيل التحصيل المباشر عليه.',
      recentInvoicesTitle: 'آخر الفواتير المسجلة في ERPNext:',
      invoicePaid: 'مسدد بالكامل ✓',
      invoiceRemaining: (amount: number) => `متبقي: ${amount} ج.م`,
    },
  },
} as const;
