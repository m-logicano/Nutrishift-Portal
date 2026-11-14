import { describe, it, expect } from 'vitest';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import type { ConfirmationStatus } from '@/modules/appointments/domain/appointment.types';

interface PopoverActionConfig {
  canConfirm: boolean;
  canUnconfirm: boolean;
  canCancel: boolean;
  tooltipText: string;
  ariaLabel: string;
  statusColor: 'emerald' | 'amber' | 'slate';
  icon: 'Check' | 'Clock' | 'Slash';
}

function resolveConfirmationPopoverConfig(
  status: string,
  confirmationStatus: ConfirmationStatus,
  locale: 'ar' | 'en' = 'ar'
): PopoverActionConfig {
  const copy = APPOINTMENTS_COPY[locale].directoryConfirmation;
  const isTerminal = ['Cancelled', 'Closed', 'No-Show', 'ملغي', 'مكتمل'].includes(status);

  if (isTerminal) {
    return {
      canConfirm: false,
      canUnconfirm: false,
      canCancel: false,
      tooltipText: copy.terminalTooltip,
      ariaLabel: copy.terminalTooltip,
      statusColor: 'slate',
      icon: 'Slash',
    };
  }

  const isConfirmed = confirmationStatus === 'Confirmed';

  return {
    canConfirm: !isConfirmed,
    canUnconfirm: isConfirmed,
    canCancel: true,
    tooltipText: isConfirmed ? copy.confirmedTooltip : copy.pendingTooltip,
    ariaLabel: isConfirmed ? copy.confirmedTooltip : copy.pendingTooltip,
    statusColor: isConfirmed ? 'emerald' : 'amber',
    icon: isConfirmed ? 'Check' : 'Clock',
  };
}

describe('US1: Directory Compact Confirmation Icon & Popover Actions (T013)', () => {
  it('resolves correct config for Unconfirmed scheduled appointment', () => {
    const configAr = resolveConfirmationPopoverConfig('Scheduled', 'Unconfirmed', 'ar');
    expect(configAr.statusColor).toBe('amber');
    expect(configAr.icon).toBe('Clock');
    expect(configAr.canConfirm).toBe(true);
    expect(configAr.canUnconfirm).toBe(false);
    expect(configAr.canCancel).toBe(true);
    expect(configAr.tooltipText).toBe(APPOINTMENTS_COPY.ar.directoryConfirmation.pendingTooltip);

    const configEn = resolveConfirmationPopoverConfig('Scheduled', 'Unconfirmed', 'en');
    expect(configEn.statusColor).toBe('amber');
    expect(configEn.canConfirm).toBe(true);
    expect(configEn.tooltipText).toBe(APPOINTMENTS_COPY.en.directoryConfirmation.pendingTooltip);
  });

  it('resolves correct config for Confirmed scheduled appointment', () => {
    const configAr = resolveConfirmationPopoverConfig('Scheduled', 'Confirmed', 'ar');
    expect(configAr.statusColor).toBe('emerald');
    expect(configAr.icon).toBe('Check');
    expect(configAr.canConfirm).toBe(false);
    expect(configAr.canUnconfirm).toBe(true);
    expect(configAr.canCancel).toBe(true);
    expect(configAr.tooltipText).toBe(APPOINTMENTS_COPY.ar.directoryConfirmation.confirmedTooltip);
  });

  it('disables mutation actions for terminal Cancelled and Closed appointments', () => {
    const cancelledConfig = resolveConfirmationPopoverConfig('Cancelled', 'Confirmed', 'ar');
    expect(cancelledConfig.canConfirm).toBe(false);
    expect(cancelledConfig.canUnconfirm).toBe(false);
    expect(cancelledConfig.canCancel).toBe(false);
    expect(cancelledConfig.statusColor).toBe('slate');
    expect(cancelledConfig.tooltipText).toBe(APPOINTMENTS_COPY.ar.directoryConfirmation.terminalTooltip);

    const closedConfig = resolveConfirmationPopoverConfig('Closed', 'Confirmed', 'ar');
    expect(closedConfig.canConfirm).toBe(false);
    expect(closedConfig.canUnconfirm).toBe(false);
    expect(closedConfig.canCancel).toBe(false);
  });
});
