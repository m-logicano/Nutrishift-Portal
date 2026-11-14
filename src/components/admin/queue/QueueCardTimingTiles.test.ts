import { describe, it, expect } from 'vitest';
import { computeQueueCardTiming } from '@/modules/appointments/domain/queue-card-timing';
import { buildQueueCardTimingDisplayModel } from './QueueCardTimingTiles';
import { QUEUE_CONFIG } from '@/config/queue';

describe('QueueCardTimingTiles uniform presentation contract', () => {
  it('suppresses pre-admission ETA tiles and separates arrival from exam entry during In Examination', () => {
    const timing = computeQueueCardTiming({
      appointment: {
        id: 'APT-TILE-EXAM',
        appointmentTime: '16:00',
        checkInTimestamp: '2026-11-11 13:36:00',
        examinationStartTime: '2026-11-11 21:00:00',
        status: 'In Examination',
        duration: 30,
      },
      rank: 1,
      nowMinutes: 21 * 60 + 1,
      defaultDurationMinutes: 30,
      inExamExpectedFinishMinutes: null,
      previousProjectedFinishMinutes: null,
      doctorDelayMinutes: 20,
    });

    const vm = buildQueueCardTimingDisplayModel(timing, { isInExamination: true });

    expect(vm.originalSlotValue).toBe('4:00 م');
    expect(vm.arrivalTimeLabel).toBe(QUEUE_CONFIG.labels.arrivalTime);
    expect(vm.arrivalTimeValue).toBe('1:36 م');
    expect(vm.roomEntryTimeLabel).toBe(QUEUE_CONFIG.labels.roomEntryTime);
    expect(vm.roomEntryTimeValue).toBe('9:00 م');
    expect(vm.showPreAdmissionEtas).toBe(false);
    expect(vm.slotAfterDelayValue).toBeNull();
    expect(vm.expectedActualSlotValue).toBeNull();
    expect(vm.missingExamStartWarning).toBe(false);
    expect(vm.durationHeaderLabel).toBe(QUEUE_CONFIG.labels.consultationDuration);
    expect(vm.durationValueText).toBe('1 دقيقة');
  });

  it('surfaces missingExamStartWarning and never shows 445m when In Examination lacks examinationStartTime', () => {
    const timing = computeQueueCardTiming({
      appointment: {
        id: 'APT-TILE-MISSING',
        appointmentTime: '16:00',
        checkInTimestamp: '2026-11-11 13:36:00',
        examinationStartTime: null,
        status: 'In Examination',
        duration: 30,
      },
      rank: 1,
      nowMinutes: 21 * 60 + 1,
      defaultDurationMinutes: 30,
      inExamExpectedFinishMinutes: null,
      previousProjectedFinishMinutes: null,
    });

    const vm = buildQueueCardTimingDisplayModel(timing, { isInExamination: true });

    expect(vm.missingExamStartWarning).toBe(true);
    expect(vm.roomEntryTimeValue).toBe(QUEUE_CONFIG.labels.defaultEmptyDash);
    expect(vm.durationValueText).toBe(QUEUE_CONFIG.labels.missingExamStartBadge);
    expect(vm.arrivalTimeValue).toBe('1:36 م');
  });

  it('renders delayed slot_after_delay and expectedActualSlot with signed badges in Waiting state', () => {
    const timing = computeQueueCardTiming({
      appointment: {
        id: 'APT-TILE-WAIT',
        appointmentTime: '16:00',
        checkInTimestamp: '2026-11-11 15:50:00',
        status: 'Checked In',
        duration: 30,
      },
      rank: 1,
      nowMinutes: 16 * 60 + 25,
      defaultDurationMinutes: 30,
      inExamExpectedFinishMinutes: null,
      previousProjectedFinishMinutes: null,
      doctorDelayMinutes: 20,
    });

    const vm = buildQueueCardTimingDisplayModel(timing, {
      isInExamination: false,
      isFirst: true,
    });

    expect(vm.showPreAdmissionEtas).toBe(true);
    expect(vm.originalSlotValue).toBe('4:00 م');
    expect(vm.slotAfterDelayValue).toBe('4:20 م');
    expect(vm.doctorDelayBadge).toBe('+20 د تأخير');
    expect(vm.expectedActualSlotValue).toBe('4:25 م');
    expect(vm.roomEntryTimeValue).toBeNull();
  });
});
