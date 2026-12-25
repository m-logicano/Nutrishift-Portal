'use server';

import { ZodError, z } from 'zod';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { TEMPLATE_CHANNELS } from '@/config/resources';
import { logAudit } from '@/lib/audit/logger';
import { requireStaff } from '@/lib/auth/guards';
import { getPatientProfile } from '@/lib/erpnext/services';
import { formatZodError } from '@/lib/validation/zod-error';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import {
  patientDispatchService,
  type PatientDispatchResult,
} from '@/modules/communications/application/patient-dispatch.service';
import { ResourceRefSchema } from '@/modules/resources/domain/resource.types';
import { workflowEngineService } from '@/modules/workflows/application/workflow-engine.service';
import type { WorkflowStatus } from '@/config/workflows';

const SendPatientDirectMessageSchema = z.object({
  patientId: z.string().trim().min(1),
  channel: z.enum(TEMPLATE_CHANNELS),
  subject: z.string().trim().max(255).optional().nullable(),
  body: z.string().trim().min(1).max(4_000),
  resourceRef: ResourceRefSchema.optional().nullable(),
  grantEntitlement: z.boolean().optional().default(false),
  sendAsDocument: z.boolean().optional().default(false),
  locale: z.enum(['ar', 'en']).optional().default('ar'),
});

const TriggerManualWorkflowSchema = z.object({
  patientId: z.string().trim().min(1),
  workflowId: z.string().trim().min(1),
  idempotencyNonce: z.string().trim().min(8).max(80),
  locale: z.enum(['ar', 'en']).optional().default('ar'),
});

export async function sendPatientDirectMessageAction(
  rawInput: unknown
): Promise<{ readonly ok: true; readonly data: PatientDispatchResult } | { readonly ok: false; readonly error: string }> {
  try {
    const staff = await requireStaff();
    await requirePermission('clinical:communications:send');
    const input = SendPatientDirectMessageSchema.parse(rawInput);
    const tenantId = getRequiredDefaultTenantId();

    const result = await patientDispatchService.sendToPatient({
      tenantId,
      patientId: input.patientId,
      channel: input.channel,
      subject: input.subject ?? null,
      body: input.body,
      resourceRef: input.resourceRef ?? null,
      grantEntitlement: input.grantEntitlement,
      sendAsDocument: input.sendAsDocument,
      authorUserId: staff.email || staff.userId,
      sourceModule: 'chat',
      dispatchMode: 'sync',
      locale: input.locale,
    });

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole,
      action: 'patient.communication.send',
      targetType: 'Patient',
      targetId: input.patientId,
      metadata: {
        messageId: result.messageId,
        channel: result.channel,
        resourceRef: input.resourceRef ?? null,
        entitlementGranted: result.entitlementGranted,
      },
    });

    return { ok: true, data: result };
  } catch (err) {
    if (err instanceof ZodError) {
      return { ok: false, error: formatZodError(err) };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to send patient message',
    };
  }
}

export async function triggerPatientManualWorkflowAction(
  rawInput: unknown
): Promise<
  | { readonly ok: true; readonly instanceId: string; readonly status: WorkflowStatus; readonly duplicate: boolean }
  | { readonly ok: false; readonly error: string }
> {
  try {
    const staff = await requireStaff();
    await requirePermission('clinical:workflows:trigger');
    const input = TriggerManualWorkflowSchema.parse(rawInput);
    const tenantId = getRequiredDefaultTenantId();

    const patient = await getPatientProfile(input.patientId);
    if (!patient) {
      return { ok: false, error: `Patient "${input.patientId}" not found.` };
    }

    const dedupKey = `manual:${input.workflowId}:${patient.name}:${input.idempotencyNonce}`;
    const primaryGoal =
      typeof (patient as Record<string, unknown>).custom_primary_goal === 'string'
        ? String((patient as Record<string, unknown>).custom_primary_goal)
        : null;

    const result = await workflowEngineService.dispatchManualWorkflow({
      tenantId,
      workflowId: input.workflowId,
      patientId: patient.name,
      dedupKey,
      payload: {
        patientId: patient.name,
        customerId: patient.customer ?? null,
        patientName: patient.patient_name || patient.name,
        patientPhone: patient.mobile ?? null,
        patientEmail: patient.email ?? null,
        patientSex: patient.sex ?? null,
        primaryGoal,
        locale: input.locale,
        actorUserId: staff.email || staff.userId,
      },
    });

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole,
      action: 'patient.workflow.manual_trigger',
      targetType: 'Patient',
      targetId: patient.name,
      metadata: {
        workflowId: input.workflowId,
        instanceId: result.instanceId,
        status: result.status,
      },
    });

    return {
      ok: true,
      instanceId: result.instanceId,
      status: result.status,
      duplicate: result.duplicate,
    };
  } catch (err) {
    if (err instanceof ZodError) {
      return { ok: false, error: formatZodError(err) };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to trigger workflow',
    };
  }
}
