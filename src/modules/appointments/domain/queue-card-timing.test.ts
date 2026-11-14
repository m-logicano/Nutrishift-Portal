import { describe, it, expect } from 'vitest';
import {
  computeQueueCardTiming,
  batchComputeQueueTimings,
  calculateAdaptivePacingMultiplier,
  resolveWaitingSeverity,
  timeStringToMinutes,
  parseTimeStringToMinutesStrict,
  timestampToMinutes,
  minutesToTimeString,
  formatHoursAndMinutes,
  formatDelayLabel,
} from './queue-card-timing';

describe('queue-card-timing helper functions', () => {
  it('converts time string to minutes correctly', () => {
    expect(timeStringToMinutes('09:45')).toBe(585);
    expect(timeStringToMinutes('9:45:00')).toBe(585);
    expect(timeStringToMinutes('13:15:00')).toBe(795);
    expect(timeStringToMinutes('')).toBe(0);
  });

  it('converts minutes to HH:mm correctly', () => {
    expect(minutesToTimeString(585)).toBe('09:45');
    expect(minutesToTimeString(795)).toBe('13:15');
  });

  it('converts timestamp to minutes from midnight', () => {
    expect(timestampToMinutes('2026-11-04 14:52:45')).toBe(14 * 60 + 52);
    expect(timestampToMinutes('2026-11-04T13:36:11')).toBe(13 * 60 + 36);
    expect(timestampToMinutes(null)).toBeNull();
  });

  it('formats hours and minutes accurately in Arabic and English', () => {
    // Arabic (default)
    expect(formatHoursAndMinutes(0)).toBe('0 د');
    expect(formatHoursAndMinutes(20)).toBe('20 د');
    expect(formatHoursAndMinutes(60)).toBe('1 س');
    expect(formatHoursAndMinutes(80)).toBe('1 س 20 د');
    expect(formatHoursAndMinutes(120)).toBe('2 س');
    expect(formatHoursAndMinutes(125)).toBe('2 س 5 د');

    // English
    expect(formatHoursAndMinutes(0, { locale: 'en' })).toBe('0m');
    expect(formatHoursAndMinutes(20, { locale: 'en' })).toBe('20m');
    expect(formatHoursAndMinutes(60, { locale: 'en' })).toBe('1h');
    expect(formatHoursAndMinutes(80, { locale: 'en' })).toBe('1h 20m');
    expect(formatHoursAndMinutes(120, { locale: 'en' })).toBe('2h');
    expect(formatHoursAndMinutes(125, { locale: 'en' })).toBe('2h 5m');
  });

  it('formats delay label with delay word for badges and without delay word for delay columns', () => {
    // With delay word (badges in QueueSplitTicketCard, QueueTimingStrip)
    expect(formatDelayLabel(0)).toBe('في الموعد تماماً');
    expect(formatDelayLabel(20)).toBe('+20 د تأخير');
    expect(formatDelayLabel(60)).toBe('+1 س تأخير');
    expect(formatDelayLabel(80)).toBe('+1 س 20 د تأخير');
    expect(formatDelayLabel(120)).toBe('+2 س تأخير');

    // Without delay word (column of delay in QueueRowStripCard)
    expect(formatDelayLabel(0, { includeDelayWord: false })).toBe('في الموعد تماماً');
    expect(formatDelayLabel(20, { includeDelayWord: false })).toBe('+20 د');
    expect(formatDelayLabel(60, { includeDelayWord: false })).toBe('+1 س');
    expect(formatDelayLabel(80, { includeDelayWord: false })).toBe('+1 س 20 د');
    expect(formatDelayLabel(120, { includeDelayWord: false })).toBe('+2 س');

    // English locale
    expect(formatDelayLabel(0, { locale: 'en' })).toBe('On Time');
    expect(formatDelayLabel(20, { locale: 'en' })).toBe('+20m delay');
    expect(formatDelayLabel(60, { locale: 'en' })).toBe('+1h delay');
    expect(formatDelayLabel(80, { locale: 'en' })).toBe('+1h 20m delay');
    expect(formatDelayLabel(80, { locale: 'en', includeDelayWord: false })).toBe('+1h 20m');
  });

  it('resolves waiting severity correctly based on default thresholds', () => {
    expect(resolveWaitingSeverity(10)).toBe('normal');
    expect(resolveWaitingSeverity(15)).toBe('normal');
    expect(resolveWaitingSeverity(20)).toBe('moderate');
    expect(resolveWaitingSeverity(30)).toBe('moderate');
    expect(resolveWaitingSeverity(45)).toBe('long');
  });

  it('resolves waiting severity correctly with dynamic custom thresholds', () => {
    const customThresholds = { normalMinutes: 20, moderateMinutes: 40 };
    expect(resolveWaitingSeverity(18, customThresholds)).toBe('normal');
    expect(resolveWaitingSeverity(20, customThresholds)).toBe('normal');
    expect(resolveWaitingSeverity(25, customThresholds)).toBe('moderate');
    expect(resolveWaitingSeverity(40, customThresholds)).toBe('moderate');
    expect(resolveWaitingSeverity(45, customThresholds)).toBe('long');
  });
});

describe('computeQueueCardTiming (Operational Telemetry & Scheduled Delay)', () => {
  it('computes arrival time, elapsed wait, and scheduled slot correctly', () => {
    const timing = computeQueueCardTiming({
      appointment: {
        id: 'APT-001',
        appointmentTime: '10:00',
        checkInTimestamp: '2026-11-04 09:45:00',
        status: 'Checked In',
        duration: 30,
      },
      rank: 1,
      nowMinutes: 600, // 10:00 (15 minutes after check-in)
      defaultDurationMinutes: 30,
      inExamExpectedFinishMinutes: null,
      previousProjectedFinishMinutes: null,
    });

    expect(timing.arrivalTimeFormatted).toContain('9:45');
    expect(timing.elapsedWaitMinutes).toBe(15);
    expect(timing.waitingSeverity).toBe('normal');
    expect(timing.elapsedWaitLabel).toBe('مدة الانتظار: 15 دقيقة');
    expect(timing.originalSlot).toBe('10:00');
    expect(timing.originalSlotFormatted).toContain('10:00');
    expect(timing.delayMinutes).toBe(0);
    expect(timing.delayStatus).toBe('on_time');
  });

  it('calculates delay minutes and updated slot when clinic is running late', () => {
    const timing = computeQueueCardTiming({
      appointment: {
        id: 'APT-002',
        appointmentTime: '11:00', // 660 min
        checkInTimestamp: '2026-11-04 10:45:00', // 645 min
        status: 'Checked In',
        duration: 30,
      },
      rank: 2,
      nowMinutes: 720, // 12:00
      defaultDurationMinutes: 30,
      inExamExpectedFinishMinutes: 740, // Active exam finishes at 12:20 (740 min)
      previousProjectedFinishMinutes: null,
    });

    // Scheduled at 660, baseline finish is 740 -> delay = 740 - 660 = 80 min
    expect(timing.delayMinutes).toBe(80);
    expect(timing.delayStatus).toBe('major_delay');
    expect(timing.delayLabel).toBe('+1 س 20 د تأخير');
    expect(timing.delayColumnValue).toBe('+1 س 20 د');
    expect(timing.updatedSlot).toBe('12:20');
    expect(timing.elapsedWaitMinutes).toBe(75); // 720 - 645
    expect(timing.waitingSeverity).toBe('long');
  });

  it('uses dynamic thresholds passed in input', () => {
    const timing = computeQueueCardTiming({
      appointment: {
        id: 'APT-003',
        appointmentTime: '11:00',
        checkInTimestamp: '2026-11-04 11:00:00',
        status: 'Checked In',
        duration: 30,
      },
      rank: 1,
      nowMinutes: 685, // 25 min wait
      defaultDurationMinutes: 30,
      inExamExpectedFinishMinutes: null,
      previousProjectedFinishMinutes: null,
      thresholds: { normalMinutes: 30, moderateMinutes: 60 },
    });

    expect(timing.elapsedWaitMinutes).toBe(25);
    // 25 min is normally moderate with default (15), but with normalMinutes: 30, it is normal!
    expect(timing.waitingSeverity).toBe('normal');
  });

  it('computes live consultation elapsed timer for In Examination appointment', () => {
    const timing = computeQueueCardTiming({
      appointment: {
        id: 'APT-004',
        appointmentTime: '11:00',
        checkInTimestamp: '2026-11-04 10:55:00',
        examinationStartTime: '2026-11-04 11:05:00',
        status: 'In Examination',
        duration: 30,
      },
      rank: 1,
      nowMinutes: 685, // 11:25 (20 minutes in consultation)
      defaultDurationMinutes: 30,
      inExamExpectedFinishMinutes: null,
      previousProjectedFinishMinutes: null,
    });

    expect(timing.consultationElapsedMinutes).toBe(20);
    expect(timing.consultationElapsedLabel).toBe('مستمر منذ 20 دقيقة');
  });

  it('differentiates slot_after_delay from calculated_expected_actual_slot_time', () => {
    const timing = computeQueueCardTiming({
      appointment: {
        id: 'APT-005',
        appointmentTime: '11:00', // 660 min
        checkInTimestamp: '2026-11-04 10:50:00',
        status: 'Checked In',
        duration: 30,
      },
      rank: 2,
      nowMinutes: 690, // 11:30
      defaultDurationMinutes: 30,
      inExamExpectedFinishMinutes: 735, // 12:15 finish
      previousProjectedFinishMinutes: null,
      doctorDelayMinutes: 30, // Doctor started 30 min late
    });

    // Scheduled slot is 11:00
    expect(timing.originalSlot).toBe('11:00');
    // slot_after_delay: 11:00 + 30 min doctor delay = 11:30
    expect(timing.slot_after_delay_raw).toBe('11:30');
    expect(timing.slot_after_delay).toContain('11:30');
    // calculated_expected_actual_slot_time: because active exam finishes at 12:15, call time is 12:15
    expect(timing.calculated_expected_actual_slot_time_raw).toBe('12:15');
    expect(timing.calculated_expected_actual_slot_time).toContain('12:15');
  });
});

describe('batchComputeQueueTimings with dynamic thresholds and cascading projections', () => {
  it('cascades updatedSlot and delay across sequential waiting appointments', () => {
    const appointments = [
      {
        id: 'A1',
        appointmentTime: '10:00', // 600 min
        checkInTimestamp: '2026-11-04 09:50:00',
        status: 'Checked In',
        duration: 30,
      },
      {
        id: 'A2',
        appointmentTime: '10:30', // 630 min
        checkInTimestamp: '2026-11-04 10:00:00',
        status: 'Checked In',
        duration: 30,
      },
    ];

    const result = batchComputeQueueTimings(appointments, {
      nowMinutes: 620, // 10:20 (A1 scheduled for 10:00, delayed by 20 min)
      defaultDurationMinutes: 30,
      inExamExpectedFinishMinutes: null,
      queueWaitThresholds: { normalMinutes: 20, moderateMinutes: 40 },
    });

    const a1Timing = result.get('A1');
    const a2Timing = result.get('A2');

    expect(a1Timing).toBeDefined();
    expect(a1Timing?.updatedSlot).toBe('10:20'); // nowMinutes
    expect(a1Timing?.delayMinutes).toBe(20);

    expect(a2Timing).toBeDefined();
    // A1 finishes at 10:20 + 30 = 10:50. A2 was scheduled for 10:30 -> delayed to 10:50 (20 min delay)
    expect(a2Timing?.updatedSlot).toBe('10:50');
    expect(a2Timing?.delayMinutes).toBe(20);
    expect(a2Timing?.waitingSeverity).toBe('normal'); // 20 min wait <= 20 min threshold
  });
});

describe('calculateAdaptivePacingMultiplier (Adaptive Doctor Pacing)', () => {
  it('returns baseline multiplier 1.0 when completed visits < minCompletedSamplesForPacing', () => {
    // 0 visits
    expect(calculateAdaptivePacingMultiplier([])).toBe(1.0);

    // 1 visit (below minCompletedSamplesForPacing = 2)
    const singleVisit = [
      { id: 'V1', scheduledDurationMinutes: 30, actualDurationMinutes: 45 },
    ];
    expect(calculateAdaptivePacingMultiplier(singleVisit)).toBe(1.0);
  });

  it('returns 1.0 when enableAdaptivePacing is false', () => {
    const visits = [
      { id: 'V1', scheduledDurationMinutes: 30, actualDurationMinutes: 50 },
      { id: 'V2', scheduledDurationMinutes: 30, actualDurationMinutes: 50 },
    ];
    expect(
      calculateAdaptivePacingMultiplier(visits, { enableAdaptivePacing: false })
    ).toBe(1.0);
  });

  it('computes smoothed pacing multiplier for 2+ visits using exponential smoothing', () => {
    // Visit 1: 30m scheduled, took 45m (1.5x)
    // Visit 2: 30m scheduled, took 45m (1.5x)
    // Total scheduled = 60, total actual = 90 -> sampleAlpha = 1.5
    // Smoothed = 0.7 * 1.5 + 0.3 * 1.0 = 1.05 + 0.30 = 1.35
    const visits = [
      { id: 'V1', scheduledDurationMinutes: 30, actualDurationMinutes: 45 },
      { id: 'V2', scheduledDurationMinutes: 30, actualDurationMinutes: 45 },
    ];
    const alpha = calculateAdaptivePacingMultiplier(visits);
    expect(alpha).toBe(1.35);
  });

  it('clamps extreme outlier consultation durations to configured bounds', () => {
    // Visit with extreme 180 min duration should clamp to maxPacingDurationMinutes (default 90m)
    const visits = [
      { id: 'V1', scheduledDurationMinutes: 30, actualDurationMinutes: 180 }, // clamped to 90
      { id: 'V2', scheduledDurationMinutes: 30, actualDurationMinutes: 30 },
    ];
    // Total scheduled: 60
    // Total actual: 90 (clamped) + 30 = 120
    // sampleAlpha: 120 / 60 = 2.0
    // Smoothed: 0.7 * 2.0 + 0.3 * 1.0 = 1.4 + 0.3 = 1.70
    const alpha = calculateAdaptivePacingMultiplier(visits);
    expect(alpha).toBe(1.7);
  });
});

describe('4th-in-Queue Confidence Window & Chained Multi-Patient Projection', () => {
  it('correctly sets isInConfidenceWindow for appointments within projectionWindowRank', () => {
    const appointments = [
      { id: 'P1', appointmentTime: '09:00', status: 'Checked In', duration: 30 },
      { id: 'P2', appointmentTime: '09:30', status: 'Checked In', duration: 30 },
      { id: 'P3', appointmentTime: '10:00', status: 'Checked In', duration: 30 },
      { id: 'P4', appointmentTime: '10:30', status: 'Checked In', duration: 30 },
      { id: 'P5', appointmentTime: '11:00', status: 'Checked In', duration: 30 },
      { id: 'P6', appointmentTime: '11:30', status: 'Checked In', duration: 30 },
    ];

    const result = batchComputeQueueTimings(appointments, {
      nowMinutes: 540, // 09:00
      defaultDurationMinutes: 30,
      inExamExpectedFinishMinutes: null,
      queueTimingSettings: {
        projectionWindowRank: 4,
        turnaroundBufferMinutes: 0,
        enableAdaptivePacing: false,
      },
    });

    // P1 (rank 1), P2 (rank 2), P3 (rank 3), P4 (rank 4) -> in confidence window
    expect(result.get('P1')?.isInConfidenceWindow).toBe(true);
    expect(result.get('P2')?.isInConfidenceWindow).toBe(true);
    expect(result.get('P3')?.isInConfidenceWindow).toBe(true);
    expect(result.get('P4')?.isInConfidenceWindow).toBe(true);

    // P5 (rank 5), P6 (rank 6) -> outside confidence window
    expect(result.get('P5')?.isInConfidenceWindow).toBe(false);
    expect(result.get('P6')?.isInConfidenceWindow).toBe(false);
  });

  it('cascades sequential projections across 5+ patients with turnaround buffers and adaptive pacing', () => {
    // 5 patients scheduled every 30m starting at 10:00
    // Doctor pacing is 1.35 (takes ~41m for 30m slots: round(30 * 1.35) = 41m)
    // Turnaround buffer is 2 minutes
    // Total occupied time per patient = 41m + 2m = 43m
    const appointments = [
      { id: 'P1', appointmentTime: '10:00', status: 'Checked In', duration: 30 }, // 600
      { id: 'P2', appointmentTime: '10:30', status: 'Checked In', duration: 30 }, // 630
      { id: 'P3', appointmentTime: '11:00', status: 'Checked In', duration: 30 }, // 660
      { id: 'P4', appointmentTime: '11:30', status: 'Checked In', duration: 30 }, // 690
      { id: 'P5', appointmentTime: '12:00', status: 'Checked In', duration: 30 }, // 720
    ];

    const completedVisits = [
      { id: 'C1', scheduledDurationMinutes: 30, actualDurationMinutes: 45 },
      { id: 'C2', scheduledDurationMinutes: 30, actualDurationMinutes: 45 },
    ];

    const result = batchComputeQueueTimings(appointments, {
      nowMinutes: 600, // 10:00
      defaultDurationMinutes: 30,
      inExamExpectedFinishMinutes: null,
      completedVisitsToday: completedVisits,
      queueTimingSettings: {
        projectionWindowRank: 4,
        turnaroundBufferMinutes: 2,
        delayThresholdMinutes: 10,
        enableAdaptivePacing: true,
      },
    });

    const p1 = result.get('P1')!;
    const p2 = result.get('P2')!;
    const p3 = result.get('P3')!;
    const p4 = result.get('P4')!;
    const p5 = result.get('P5')!;

    // P1 starts at 10:00 (600). Predicted duration = round(30 * 1.35) = 41m.
    // Finish with buffer = 600 + 41 + 2 = 643 (10:43)
    expect(p1.calculated_expected_actual_slot_time_raw).toBe('10:00');
    expect(p1.delayMinutes).toBe(0);
    expect(p1.delayStatus).toBe('on_time');
    expect(p1.isInConfidenceWindow).toBe(true);

    // P2 scheduled at 10:30 (630), but P1 finishes at 643 -> P2 starts at 10:43 (643).
    // Delay = 643 - 630 = 13 minutes (delayThreshold = 10 -> major_delay)
    // Finish with buffer = 643 + 41 + 2 = 686 (11:26)
    expect(p2.calculated_expected_actual_slot_time_raw).toBe('10:43');
    expect(p2.delayMinutes).toBe(13);
    expect(p2.delayStatus).toBe('major_delay');
    expect(p2.isInConfidenceWindow).toBe(true);

    // P3 scheduled at 11:00 (660), but P2 finishes at 686 -> P3 starts at 11:26 (686).
    // Delay = 686 - 660 = 26 minutes
    // Finish with buffer = 686 + 41 + 2 = 729 (12:09)
    expect(p3.calculated_expected_actual_slot_time_raw).toBe('11:26');
    expect(p3.delayMinutes).toBe(26);
    expect(p3.isInConfidenceWindow).toBe(true);

    // P4 scheduled at 11:30 (690), but P3 finishes at 729 -> P4 starts at 12:09 (729).
    // Delay = 729 - 690 = 39 minutes
    // Finish with buffer = 729 + 41 + 2 = 772 (12:52)
    expect(p4.calculated_expected_actual_slot_time_raw).toBe('12:09');
    expect(p4.delayMinutes).toBe(39);
    expect(p4.isInConfidenceWindow).toBe(true);

    // P5 scheduled at 12:00 (720), starts at 12:52 (772).
    // Delay = 772 - 720 = 52 minutes
    expect(p5.calculated_expected_actual_slot_time_raw).toBe('12:52');
    expect(p5.delayMinutes).toBe(52);
    expect(p5.isInConfidenceWindow).toBe(false); // Rank 5 > 4
  });

  it('accurately differentiates slot_after_delay (static doctor delay shift) from expected_actual_slot (queue velocity)', () => {
    // User scenario: appointment originally at 14:45 (2:45 PM), doctor delayed by 240 mins (4 hours)
    // Check-in at 17:09 (5:09 PM), clinic time is now 18:45 (6:45 PM)
    const timing = computeQueueCardTiming({
      appointment: {
        id: 'APT-USER-001',
        appointmentTime: '14:45',
        checkInTimestamp: '2026-11-05 17:09:00',
        status: 'Checked In',
        duration: 30,
      },
      rank: 1,
      nowMinutes: 18 * 60 + 45, // 18:45 (6:45 PM)
      defaultDurationMinutes: 30,
      inExamExpectedFinishMinutes: null,
      previousProjectedFinishMinutes: 19 * 60 + 15, // Preceding patient delayed queue to 19:15 (7:15 PM)
      doctorDelayMinutes: 240, // 4 hours doctor delay
    });

    // 1. Original Scheduled Slot
    expect(timing.originalSlot).toBe('14:45');
    expect(timing.originalSlotFormatted).toBe('2:45 م');

    // 2. Slot After Doctor Delay: 14:45 + 240m = 18:45 (6:45 PM)
    expect(timing.slot_after_delay_raw).toBe('18:45');
    expect(timing.slot_after_delay).toBe('6:45 م');
    expect(timing.doctorDelayMinutes).toBe(240);
    expect(timing.doctorDelayLabel).toBe('+4 س تأخير');

    // 3. Expected Actual Slot: Pushed by queue to 19:15 (7:15 PM)
    expect(timing.calculated_expected_actual_slot_time_raw).toBe('19:15');
    expect(timing.calculated_expected_actual_slot_time).toBe('7:15 م');
    expect(timing.updatedSlotFormatted).toBe('7:15 م');
    expect(timing.queueCongestionDelayMinutes).toBe(30);

    // 4. Physical Arrival and Non-Zero Live Waiting Time: 18:45 - 17:09 = 96 minutes
    expect(timing.arrivalTimeFormatted).toBe('5:09 م');
    expect(timing.elapsedWaitMinutes).toBe(96);
    expect(timing.elapsedWaitLabel).toBe('مدة الانتظار: 96 دقيقة');
  });

  it('uses examinationStartTime (not checkInTimestamp) for In Examination room entry and elapsed minutes', () => {
    const timing = computeQueueCardTiming({
      appointment: {
        id: 'APT-EXAM-001',
        appointmentTime: '16:00',
        checkInTimestamp: '2026-11-11 13:36:00',
        examinationStartTime: '2026-11-11 21:00:00',
        status: 'In Examination',
        duration: 30,
      },
      rank: 1,
      nowMinutes: 21 * 60 + 1, // 21:01
      defaultDurationMinutes: 30,
      inExamExpectedFinishMinutes: null,
      previousProjectedFinishMinutes: null,
    });

    expect(timing.arrivalTimeFormatted).toBe('1:36 م');
    expect(timing.examinationStartTimeFormatted).toBe('9:00 م');
    expect(timing.missingExamStartWarning).toBe(false);
    expect(timing.consultationElapsedMinutes).toBe(1);
    expect(timing.consultationElapsedLabel).toBe('مستمر منذ 1 دقيقة');
    expect(timing.calculated_expected_actual_slot_time_raw).toBe('21:00');
  });

  it('fails loud via missingExamStartWarning instead of fabricating duration from checkInTimestamp when examinationStartTime is missing', () => {
    const timing = computeQueueCardTiming({
      appointment: {
        id: 'APT-EXAM-MISSING',
        appointmentTime: '16:00',
        checkInTimestamp: '2026-11-11 13:36:00',
        examinationStartTime: null,
        status: 'In Examination',
        duration: 30,
      },
      rank: 1,
      nowMinutes: 21 * 60 + 1, // 21:01 -> would be 445 min if fabricated from checkInTimestamp
      defaultDurationMinutes: 30,
      inExamExpectedFinishMinutes: null,
      previousProjectedFinishMinutes: null,
    });

    expect(timing.arrivalTimeFormatted).toBe('1:36 م');
    expect(timing.missingExamStartWarning).toBe(true);
    expect(timing.examinationStartTimeFormatted).toBeUndefined();
    expect(timing.consultationElapsedMinutes).toBeUndefined();
    expect(timing.consultationElapsedLabel).toBeUndefined();
  });

  it('uses centralized 10-minute default delayThresholdMinutes from QUEUE_TIMING_BOUNDS', () => {
    const timing = computeQueueCardTiming({
      appointment: {
        id: 'APT-DELAY-THRESHOLD',
        appointmentTime: '10:00',
        checkInTimestamp: '2026-11-11 09:50:00',
        status: 'Checked In',
        duration: 30,
      },
      rank: 1,
      nowMinutes: 10 * 60 + 12, // 12m delay (> default 10m bound)
      defaultDurationMinutes: 30,
      inExamExpectedFinishMinutes: null,
      previousProjectedFinishMinutes: null,
    });

    expect(timing.delayMinutes).toBe(12);
    expect(timing.delayStatus).toBe('major_delay');
  });

  it('validates malformed non-empty time strings strictly via parseTimeStringToMinutesStrict and timeStringToMinutes', () => {
    expect(parseTimeStringToMinutesStrict('21:01')).toBe(21 * 60 + 1);
    expect(parseTimeStringToMinutesStrict('invalid')).toBeNull();
    expect(parseTimeStringToMinutesStrict('25:99')).toBeNull();
    expect(() => timeStringToMinutes('invalid-time')).toThrow();
  });
});
