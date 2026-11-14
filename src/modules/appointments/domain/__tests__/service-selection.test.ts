import { describe, it, expect } from 'vitest';
import {
  resolveDefaultServiceSelection,
  type SelectableServiceItem,
} from '../service-selection';

describe('resolveDefaultServiceSelection', () => {
  const sampleServices: SelectableServiceItem[] = [
    { id: 'srv-followup', service_type: 'follow_up', is_available_for_doctor: true },
    { id: 'srv-consult', service_type: 'consultation', is_available_for_doctor: true },
    { id: 'srv-package', service_type: 'package_session', is_available_for_doctor: true },
  ];

  it('preserves current selection when it is valid and available for doctor', () => {
    const selected = resolveDefaultServiceSelection(sampleServices, 'srv-followup');
    expect(selected).toBe('srv-followup');
  });

  it('auto-selects consultation service when current selection is null or empty', () => {
    const selectedNull = resolveDefaultServiceSelection(sampleServices, null);
    expect(selectedNull).toBe('srv-consult');

    const selectedUndefined = resolveDefaultServiceSelection(sampleServices, undefined);
    expect(selectedUndefined).toBe('srv-consult');
  });

  it('re-selects consultation when current selection is not available for this doctor', () => {
    const withRestricted: SelectableServiceItem[] = [
      { id: 'srv-followup', service_type: 'follow_up', is_available_for_doctor: false },
      { id: 'srv-consult', service_type: 'consultation', is_available_for_doctor: true },
    ];
    const selected = resolveDefaultServiceSelection(withRestricted, 'srv-followup');
    expect(selected).toBe('srv-consult');
  });

  it('falls back to first available service if no consultation service exists', () => {
    const onlyFollowups: SelectableServiceItem[] = [
      { id: 'srv-fu-1', service_type: 'follow_up', is_available_for_doctor: true },
      { id: 'srv-fu-2', service_type: 'follow_up', is_available_for_doctor: true },
    ];
    const selected = resolveDefaultServiceSelection(onlyFollowups, null);
    expect(selected).toBe('srv-fu-1');
  });

  it('skips unavailable items and selects first available item', () => {
    const mixedAvailability: SelectableServiceItem[] = [
      { id: 'srv-unavail', service_type: 'consultation', is_available_for_doctor: false },
      { id: 'srv-avail-fu', service_type: 'follow_up', is_available_for_doctor: true },
    ];
    const selected = resolveDefaultServiceSelection(mixedAvailability, null);
    expect(selected).toBe('srv-avail-fu');
  });

  it('returns null if list is empty', () => {
    const selected = resolveDefaultServiceSelection([], null);
    expect(selected).toBeNull();
  });
});
