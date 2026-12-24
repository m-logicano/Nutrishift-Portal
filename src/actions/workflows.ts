'use server';

import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { WORKFLOW_STATUSES } from '@/config/workflows';
import { logAudit } from '@/lib/audit/logger';
import { requireStaff } from '@/lib/auth/guards';
import { outboxRepo } from '@/lib/outbox/outbox.repo';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';
import { workflowInstanceRepo } from '@/modules/workflows/infrastructure/repos/workflow-instance.repo';
import { getMariaDbPool } from '@/server/db/pool';

/**
 * Mutation-only Server Action: retries a FAILED patient workflow run as a fresh instance.
 */
export async function retryPatientWorkflowAction(
  instanceId: string
): Promise<{ success: true; newInstanceId: string } | { success: false; error: string }> {
  try {
    const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);
    const { tenantId } = await resolveAuthorizedTenantId();
    const cleanId = (instanceId || '').trim();
    if (!cleanId) {
      return { success: false, error: 'Workflow instance ID is required.' };
    }

    const existing = await workflowInstanceRepo.getById(cleanId, tenantId);
    if (!existing) {
      return { success: false, error: 'Workflow instance not found.' };
    }
    if (existing.status !== WORKFLOW_STATUSES.FAILED) {
      return { success: false, error: 'Only failed workflow instances can be retried.' };
    }

    const pool = getMariaDbPool();
    let newInstanceId: string;

    if (pool) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const created = await workflowInstanceRepo.createWithConnection(connection, {
          workflowId: existing.workflow_id,
          tenantId,
          triggerEvent: existing.trigger_event,
          subjectPatientId: existing.subject_patient_id ?? null,
          subjectAppointmentId: existing.subject_appointment_id ?? null,
          dedupKey: null,
          initialPayload: existing.initial_payload,
          initialContext: {
            event: existing.trigger_event,
            ...existing.initial_payload,
            retriedFromInstanceId: existing.id,
          },
          status: WORKFLOW_STATUSES.PENDING,
        });
        if (!created) {
          throw new Error('Failed to create retry workflow instance.');
        }
        await outboxRepo.insertEvent(connection, {
          tenantId,
          eventType: 'workflow.execute',
          aggregateType: 'WorkflowInstance',
          aggregateId: created.id,
          payloadJson: {
            instanceId: created.id,
            workflowId: existing.workflow_id,
            tenantId,
          },
        });
        await connection.commit();
        newInstanceId = created.id;
      } catch (err) {
        await connection.rollback();
        throw err;
      } finally {
        connection.release();
      }
    } else {
      const created = await workflowInstanceRepo.create({
        workflowId: existing.workflow_id,
        tenantId,
        triggerEvent: existing.trigger_event,
        subjectPatientId: existing.subject_patient_id ?? null,
        subjectAppointmentId: existing.subject_appointment_id ?? null,
        dedupKey: null,
        initialPayload: existing.initial_payload,
        initialContext: {
          event: existing.trigger_event,
          ...existing.initial_payload,
          retriedFromInstanceId: existing.id,
        },
        status: WORKFLOW_STATUSES.PENDING,
      });
      await outboxRepo.insertEvent(null, {
        tenantId,
        eventType: 'workflow.execute',
        aggregateType: 'WorkflowInstance',
        aggregateId: created.id,
        payloadJson: {
          instanceId: created.id,
          workflowId: existing.workflow_id,
          tenantId,
        },
      });
      newInstanceId = created.id;
    }

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole,
      action: 'workflow.retry',
      targetType: 'WorkflowInstance',
      targetId: newInstanceId,
      metadata: { retriedFromInstanceId: existing.id, workflowId: existing.workflow_id },
    });

    return { success: true, newInstanceId };
  } catch (err) {
    console.error('[retryPatientWorkflowAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to retry workflow.',
    };
  }
}
