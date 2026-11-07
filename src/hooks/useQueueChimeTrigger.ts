'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { playHospitalChime } from '@/lib/audio/hospital-chime';

interface UseQueueChimeTriggerOptions {
  currentTicketNumber?: string | null;
  enabled?: boolean;
  onChimePlayed?: (ticketNumber: string) => void;
}

/**
 * Custom Hook: Detects when a newly called ticket number appears and triggers a hospital chime.
 */
export function useQueueChimeTrigger({
  currentTicketNumber,
  enabled = true,
  onChimePlayed,
}: UseQueueChimeTriggerOptions) {
  const [isAlertActive, setIsAlertActive] = useState<boolean>(false);
  const prevTicketRef = useRef<string | null>(currentTicketNumber || null);

  const triggerAlert = useCallback(async (ticket: string) => {
    setIsAlertActive(true);
    try {
      await playHospitalChime();
      onChimePlayed?.(ticket);
    } catch {
      // Audio autoplay or context failure handled silently
    } finally {
      setTimeout(() => setIsAlertActive(false), 3500);
    }
  }, [onChimePlayed]);

  useEffect(() => {
    if (!enabled || !currentTicketNumber) {
      prevTicketRef.current = currentTicketNumber || null;
      return;
    }

    if (prevTicketRef.current && currentTicketNumber !== prevTicketRef.current) {
      triggerAlert(currentTicketNumber);
    }

    prevTicketRef.current = currentTicketNumber;
  }, [currentTicketNumber, enabled, triggerAlert]);

  return {
    isAlertActive,
    triggerManualAlert: () => currentTicketNumber && triggerAlert(currentTicketNumber),
  };
}
