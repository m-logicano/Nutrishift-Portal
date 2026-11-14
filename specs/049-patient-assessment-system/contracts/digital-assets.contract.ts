/**
 * Contract: Digital Asset & Document Download Governance Service
 * Feature: 049-patient-assessment-system
 */

import { z } from 'zod';
import { AssignedDigitalProductSchema, ClinicalFileMetadataSchema } from '../data-model';

export const AssetAccessEvaluationSchema = z.object({
  allowed: z.boolean(),
  mode: z.enum(['inline_view', 'attachment_download', 'denied']),
  reason: z.string().optional(),
  fileName: z.string().optional(),
  contentType: z.string().optional(),
});

export type AssetAccessEvaluation = z.infer<typeof AssetAccessEvaluationSchema>;

export interface IDigitalAssetGovernanceService {
  /**
   * Evaluates if an actor (Customer or Patient) has rights to view or download a file/asset
   */
  evaluateFileAccess(params: {
    fileId: string;
    actor: {
      userId: string;
      email: string;
      role: string;
      customerId?: string;
      patientId?: string;
    };
    action: 'view' | 'download';
  }): Promise<AssetAccessEvaluation>;

  /**
   * Assigns a digital product directly to a Customer in ERPNext child table
   */
  assignDigitalProductToCustomer(data: {
    customerId: string;
    itemCode: string;
    validUntil?: string | null;
    allowDownload: boolean;
    assignedBy: string;
  }): Promise<{ success: boolean; message: string }>;

  /**
   * Revokes or removes assigned digital product from a Customer
   */
  revokeDigitalProductFromCustomer(data: {
    customerId: string;
    itemCode: string;
  }): Promise<{ success: boolean }>;
}
