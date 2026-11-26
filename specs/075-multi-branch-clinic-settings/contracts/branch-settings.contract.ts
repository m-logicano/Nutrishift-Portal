import { z } from 'zod';
import { ClinicBranchSchema } from '@/modules/admin/clinic-settings.types';

/**
 * Server Action Contract: Save or Update Clinic Branch
 */
export const SaveClinicBranchPayloadSchema = ClinicBranchSchema.extend({
  id: z.string().optional(), // Auto-generated if creating new branch
});

export type SaveClinicBranchPayload = z.infer<typeof SaveClinicBranchPayloadSchema>;

export const SaveClinicBranchResponseSchema = z.object({
  success: z.boolean(),
  branch: ClinicBranchSchema.optional(),
  error: z.string().optional(),
});

export type SaveClinicBranchResponse = z.infer<typeof SaveClinicBranchResponseSchema>;

/**
 * Server Action Contract: Delete Branch
 */
export const DeleteClinicBranchPayloadSchema = z.object({
  branchId: z.string().min(1),
});

export type DeleteClinicBranchPayload = z.infer<typeof DeleteClinicBranchPayloadSchema>;

export const DeleteClinicBranchResponseSchema = z.object({
  success: z.boolean(),
  error: z.string().optional(),
});

export type DeleteClinicBranchResponse = z.infer<typeof DeleteClinicBranchResponseSchema>;

/**
 * Server Action Contract: Set Active Working Branch for Operator Session
 */
export const SetActiveBranchPayloadSchema = z.object({
  branchId: z.string().min(1),
});

export type SetActiveBranchPayload = z.infer<typeof SetActiveBranchPayloadSchema>;

export const SetActiveBranchResponseSchema = z.object({
  success: z.boolean(),
  activeBranchId: z.string().optional(),
  error: z.string().optional(),
});

export type SetActiveBranchResponse = z.infer<typeof SetActiveBranchResponseSchema>;
