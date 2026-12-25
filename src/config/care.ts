/**
 * Centralized configuration for Clinical Case Follow-ups & Multi-Channel Care Hub (متابعة الحالات)
 * Adheres strictly to Constitution Principle II (No Hardcoded Values)
 */

export const CARE_CONFIG = {
  modalities: {
    online: 'online-care' as const,
    clinic: 'physical-clinic' as const,
  },
  routes: {
    root: '/admin',
    online: {
      root: '/admin/online-care',
      sessions: '/admin/online-care/sessions',
      assessments: '/admin/online-care/assessments',
      plans: '/admin/online-care/plans',
    },
    clinic: {
      root: '/admin/clinic-care',
      sessions: '/admin/clinic-care/sessions',
      assessments: '/admin/clinic-care/assessments',
      plans: '/admin/clinic-care/plans',
    },
    vitals: {
      root: '/admin/vitals',
    },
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
  pagination: {
    defaultPageSize: 25,
    maxPageSize: 100,
  },
  cache: {
    tag: 'care-hub',
    revalidateSeconds: 60,
  },
  vitals: {
    heightMetersThreshold: 3.0,
    riskThresholds: {
      whtrNormalMax: 0.49,
      whtrElevatedMax: 0.59,
      whtrHighRiskMin: 0.60,
      bmiNormalMax: 24.9,
      bmiOverweightMax: 29.9,
      bmiObesityClass1Max: 34.9,
      bmiObesityClass2Max: 39.9,
      bpSystolicElevatedMin: 130,
      bpSystolicStage1Min: 140,
      bpDiastolicStage1Min: 90,
    },
  },
  erpnext: {
    defaultDurationMinutes: 30,
    defaultSlotStartTime: '00:00',
    placeholderPhone: '—',
    unassignedPractitionerId: 'unassigned',
    defaultCompanyBranch: 'الفرع الرئيسي',
    noteMarkers: {
      modalityPrefix: '[modality:',
      meetingPrefix: '[meeting:',
      branchPrefix: '[branch:',
      inbodyPrefix: '[inbody:',
      sourcePrefix: '[source:',
      patientAssessmentSource: 'patient_assessment',
      onlineSessionLabel: 'جلسة أونلاين',
      meetingLinkLabel: 'رابط الجلسة:',
    },
  },
} as const;
