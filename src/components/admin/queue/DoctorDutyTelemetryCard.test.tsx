import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { DoctorDutyTelemetrySchema } from '../../../../specs/025-doctor-duty-card-and-tv-signage/contracts/doctor-duty-telemetry.contract';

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

  it('verifies DoctorDutyTelemetryCard implementation exists and matches Nutrishift clean design system', () => {
    const filePath = path.resolve(__dirname, 'DoctorDutyTelemetryCard.tsx');
    expect(fs.existsSync(filePath)).toBe(true);
    const content = fs.readFileSync(filePath, 'utf-8');

    // Nutrishift design system & telemetry markers
    expect(content).toContain('border-slate-200/90');
    expect(content).toContain('DoctorDutyTimelineGauge');
    expect(content).toContain('لوحة متابعة دوام الطبيب والطابور');
    expect(content).toContain('مواعيد الدوام الرسمي');
    expect(content).toContain('بصمة حضور الطبيب');
    expect(content).toContain('onCallNextPatient');
    expect(content).toContain('onRequestBreak');
  });

  it('verifies DoctorDutyTimelineGauge component exists and handles progress bar semantics and date badge', () => {
    const gaugePath = path.resolve(__dirname, 'DoctorDutyTimelineGauge.tsx');
    expect(fs.existsSync(gaugePath)).toBe(true);
    const content = fs.readFileSync(gaugePath, 'utf-8');

    expect(content).toContain('role="progressbar"');
    expect(content).toContain('bg-gradient-to-r from-teal-500 to-emerald-500');
    expect(content).toContain('CalendarDays');
    expect(content).toContain('shiftTimeline');
  });
});
