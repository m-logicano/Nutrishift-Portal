import {
  type CohortFilterCriteria,
  type SendBroadcastInput,
  type BroadcastSummaryDTO,
} from '../data-model';

export interface RecipientPreviewDTO {
  id: string;
  name: string;
  identifier: string; // phone or email
  tier?: string;
}

export interface AudienceEstimationResult {
  estimatedCount: number;
  sampleRecipients: RecipientPreviewDTO[];
}

export interface SendBroadcastResult {
  success: boolean;
  broadcastId: string;
  recipientsCount: number;
  dispatchedAt: string;
}

export interface IBroadcastService {
  /**
   * Previews the number of recipients matching the filter criteria.
   */
  estimateAudience(
    tenantId: string,
    criteria: CohortFilterCriteria
  ): Promise<AudienceEstimationResult>;

  /**
   * Dispatches a broadcast notification to all matching recipients.
   */
  sendBroadcast(input: SendBroadcastInput): Promise<SendBroadcastResult>;

  /**
   * Retrieves the historical broadcast ledger with read rates.
   */
  listBroadcasts(tenantId: string): Promise<BroadcastSummaryDTO[]>;
}
