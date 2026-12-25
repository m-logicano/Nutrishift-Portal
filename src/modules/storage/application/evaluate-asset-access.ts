import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { STORAGE_COPY } from '@/copy/storage';
import { erpnext } from '@/lib/erpnext/client';
import {
  FileNotFoundError,
  StorageOperationNotImplementedError,
} from '../domain/storage.errors';
import {
  evaluateFileAccessPolicy,
  fetchStoredFileMetadata,
} from './file-access-policy';

export interface AssetAccessEvaluation {
  allowed: boolean;
  mode: 'inline_view' | 'attachment_download' | 'denied';
  reason?: string;
  fileName?: string;
  contentType?: string;
}

export interface IDigitalAssetGovernanceService {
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

  assignDigitalProductToCustomer(data: {
    customerId: string;
    itemCode: string;
    validUntil?: string | null;
    allowDownload: boolean;
    assignedBy: string;
  }): Promise<{ success: boolean; message: string; alreadyAssigned: boolean }>;

  revokeDigitalProductFromCustomer(data: {
    customerId: string;
    itemCode: string;
  }): Promise<{ success: boolean }>;
}

/**
 * Evaluates and manages access governance for protected clinical documents and digital assets.
 */
export class DigitalAssetGovernanceService implements IDigitalAssetGovernanceService {
  /**
   * Evaluates if an actor (Customer, Patient, or Staff) has rights to view or download a stored file.
   */
  async evaluateFileAccess(params: {
    fileId: string;
    actor: {
      userId: string;
      email: string;
      role: string;
      customerId?: string;
      patientId?: string;
    };
    action: 'view' | 'download';
  }): Promise<AssetAccessEvaluation> {
    const { fileId, actor, action } = params;

    if (!actor || !actor.email) {
      return {
        allowed: false,
        mode: 'denied',
        reason: STORAGE_COPY.ar.accessReasons.unauthenticated,
      };
    }

    let fileDoc;
    try {
      fileDoc = await fetchStoredFileMetadata(fileId);
    } catch (err) {
      if (err instanceof FileNotFoundError) {
        return {
          allowed: false,
          mode: 'denied',
          reason: STORAGE_COPY.ar.accessReasons.fileNotFound,
        };
      }
      throw err;
    }

    const decision = evaluateFileAccessPolicy(fileDoc, actor, action);
    if (!decision.allowed) {
      return { allowed: false, mode: 'denied', reason: decision.reason };
    }

    return {
      allowed: true,
      mode: decision.mode,
      fileName: fileDoc.file_name,
    };
  }

  /**
   * Idempotently assigns a digital product to a Customer in ERPNext using
   * GET -> deduplicate/merge -> PUT so existing entitlements are never overwritten.
   */
  async assignDigitalProductToCustomer(data: {
    customerId: string;
    itemCode: string;
    validUntil?: string | null;
    allowDownload: boolean;
    assignedBy: string;
  }): Promise<{ success: boolean; message: string; alreadyAssigned: boolean }> {
    const customerId = data.customerId.trim();
    const itemCode = data.itemCode.trim();
    if (!customerId) {
      throw new Error('[DigitalAssetGovernanceService] customerId is required to assign a digital product.');
    }
    if (!itemCode) {
      throw new Error('[DigitalAssetGovernanceService] itemCode is required to assign a digital product.');
    }

    const AssignedItemRowSchema = z
      .object({
        name: z.string().optional(),
        item_code: z.string(),
        assigned_date: z.string().optional(),
        valid_until: z.string().nullable().optional(),
        allow_download: z.union([z.number(), z.boolean()]).optional(),
        assigned_by: z.string().optional(),
      })
      .passthrough();

    const CustomerEntitlementsSchema = z
      .object({
        name: z.string().optional(),
        custom_assigned_digital_products: z.array(AssignedItemRowSchema).optional(),
      })
      .passthrough();

    const encodedId = encodeURIComponent(customerId);
    const existingCustomer = await erpnext.get(
      `/api/resource/Customer/${encodedId}?fields=["name","custom_assigned_digital_products"]`,
      CustomerEntitlementsSchema,
      { revalidate: false }
    );

    const existingRows = existingCustomer.custom_assigned_digital_products ?? [];
    const today = new Date().toISOString().split('T')[0];
    const matchIndex = existingRows.findIndex((row) => row.item_code === itemCode);

    const nextRow = {
      item_code: itemCode,
      assigned_date: today,
      valid_until: data.validUntil || undefined,
      allow_download: data.allowDownload ? 1 : 0,
      assigned_by: data.assignedBy,
    };

    const mergedRows =
      matchIndex >= 0
        ? existingRows.map((row, idx) => (idx === matchIndex ? { ...row, ...nextRow } : row))
        : [...existingRows, nextRow];

    await erpnext.put(`/api/resource/Customer/${encodedId}`, z.unknown(), {
      custom_assigned_digital_products: mergedRows,
    });

    try {
      revalidateTag(`customer-assigned-${customerId}`, 'max');
    } catch {
      // Outside Next.js request lifecycle (e.g. background worker or unit test)
    }

    return {
      success: true,
      alreadyAssigned: matchIndex >= 0,
      message:
        matchIndex >= 0
          ? 'Digital product entitlement updated idempotently'
          : 'Digital product assigned successfully',
    };
  }

  /**
   * Fails loud until ERPNext Customer child-table revocation is implemented.
   */
  async revokeDigitalProductFromCustomer(data: {
    customerId: string;
    itemCode: string;
  }): Promise<{ success: boolean }> {
    throw new StorageOperationNotImplementedError(
      'DigitalAssetGovernanceService.revokeDigitalProductFromCustomer',
      `ERPNext child-table revocation is not implemented for customer="${data.customerId}", item="${data.itemCode}".`
    );
  }
}
