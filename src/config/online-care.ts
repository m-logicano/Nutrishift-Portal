export const ONLINE_CARE_CONFIG = {
  routes: {
    root: '/admin/online-care',
    sessions: '/admin/online-care/sessions',
    assessments: '/admin/online-care/assessments',
    plans: '/admin/online-care/plans',
  },
  meetingProviders: {
    default: 'google_meet' as const,
    fallbackUrlTemplate: 'https://meet.google.com/new',
  },
  slaHours: {
    basic: 48,
    comprehensive: 24,
    intensive: 8,
    vip: 1,
  },
  telehealthAppointmentType: 'Telehealth Nutrition Consultation',
  pagination: {
    defaultPageSize: 25,
    maxPageSize: 100,
  },
} as const;
