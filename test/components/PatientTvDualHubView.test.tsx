import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { PatientTvDualHubView } from '@/components/tv/PatientTvDualHubView';
import { TvAnnouncementMarquee } from '@/components/tv/TvAnnouncementMarquee';
import type { PatientTvDisplayState } from '../../specs/025-doctor-duty-card-and-tv-signage/contracts/patient-tv-display.contract';

const mockState: PatientTvDisplayState = {
  clinicId: 'all',
  clinicNameArabic: 'عيادة نيوتري شيفت التخصصية',
  roomBadge: '01',
  doctor: {
    practitionerId: 'PRAC-001',
    practitionerName: 'د. سارة عمار',
    specialityArabic: 'تغذية علاجية وسمنة',
    roomNumber: '01',
    status: 'in_consultation',
    shiftStart: '09:00 ص',
    shiftEnd: '05:00 م',
    elapsedShiftMinutes: 120,
    totalShiftMinutes: 480,
    progressPercentage: 25,
    completedVisitsCount: 4,
    waitingQueueCount: 3,
    punctualityPercentage: 95,
    avgConsultationMinutes: 18,
  },
  nowServing: {
    ticketNumber: 'A102',
    patientName: 'مريم ع.',
    patientFileNumber: 'NS-1002',
    callTimestamp: '10:30 ص',
    elapsedConsultationMinutes: 12,
    targetDoorArabic: 'عيادة 1',
  },
  nextInLine: {
    ticketNumber: 'A103',
    patientName: 'أحمد ح.',
    scheduledTime: '10:45 ص',
    estimatedWaitMinutes: 10,
    status: 'arrived',
  },
  upcomingStream: [
    {
      ticketNumber: 'A104',
      patientName: 'خالد س.',
      scheduledTime: '11:00 ص',
      estimatedWaitMinutes: 25,
      status: 'waiting_in_lounge',
    },
  ],
  lastUpdatedTimestamp: new Date().toISOString(),
  marqueeTitle: 'إعلانات وإرشادات المركز',
  marqueeAnnouncements: ['مرحباً بكم في نيوتري شيفت'],
};

describe('PatientTvDualHubView SSR & Hydration Integrity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders server-side HTML without window or localStorage errors', () => {
    const html = renderToString(
      <PatientTvDualHubView initialState={mockState} clinicId="all" />
    );

    expect(html).toContain('عيادة نيوتري شيفت التخصصية');
    expect(html).toContain('A102');
    expect(html).toContain('A103');
    // Verify default fallback time placeholder is rendered during SSR
    expect(html).toContain('12:00:00 ص');
    // Verify cinematic dark theme is the default SSR theme
    expect(html).toContain('bg-slate-950');
  });

  it('renders with luxury design when initialDesign="luxury" is provided via SSR', () => {
    const html = renderToString(
      <PatientTvDualHubView initialState={mockState} clinicId="all" initialDesign="luxury" />
    );

    // Luxury light theme classes should be present
    expect(html).toContain('bg-slate-50');
    // Ambient glow orbs are exclusive to cinematic mode and should not be present
    expect(html).not.toContain('bg-indigo-500/12 blur-3xl');
  });

  it('renders TvAnnouncementMarquee with deterministic mode and title', () => {
    const html = renderToString(
      <TvAnnouncementMarquee
        title={mockState.marqueeTitle}
        announcements={mockState.marqueeAnnouncements}
        design="cinematic"
      />
    );

    expect(html).toContain('إعلانات وإرشادات المركز');
    expect(html).toContain('مرحباً بكم في نيوتري شيفت');
  });
});
