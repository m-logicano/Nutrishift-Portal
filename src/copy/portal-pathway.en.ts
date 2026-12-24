export const PORTAL_PATHWAY_COPY_EN = {
  sectionEyebrow: 'Appointment & Clinical Pathway',
  stages: {
    in_session: {
      badge: 'Active Today',
      title: 'Your clinical session is scheduled for today',
      subtitleWithDoctor: (doctor: string, date: string, time: string) =>
        `Session with ${doctor} (${date} • ${time}). Complete any pending steps below.`,
    },
    upcoming: {
      badge: 'Upcoming Appointment',
      titleWithDays: (daysUntil: number) =>
        daysUntil === 1
          ? 'Your next clinical review is tomorrow'
          : `Your next clinical review is in ${daysUntil} days`,
      subtitleWithDoctor: (doctor: string, date: string, time: string) =>
        `Scheduled with ${doctor} on ${date} at ${time}. Complete your pre-visit checklist below.`,
    },
    missed_no_show: {
      badge: 'Missed Visit',
      title: 'You missed your last follow-up appointment',
      subtitle: 'Reschedule now to keep your nutritional adjustments on track.',
    },
    no_upcoming: {
      badge: 'No Upcoming Visit',
      title: 'Schedule your next follow-up visit',
      subtitle: 'Book your next consultation and keep your weight and waist measurements up to date.',
    },
  },
  vitalsCheck: {
    loggedLabel: (weight: number, date: string) =>
      `✓ Measurements logged (${weight} kg • ${date})`,
    loggedTodayLabel: (weight: number) =>
      `✓ Today's measurements logged (${weight} kg)`,
    missingLabel: 'No recent weight & waist measurements logged for this visit yet.',
    logNowBtn: '⚖️ Log Weight & Measurements',
    updateBtn: 'Update Measurements',
  },
  actions: {
    joinSession: 'Join Live Session',
    completeAssessment: 'Complete Pre-Visit Assessment',
    bookAppointment: 'Book New Appointment',
    rescheduleMissed: 'Reschedule Now',
    queueToken: (token: number) => `Queue #${token}`,
  },
} as const;
