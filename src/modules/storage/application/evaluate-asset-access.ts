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
  }): Promise<{ success: boolean; message: string }>;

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
   * Assigns a digital product directly to a Customer in ERPNext child table.
   */
  async assignDigitalProductToCustomer(data: {
    customerId: string;
    itemCode: string;
    validUntil?: string | null;
    allowDownload: boolean;
    assignedBy: string;
  }): Promise<{ success: boolean; message: string }> {
    await erpnext.post(`/api/resource/Customer/${encodeURIComponent(data.customerId)}`, z.any(), {
      custom_assigned_digital_products: [
        {
          item_code: data.itemCode,
          assigned_date: new Date().toISOString().split('T')[0],
          valid_until: data.validUntil || undefined,
          allow_download: data.allowDownload ? 1 : 0,
          assigned_by: data.assignedBy,
        },
      ],
    });
    return { success: true, message: 'Digital product assigned successfully' };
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
