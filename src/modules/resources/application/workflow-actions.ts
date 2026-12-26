import { z } from 'zod';
import { WORKFLOW_DOMAIN_EVENTS } from '@/config/workflows';
import { ensureResourceProvidersBootstrapped } from '@/lib/bootstrap/register-resource-providers';
import { AssessmentDispatcherService } from '@/modules/assessments/application/dispatch-assessment-link.service';
import { resourceCatalogService } from './resource-catalog.service';
import type { IWorkflowRegistry } from '@/modules/workflows/domain/contracts/workflow-registry.contract';

const GrantDigitalProductInputSchema = z.object({
  customerId: z.string().trim().min(1).describe('Customer ID or $customerId'),
  itemCode: z.string().trim().min(1).describe('ERPNext digital product itemCode'),
  allowDownload: z.boolean().default(true).describe('Allow customer to download the asset'),
  validUntil: z.string().trim().optional().describe('Optional YYYY-MM-DD expiry date'),
});

const GrantRegisteredAssetInputSchema = z.object({
  customerId: z.string().trim().min(1).describe('Customer ID or $customerId'),
  patientId: z.string().trim().optional().describe('Optional Patient ID or $patientId context'),
  resourceId: z.string().trim().min(1).describe('Registered asset ID or slug from app_resources'),
  allowDownload: z.boolean().default(true).describe('Allow customer to download the resource'),
  validUntil: z.string().trim().optional().describe('Optional YYYY-MM-DD expiry date'),
});

const DispatchAssessmentInputSchema = z.object({
  appointmentId: z.string().trim().min(1).describe('Appointment ID or $appointmentId'),
  patientId: z.string().trim().min(1).describe('Patient ID or $patientId'),
  customerId: z.string().trim().min(1).describe('Customer ID or $customerId'),
  patientName: z.string().trim().min(1).describe('Patient name or $patientName'),
  patientPhone: z.string().trim().default('').describe('Patient phone or $patientPhone'),
  patientEmail: z.string().trim().optional().describe('Patient email or $patientEmail'),
  formId: z.string().trim().min(1).describe('Assessment form ID from assessment_forms'),
  targetChannels: z
    .array(z.enum(['whatsapp', 'email']))
    .min(1)
    .default(['whatsapp'])
    .describe('Channels for sending personalized assessment link'),
});

const PatientManualTriggerPayloadSchema = z.object({
  patientId: z.string().min(1),
  customerId: z.string().nullable().optional(),
  patientName: z.string().optional(),
  patientPhone: z.string().nullable().optional(),
  patientEmail: z.string().nullable().optional(),
  patientSex: z.string().nullable().optional(),
  primaryGoal: z.string().nullable().optional(),
  actorUserId: z.string().optional(),
});

export function registerResourcesWorkflowActions(registry: IWorkflowRegistry): void {
  const dispatcher = new AssessmentDispatcherService();

  registry.registerTrigger({
    event: WORKFLOW_DOMAIN_EVENTS.PATIENT_MANUAL_TRIGGERED,
    module: 'resources',
    label: 'Manual Trigger from Patient Profile',
    description:
      'Fired when a clinician manually triggers a workflow from a patient profile Communications tab.',
    payloadSchema: PatientManualTriggerPayloadSchema,
  });

  registry.registerAction({
    id: 'resources.grant_digital_product',
    module: 'resources',
    label: 'Grant Digital Product Entitlement',
    description:
      'Idempotently grants an ERPNext digital book/product to the Customer account (preserving existing entitlements).',
    inputSchema: GrantDigitalProductInputSchema,
    outputHints: ['$granted', '$alreadyAssigned', '$itemCode'],
    execute: async (input, context) => {
      try {
        if (input.customerId.startsWith('$')) {
          return {
            success: false,
            error: `Unresolved customerId placeholder "${input.customerId}".`,
          };
        }
        ensureResourceProvidersBootstrapped();
        const res = await resourceCatalogService.grantResourceEntitlement(
          { providerKey: 'digital_product', resourceId: input.itemCode },
          {
            tenantId: context.tenantId,
            customerId: input.customerId,
            allowDownload: input.allowDownload,
            validUntil: input.validUntil || null,
            grantedBy: String(context.variables.actorUserId ?? 'workflow-engine'),
            sourceModule: 'workflows',
          }
        );
        return {
          success: true,
          output: {
            granted: res.granted,
            alreadyAssigned: res.alreadyGranted,
            itemCode: input.itemCode,
          },
        };
      } catch (err) {
        return { success: false, error: (err as Error).message };
      }
    },
  });

  registry.registerAction({
    id: 'resources.grant_registered_asset',
    module: 'resources',
    label: 'Grant Clinic Resource Entitlement',
    description:
      'Idempotently grants a registered_asset guide/resource to the Customer portal library (My Library).',
    inputSchema: GrantRegisteredAssetInputSchema,
    outputHints: ['$granted', '$alreadyAssigned', '$resourceId'],
    execute: async (input, context) => {
      try {
        if (input.customerId.startsWith('$')) {
          return {
            success: false,
            error: `Unresolved customerId placeholder "${input.customerId}".`,
          };
        }
        if (input.patientId && input.patientId.startsWith('$')) {
          return {
            success: false,
            error: `Unresolved patientId placeholder "${input.patientId}".`,
          };
        }
        ensureResourceProvidersBootstrapped();
        const res = await resourceCatalogService.grantResourceEntitlement(
          { providerKey: 'registered_asset', resourceId: input.resourceId },
          {
            tenantId: context.tenantId,
            customerId: input.customerId,
            patientId: input.patientId || null,
            allowDownload: input.allowDownload,
            validUntil: input.validUntil || null,
            grantedBy: String(context.variables.actorUserId ?? 'workflow-engine'),
            sourceModule: 'workflows',
          }
        );
        return {
          success: true,
          output: {
            granted: res.granted,
            alreadyAssigned: res.alreadyGranted,
            resourceId: res.resourceId,
          },
        };
      } catch (err) {
        return { success: false, error: (err as Error).message };
      }
    },
  });

  registry.registerAction({
    id: 'resources.dispatch_assessment',
    module: 'resources',
    label: 'Dispatch Clinical Assessment Form',
    description:
      'Generates a personalized prefilled link for a registered assessment form and sends it via WhatsApp/Email.',
    inputSchema: DispatchAssessmentInputSchema,
    outputHints: ['$targetUrl', '$dispatchStatus', '$providerMessageId'],
    execute: async (input, context) => {
      try {
        const res = await dispatcher.dispatchAssessmentInvitation({
          tenantId: context.tenantId,
          appointmentId: input.appointmentId,
          patientId: input.patientId,
          customerId: input.customerId,
          patientName: input.patientName,
          patientPhone: input.patientPhone,
          patientEmail: input.patientEmail ?? null,
          formId: input.formId,
          autoDispatchOnUnlock: true,
          targetChannels: input.targetChannels,
          dispatchMode: 'outbox',
        });
        return {
          success: true,
          output: {
            targetUrl: res.targetUrl,
            dispatchStatus: res.dispatchStatus,
            missingPrerequisites: res.missingPrerequisites ?? [],
            providerMessageId: res.providerMessageId,
          },
        };
      } catch (err) {
        return { success: false, error: (err as Error).message };
      }
    },
  });
}
