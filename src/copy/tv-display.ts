/**
 * Centralized Arabic Copy Dictionary for TV Signage & Doctor Duty Telemetry
 * Path: src/copy/tv-display.ts
 */

export const tvDisplayCopy = {
  // Doctor Duty Telemetry (Design B)
  telemetry: {
    cardTitle: 'بيانات دوام الطبيب والعيادة',
    cardSubtitle: 'تحديث فوري عبر نظام البصمة وسجل العيادات',
    roomPrefix: 'عيادة:',
    activeDoctorTitle: 'طبيب العيادة الحالية',
    punchInTime: 'وقت البصمة:',
    shiftTimeline: 'مسار الدوام الفعلي اليوم',
    completedPercent: (pct: number) => `${pct}% منجز`,
    startLabel: 'البدء:',
    nowLabel: 'الآن:',
    endLabel: 'الانتهاء:',
    completedVisits: 'كشوفات أنجزت',
    waitingQueue: 'بالانتظار الآن',
    punctualityScore: 'التزام زمني',
    avgPace: 'متوسط وقت الكشف',
    minutesUnit: 'دقيقة',
    patientsUnit: 'مرضى',
    statuses: {
      in_consultation: '● دوام نشط / في الكشف',
      break: '🟡 استراحة قصيرة',
      delayed: '🔴 متأخر عن الدوام',
      duty_ended: '⚪ انتهى دوام اليوم',
    },
    actions: {
      requestBreak: 'طلب استراحة 10د',
      callNext: 'نداء الحالة التالية',
      endDuty: 'تسجيل خروج / إنهاء الدوام',
    },
    operationalStatus: {
      title: 'الحالة التشغيلية الحالية',
      inExamNote: 'كشف جاري مع مريض',
      noDelay: 'لا يوجد (على الموعد تماماً)',
      delayNotice: (min: number) => `تأخير تقريبي ${min} دقيقة`,
    },
  },

  // Patient Waiting Room TV Signage
  tv: {
    centerTitle: 'مركز نوتري شيفت للرعاية التغذوية',
    centerSubtitle: 'شاشة متابعة الطابور ودخول العيادات المباشرة',
    roomMonitorBadge: 'CURRENT ACTIVE CLINIC',
    doctorInRoom: 'الطبيب متواجد بالعيادة',
    doctorOnBreak: 'الطبيب في استراحة قصيرة',
    doctorDelayed: 'بانتظار وصول الطبيب',
    nowServingHeader: 'الرقم الحالي المطلوب للدخول الآن (NOW SERVING)',
    doorInstruction: (room: string) => `يرجى التوجه إلى الباب رقم ${room} مباشرة`,
    pleaseEnterDoor: (room: string) => `يرجى التوجه إلى الباب رقم ${room} مباشرة`,
    roomReadyForNext: 'العيادة جاهزة لاستقبال المريض التالي',
    clinicReadyForNext: 'العيادة جاهزة لاستقبال المريض التالي',
    noActiveConsultation: 'لا يوجد كشف جاري حالياً',
    consultationElapsedLabel: 'مدة الفحص الجاري',
    roomDutyLabel: 'دوام الطبيب',
    avgExamDuration: 'متوسط مدة الفحص:',
    completedCasesCount: 'عدد الحالات المكتملة:',
    liveQueueHeader: 'قائمة الانتظار الحالية',
    liveQueueSub: 'LIVE PATIENT QUEUE',
    waitingCount: (count: number) => `${count} مرضى`,
    nextInLineHeader: 'التالي للدخول مباشرة (يرجى الاستعداد)',
    estimatedWaitPrefix: 'وقت تقريبي: ~',
    estimatedWaitMinutes: (min: number) => `~${min} دقيقة`,
    statusInLounge: 'متواجد في الصالة',
    statusConfirming: 'تأكيد الحضور',
    statusCalling: 'جاري النداء...',
    mobileQrTitle: 'تابع دورك مباشرة عبر هاتفك الذكي',
    mobileQrSubtitle: 'امسح الرمز بكاميرا الجوال لمعرفة وقت الدخول الفعلي',
    kioskFullscreen: 'تفعيل وضع ملء الشاشة (Fullscreen TV)',
    kioskExitFullscreen: 'إلغاء وضع ملء الشاشة',
    chimeTestButton: 'تجربة جرس النداء الصوتي 🔔',
    chimeUnlockPrompt: 'انقر لتفعيل جرس وتنبيهات النداء الصوتي للمرضى 🔔',
    announcementsTitle: 'تنبيهات العيادة:',
    defaultMarqueeAnnouncements: [
      'يرجى من السادة المراجعين الكرام تجهيز بطاقة الهوية الوطنية والتحاليل المخبرية السابقة قبل الدخول للطبيب',
      'يرجى إبقاء الهواتف في وضع الصامت داخل صالة الانتظار للحفاظ على هدوء وراحة المرضى',
      'استشارات التغذية العلاجية ومتابعة القياسات متوفرة يومياً من 9 صباحاً حتى 8 مساءً',
    ],
  },
} as const;
