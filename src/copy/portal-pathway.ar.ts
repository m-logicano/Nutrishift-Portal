export const PORTAL_PATHWAY_COPY_AR = {
  sectionEyebrow: 'مسار الحجز والمتابعة الإكلينيكية',
  stages: {
    in_session: {
      badge: 'جلسة نشطة اليوم',
      title: 'موعدك مع الفريق الطبي اليوم',
      subtitleWithDoctor: (doctor: string, date: string, time: string) =>
        `جلستك مع ${doctor} (${date} • ${time}). تأكد من إتمام متطلبات الجلسة أدناه.`,
    },
    upcoming: {
      badge: 'موعد قادم مجدول',
      titleWithDays: (daysUntil: number) =>
        daysUntil === 1
          ? 'موعد مراجعتك القادم غداً'
          : `موعد مراجعتك القادم خلال ${daysUntil} أيام`,
      subtitleWithDoctor: (doctor: string, date: string, time: string) =>
        `الموعد مع ${doctor} بتاريخ ${date} الساعة ${time}. راجع متطلبات التجهيز قبل الجلسة.`,
    },
    missed_no_show: {
      badge: 'موعد فائت',
      title: 'فاتك موعد المتابعة الأخير',
      subtitle: 'يمكنك إعادة جدولة الموعد الآن لضمان استمرار متابعة خطتك الغذائية بدون انقطاع.',
    },
    no_upcoming: {
      badge: 'لا يوجد موعد قادم',
      title: 'احجز موعد متابعتك القادم',
      subtitle: 'ابدأ بحجز استشارتك القادمة وتأكد من تحديث وزنك ومقاساتك قبل المراجعة.',
    },
  },
  vitalsCheck: {
    loggedLabel: (weight: number, date: string) =>
      `✓ تم تسجيل قياساتك (${weight} كجم • ${date})`,
    loggedTodayLabel: (weight: number) =>
      `✓ تم تسجيل قياسات اليوم (${weight} كجم)`,
    missingLabel: 'لم يتم تسجيل قياسات حديثة للوزن ومحيط البطن والوسط بعد.',
    logNowBtn: '⚖️ سجّل وزنك ومقاساتك',
    updateBtn: 'تحديث القياس',
  },
  actions: {
    joinSession: 'دخول رابط الجلسة المباشرة',
    completeAssessment: 'استكمال التقييم قبل الموعد',
    bookAppointment: 'حجز موعد جديد',
    rescheduleMissed: 'إعادة جدولة الموعد الآن',
    queueToken: (token: number) => `رقم الدور: #${token}`,
  },
} as const;
