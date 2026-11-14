/**
 * Service Selection Domain Helper
 *
 * Implements deterministic default service selection for appointment booking:
 * 1. If currently selected service is still valid and available for the chosen doctor, retain it.
 * 2. If no service is selected or currently selected is invalid, prioritize an available 'consultation' service.
 * 3. If no consultation service is available, select the first available service.
 * 4. If no services are available, return null.
 */

export interface SelectableServiceItem {
  id: string;
  is_available_for_doctor?: boolean;
  service_type?: string;
  [key: string]: unknown;
}

export function resolveDefaultServiceSelection<T extends SelectableServiceItem>(
  availableItems: T[],
  currentSelectedId: string | null | undefined
): string | null {
  const isCurrentValid =
    !!currentSelectedId &&
    availableItems.some(
      (item) => item.id === currentSelectedId && (item.is_available_for_doctor ?? true)
    );

  if (isCurrentValid && currentSelectedId) {
    return currentSelectedId;
  }

  if (availableItems.length === 0) {
    return null;
  }

  const preferredConsultation = availableItems.find(
    (item) => (item.is_available_for_doctor ?? true) && item.service_type === 'consultation'
  );
  if (preferredConsultation) {
    return preferredConsultation.id;
  }

  const firstAvailable = availableItems.find(
    (item) => (item.is_available_for_doctor ?? true)
  );
  if (firstAvailable) {
    return firstAvailable.id;
  }

  return availableItems[0]?.id ?? null;
}
