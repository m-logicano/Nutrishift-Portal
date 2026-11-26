import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { DoctorDutyTelemetrySchema } from '@/types/queue-display';
import { DoctorDutyTelemetryCard } from './DoctorDutyTelemetryCard';

describe('DoctorDutyTelemetryCard Component & Contract', () => {
  const sampleTelemetry = {
    practitionerId: 'PRAC-003',
    practitionerName: 'د. طارق عبد الرحمن المرزوقي',
    specialityArabic: 'استشاري التغذية العلاجية وأمراض الأيض',
    roomNumber: '304',
    status: 'in_consultation' as const,
    shiftStart: '09:00',
    shiftEnd: '15:00',
    actualClockIn: '08:52 ص',
    firstExamStartTime: '09:10 ص',
    doctorDelayMinutes: 0,
    doctorDelayFormatted: 'في الموعد تماماً',
    elapsedShiftMinutes: 225,
    totalShiftMinutes: 360,
    progressPercentage: 62,
    totalBookedCount: 22,
    completedVisitsCount: 14,
    waitingQueueCount: 8,
    remainingCount: 8,
    punctualityPercentage: 97,
    avgConsultationMinutes: 16.4,
    currentPatientInExam: {
      patientName: 'سارة المنصوري',
      appointmentTimeFormatted: '12:30 م',
      durationElapsedMinutes: 14,
    },
    nextPatient: {
      patientName: 'خالد الحربي',
      appointmentTimeFormatted: '01:00 م',
    },
    afterNextPatient: {
      patientName: 'مريم العتيبي',
      appointmentTimeFormatted: '01:15 م',
    },
  };

  it('validates comprehensive mock telemetry against DoctorDutyTelemetrySchema', () => {
    const parseResult = DoctorDutyTelemetrySchema.safeParse(sampleTelemetry);
    expect(parseResult.success).toBe(true);
  });

  it('verifies DoctorDutyTelemetryCard implementation exists and matches compact Nutrishift design system', () => {
    const filePath = path.resolve(__dirname, 'DoctorDutyTelemetryCard.tsx');
    expect(fs.existsSync(filePath)).toBe(true);
    const content = fs.readFileSync(filePath, 'utf-8');

    // Nutrishift design system & compact telemetry markers
    expect(content).toContain('border-slate-200/90');
    expect(content).toContain('p-4 sm:p-5');
    expect(content).toContain('DoctorDutyTimelineGauge');
    expect(content).not.toContain('<span>لوحة متابعة دوام الطبيب والطابور</span>');
    expect(content).not.toContain('شاشة صالة الانتظار');
    expect(content).toContain('مواعيد الدوام الرسمي');
    expect(content).toContain('بصمة حضور الطبيب');
    expect(content).toContain('onCallNextPatient');
    expect(content).toContain('onRequestBreak');

    // Tagline deletion verification (Item 2)
    expect(content).not.toContain('تحديث فوري عبر نظام البصمة وجدول المواعيد');

    // Doctor filter selector integration (Item 4)
    expect(content).toContain('onSelectPractitioner');
    expect(content).toContain('practitioners');
    expect(content).toContain('allClinics');
    expect(content).toContain('allDoctorsOption');

    // Relocated metrics into timeline gauge (Item 3)
    expect(content).toContain('waitingQueueCount={telemetry.waitingQueueCount}');
    expect(content).toContain('punctualityPercentage={telemetry.punctualityPercentage}');
  });

  it('verifies DoctorDutyTimelineGauge component exists, handles progress bar semantics and embeds live queue metrics', () => {
    const gaugePath = path.resolve(__dirname, 'DoctorDutyTimelineGauge.tsx');
    expect(fs.existsSync(gaugePath)).toBe(true);
    const content = fs.readFileSync(gaugePath, 'utf-8');

    expect(content).toContain('role="progressbar"');
    expect(content).toContain('bg-gradient-to-r from-teal-500 to-emerald-500');
    expect(content).toContain('CalendarDays');
    expect(content).toContain('shiftTimeline');

    // Live Queue Metrics in "مسار الدوام الفعلي اليوم" card
    expect(content).toContain('waitingPatientsMetric');
    expect(content).toContain('remainingPatientsMetric');
    expect(content).toContain('adherenceMetric');
    expect(content).toContain('Users');
  });

  it('isolates signed delay tokens with dir="ltr", surfaces configurationError alerts, and decouples from specs/ imports', () => {
    const cardPath = path.resolve(__dirname, 'DoctorDutyTelemetryCard.tsx');
    const cardSource = fs.readFileSync(cardPath, 'utf-8');

    expect(cardSource).toContain('configurationError');
    expect(cardSource).toContain('role="alert"');
    expect(cardSource).toContain('scheduleConfigAlertTitle');
    expect(cardSource).toContain('dir="ltr"');
    expect(cardSource).not.toContain('specs/025');
  });

  it('renders a compact 2-line day statistics summary by default with expand toggle collapsed', () => {
    const html = renderToStaticMarkup(
      <DoctorDutyTelemetryCard
        telemetry={sampleTelemetry}
        configurationError="لم يتم ضبط ساعات العمل"
      />
    );

    expect(html).toContain('data-testid="doctor-duty-compact-summary"');
    expect(html).toContain('data-testid="doctor-duty-details-toggle"');
    expect(html).toContain('justify-center');
    expect(html).toContain('rounded-b-2xl');
    expect(html).toContain('border-t-0');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('09:00 — 15:00');
    expect(html).toContain('62% منجز');
    expect(html).toContain('14/22');
    expect(html).toContain('16.4 د');
    expect(html).toContain('97%');
    expect(html).toContain('role="alert"');
    expect(html).not.toContain('role="progressbar"');
    expect(html).not.toContain('مواعيد الدوام الرسمي');
  });

  it('renders full timeline gauge and all 6 bento detail cards when expanded', () => {
    const html = renderToStaticMarkup(
      <DoctorDutyTelemetryCard telemetry={sampleTelemetry} defaultExpanded />
    );

    expect(html).not.toContain('data-testid="doctor-duty-compact-summary"');
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('مواعيد الدوام الرسمي');
    expect(html).toContain('بصمة حضور الطبيب');
    expect(html).toContain('بدء أول كشف');
    expect(html).toContain('مؤشر الالتزام والتأخير');
    expect(html).toContain('متوسط سرعة الكشف');
    expect(html).toContain('إنجاز الحالات الكلي');
  });
});
