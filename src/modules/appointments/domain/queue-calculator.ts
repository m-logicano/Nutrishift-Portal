export interface QueuePosition {
  waitingRank: number;
  totalActive: number;
  estimatedStartTime?: string; // 'HH:mm' — only for rank ≤ 5
  estimatedWaitMinutes?: number;
  confidenceLevel: 'high' | 'low' | 'unavailable';
}

/**
 * Pure function: derives queue position display data.
 * estimatedStartTime is NEVER stored — computed fresh on each read.
 *
 * @param waitingRank        Current rank (from custom_waiting_rank)
 * @param scheduledStartTime Appointment time 'HH:mm'
 * @param doctorDelayMinutes Minutes the doctor is running late (0 if on time)
 * @param avgConsultMinutes  Rolling average from today's completed encounters
 * @param totalActive        Total non-terminal appointments today
 */
export function computeQueuePosition(
  waitingRank: number,
  scheduledStartTime: string,
  doctorDelayMinutes: number,
  avgConsultMinutes: number,
  totalActive: number
): QueuePosition {
  // Confidence is only high for ranks 1-5
  const isHighConfidence = waitingRank <= 5;

  if (!isHighConfidence) {
    return {
      waitingRank,
      totalActive,
      confidenceLevel: 'low',
    };
  }

  const [h, m] = scheduledStartTime.split(':').map(Number);
  const scheduledMinutes = (h || 0) * 60 + (m || 0);
  const adjustedMinutes = scheduledMinutes + Math.max(0, doctorDelayMinutes);

  const estimatedH = Math.floor(adjustedMinutes / 60)
    .toString()
    .padStart(2, '0');
  const estimatedM = (adjustedMinutes % 60).toString().padStart(2, '0');

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  return {
    waitingRank,
    totalActive,
    estimatedStartTime: `${estimatedH}:${estimatedM}`,
    estimatedWaitMinutes: Math.max(0, adjustedMinutes - currentMinutes),
    confidenceLevel: doctorDelayMinutes > 0 ? 'low' : 'high',
  };
}
