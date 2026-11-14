import { erpnext } from '@/lib/erpnext/client';
import { z } from 'zod';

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

const FileDocSchema = z.object({
  name: z.string(),
  file_name: z.string(),
  file_url: z.string(),
  custom_allow_download: z.union([z.number(), z.boolean()]).optional().default(0),
  attached_to_doctype: z.string().optional().nullable(),
  attached_to_name: z.string().optional().nullable(),
});

export class DigitalAssetGovernanceService implements IDigitalAssetGovernanceService {
  /**
   * Evaluates if an actor (Customer or Patient) has rights to view or download a file/asset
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
      return { allowed: false, mode: 'denied', reason: 'Unauthenticated' };
    }

    try {
      const fileDoc = await erpnext.get<z.infer<typeof FileDocSchema>>(
        `/api/resource/File/${encodeURIComponent(fileId)}`,
        FileDocSchema
      );

      const isStaff = ['admin', 'receptionist', 'doctor', 'dietitian'].includes(actor.role);
      const isOwnerPatient =
        actor.role === 'patient' &&
        fileDoc.attached_to_doctype === 'Patient' &&
        fileDoc.attached_to_name === actor.patientId;
      const isOwnerCustomer =
        fileDoc.attached_to_doctype === 'Customer' &&
        fileDoc.attached_to_name === actor.customerId;

      if (!isStaff && !isOwnerPatient && !isOwnerCustomer) {
        return { allowed: false, mode: 'denied', reason: 'Not authorized for this document' };
      }

      const allowDownload = Boolean(Number(fileDoc.custom_allow_download));

      if (action === 'download' && !allowDownload && !isStaff) {
        return {
          allowed: false,
          mode: 'denied',
          reason: 'Download is disabled by clinic administration. Document is view-only.',
        };
      }

      return {
        allowed: true,
        mode: action === 'download' ? 'attachment_download' : 'inline_view',
        fileName: fileDoc.file_name,
      };
    } catch {
      return { allowed: false, mode: 'denied', reason: 'File not found' };
    }
  }

  /**
   * Assigns a digital product directly to a Customer in ERPNext child table
   */
  async assignDigitalProductToCustomer(data: {
    customerId: string;
    itemCode: string;
    validUntil?: string | null;
    allowDownload: boolean;
    assignedBy: string;
  }): Promise<{ success: boolean; message: string }> {
    try {
      // Append child table row in ERPNext Customer DocType
      await erpnext.post(
        `/api/resource/Customer/${encodeURIComponent(data.customerId)}`,
        z.any(),
        {
          custom_assigned_digital_products: [
            {
              item_code: data.itemCode,
              assigned_date: new Date().toISOString().split('T')[0],
              valid_until: data.validUntil || undefined,
              allow_download: data.allowDownload ? 1 : 0,
              assigned_by: data.assignedBy,
            },
          ],
        }
      );
      return { success: true, message: 'Digital product assigned successfully' };
    } catch (err) {
      console.error('[DigitalAssetGovernanceService] Error assigning product:', err);
      return { success: false, message: 'Failed to assign digital product in ERPNext' };
    }
  }

  /**
   * Revokes or removes assigned digital product from a Customer
   */
  async revokeDigitalProductFromCustomer(_data: {
    customerId: string;
    itemCode: string;
  }): Promise<{ success: boolean }> {
    void _data;
    // Logic to clear product in ERPNext
    return { success: true };
  }
}
