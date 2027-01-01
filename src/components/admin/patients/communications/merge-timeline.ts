import type { PatientTimelineMessageDTO } from '@/lib/communications/patient-communications.service';

/**
 * Merges newly polled timeline messages into the currently loaded list.
 * Deduplicates by `id`, refreshes mutable status/error fields on existing rows,
 * and keeps chronological ascending order (oldest -> newest) without touching `nextCursor`.
 */
export function mergeTimelineMessages(
  prev: readonly PatientTimelineMessageDTO[],
  incoming: readonly PatientTimelineMessageDTO[]
): PatientTimelineMessageDTO[] {
  const byId = new Map<string, PatientTimelineMessageDTO>();

  for (const item of prev) {
    byId.set(item.id, item);
  }
  for (const item of incoming) {
    byId.set(item.id, item);
  }

  return Array.from(byId.values()).sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}
