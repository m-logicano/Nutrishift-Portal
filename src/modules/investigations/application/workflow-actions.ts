import { z } from 'zod';
import type { IWorkflowRegistry } from '@/modules/workflows/domain/contracts/workflow-registry.contract';

export interface InvestigationWorkflowBindings {
  readonly mintUploadLink: (input: {
    tenantId: string;
    orderId: string;
    actorId: string;
  }) => Promise<{ uploadUrl: string; expiresAtIso: string }>;
  readonly extractDocument: (input: {
    tenantId: string;
    resultId: string;
    actorId: string;
  }) => Promise<{ status: string; criticalCount: number }>;
  readonly syncErpnextEhr: (input: {
    tenantId: string;
    resultId: string;
    actorId: string;
  }) => Promise<{ state: string; externalDocName?: string }>;
  readonly dispatchCriticalAlert: (input: {
    tenantId: string;
    resultId: string;
  }) => Promise<{ criticalCount: number }>;
}

/**
 * Registers all Clinical Investigations domain triggers and workflow action contracts.
 * Strictly imports ONLY from `src/modules/workflows/domain/contracts` per Dependency Cruiser rules.
 */
export function registerInvestigationsWorkflowActions(
  registry: IWorkflowRegistry,
  bindings?: InvestigationWorkflowBindings
): void {
  registry.registerTrigger({
    event: 'investigations.order_created',
    module: 'investigations',
    label: 'Investigation Order Created',
    description: 'Fires when a clinician orders external lab, imaging, or diagnostic tests.',
    payloadSchema: z.object({
      orderId: z.string(),
      orderNumber: z.string(),
      patientId: z.string(),
      practitionerId: z.string(),
      urgency: z.string(),
    }),
  });

  registry.registerTrigger({
    event: 'investigations.document_uploaded',
    module: 'investigations',
    label: 'Investigation Document Uploaded',
    description: 'Fires when patient upload or staff upload attaches external diagnostic files.',
    payloadSchema: z.object({
      resultId: z.string(),
      patientId: z.string(),
      orderId: z.string().nullable(),
      domain: z.string(),
      documentCount: z.number(),
    }),
  });

  registry.registerTrigger({
    event: 'investigations.result_extracted',
    module: 'investigations',
    label: 'Investigation Extraction Completed',
    description: 'Fires after Gemini extraction and deterministic flag evaluation finish.',
    payloadSchema: z.object({
      resultId: z.string(),
      patientId: z.string(),
      status: z.string(),
      criticalCount: z.number(),
    }),
  });

  registry.registerTrigger({
    event: 'investigations.result_verified',
    module: 'investigations',
    label: 'Investigation Result Verified',
    description: 'Fires when a clinician signs off an investigation result as final or amended.',
    payloadSchema: z.object({
      resultId: z.string(),
      patientId: z.string(),
      domain: z.string(),
      status: z.string(),
      criticalCount: z.number(),
    }),
  });

  registry.registerTrigger({
    event: 'investigations.critical_alert_triggered',
    module: 'investigations',
    label: 'Critical Panic Value Detected',
    description: 'Fires when a verified or extracted result crosses critical clinical panic cutoffs.',
    payloadSchema: z.object({
      resultId: z.string(),
      patientId: z.string(),
      criticalCount: z.number(),
    }),
  });

  registry.registerAction({
    id: 'investigations.mint_upload_link',
    module: 'investigations',
    label: 'Mint Scoped Upload Link',
    description: 'Generates a zero-PII 72h patient upload portal URL for an investigation order.',
    inputSchema: z.object({
      orderId: z.string().min(1),
      actorId: z.string().default('system'),
    }),
    execute: async (input, context) => {
      if (!bindings) {
        return {
          success: false,
          error: 'Investigations workflow bindings are not initialized.',
        };
      }
      const minted = await bindings.mintUploadLink({
        tenantId: context.tenantId,
        orderId: input.orderId,
        actorId: input.actorId,
      });
      return {
        success: true,
        output: {
          uploadUrl: minted.uploadUrl,
          expiresAtIso: minted.expiresAtIso,
        },
      };
    },
  });

  registry.registerAction({
    id: 'investigations.extract_document',
    module: 'investigations',
    label: 'Extract Investigation Document (Gemini)',
    description: 'Runs dynamic Google Gemini multimodal extraction and deterministic flag evaluation.',
    inputSchema: z.object({
      resultId: z.string().min(1),
      actorId: z.string().default('system'),
    }),
    execute: async (input, context) => {
      if (!bindings) {
        return { success: false, error: 'Investigations workflow bindings are not initialized.' };
      }
      const outcome = await bindings.extractDocument({
        tenantId: context.tenantId,
        resultId: input.resultId,
        actorId: input.actorId,
      });
      return { success: true, output: outcome };
    },
  });

  registry.registerAction({
    id: 'investigations.sync_erpnext_ehr',
    module: 'investigations',
    label: 'Sync Verified Result to Marely HMS',
    description: 'Idempotently pushes verified Lab Test or Clinical Procedure to Marely HMS.',
    inputSchema: z.object({
      resultId: z.string().min(1),
      actorId: z.string().default('system'),
    }),
    execute: async (input, context) => {
      if (!bindings) {
        return { success: false, error: 'Investigations workflow bindings are not initialized.' };
      }
      const res = await bindings.syncErpnextEhr({
        tenantId: context.tenantId,
        resultId: input.resultId,
        actorId: input.actorId,
      });
      return { success: true, output: res };
    },
  });

  registry.registerAction({
    id: 'investigations.dispatch_critical_alert',
    module: 'investigations',
    label: 'Dispatch Critical Lab Alert',
    description: 'Routes critical panic biomarkers to Doctor Cockpit and Patient Header sinks.',
    inputSchema: z.object({
      resultId: z.string().min(1),
    }),
    execute: async (input, context) => {
      if (!bindings) {
        return { success: false, error: 'Investigations workflow bindings are not initialized.' };
      }
      const res = await bindings.dispatchCriticalAlert({
        tenantId: context.tenantId,
        resultId: input.resultId,
      });
      return { success: true, output: res };
    },
  });
}
