import crypto from 'node:crypto';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import {
  assertMariaDbOrTest,
  executeQuery,
  getMariaDbPool,
  isVitestRuntime,
  type SqlParam,
} from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import type {
  AppointmentAssessmentDispatch,
  AppointmentAssessmentSummary,
  AssignmentSource,
  DispatchChannel,
  DispatchStatus,
} from '../../domain/assessment.types';
import type {
  IAssessmentDispatchRepository,
  ListAwaitingDispatchesOptions,
  MarkDispatchOutcomeInput,
  UpsertDispatchInitialInput,
} from '../../application/ports/assessment.ports';
import { parseJsonColumn } from './repo-helpers';

interface DispatchRow extends RowDataPacket {
  id: string;
  appointment_id: string;
  patient_id: string;
  patient_name: string;
  patient_phone: string | null;
  patient_email: string | null;
  form_id: string;
  assessment_url: string;
  primary_channel: DispatchChannel;
  dispatch_status: DispatchStatus;
  assignment_source?: AssignmentSource;
  assignment_rule_id?: string | null;
  assigned_by?: string | null;
  channel_results_json: string | AppointmentAssessmentDispatch['channelResults'];
  provider_message_id: string | null;
  attempt_count: number;
  last_error: string | null;
  submitted_assessment_id: string | null;
  auto_dispatch_when_ready?: number | boolean | null;
  auto_dispatch_channels_json?: string | DispatchChannel[] | null;
  last_dispatched_at: string | Date | null;
  created_at: string | Date;
  updated_at: string | Date;
}

function mapDispatchRow(row: DispatchRow): AppointmentAssessmentDispatch {
  return {
    id: row.id,
    appointmentId: row.appointment_id,
    patientId: row.patient_id,
    patientName: row.patient_name,
    patientPhone: row.patient_phone,
    patientEmail: row.patient_email,
    formId: row.form_id,
    assessmentUrl: row.assessment_url,
    primaryChannel: row.primary_channel,
    dispatchStatus: row.dispatch_status,
    assignmentSource: (row.assignment_source as AssignmentSource) || 'rule_auto',
    assignmentRuleId: row.assignment_rule_id ?? null,
    assignedBy: row.assigned_by ?? null,
    channelResults: parseJsonColumn(row.channel_results_json, {}),
    providerMessageId: row.provider_message_id,
    attemptCount: Number(row.attempt_count ?? 0),
    lastError: row.last_error,
    submittedAssessmentId: row.submitted_assessment_id,
    autoDispatchWhenReady: Boolean(row.auto_dispatch_when_ready),
    autoDispatchChannels: parseJsonColumn<DispatchChannel[] | null>(
      row.auto_dispatch_channels_json ?? null,
      null
    ),
    lastDispatchedAt: row.last_dispatched_at
      ? formatMariaDbDateTime(row.last_dispatched_at)
      : null,
    createdAt: formatMariaDbDateTime(row.created_at),
    updatedAt: formatMariaDbDateTime(row.updated_at),
  };
}

export class MariaDbAssessmentDispatchRepository implements IAssessmentDispatchRepository {
  async upsertForAppointmentForm(
    input: UpsertDispatchInitialInput
  ): Promise<AppointmentAssessmentDispatch> {
    assertMariaDbOrTest(getMariaDbPool(), 'MariaDbAssessmentDispatchRepository');
    const id = crypto.randomUUID();
    const now = formatMariaDbDateTime(new Date());
    const source = input.assignmentSource || 'rule_auto';
    const initialStatus: DispatchStatus = input.dispatchStatus ?? 'pending';
    const autoReady = input.autoDispatchWhenReady ? 1 : 0;
    const autoChannelsJson = input.autoDispatchChannels
      ? JSON.stringify(input.autoDispatchChannels)
      : null;

    await executeQuery(
      `INSERT INTO appointment_assessment_dispatches (
        id, appointment_id, patient_id, patient_name, patient_phone, patient_email,
        form_id, assessment_url, primary_channel, dispatch_status,
        auto_dispatch_when_ready, auto_dispatch_channels_json,
        channel_results_json, attempt_count, assignment_source, assignment_rule_id, assigned_by,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        patient_name = VALUES(patient_name),
        patient_phone = VALUES(patient_phone),
        patient_email = VALUES(patient_email),
        assessment_url = VALUES(assessment_url),
        primary_channel = VALUES(primary_channel),
        dispatch_status = CASE
          WHEN dispatch_status IN ('sent', 'partial') THEN dispatch_status
          ELSE VALUES(dispatch_status)
        END,
        auto_dispatch_when_ready = CASE
          WHEN dispatch_status IN ('sent', 'partial') THEN 0
          WHEN VALUES(auto_dispatch_when_ready) = 1 THEN 1
          ELSE auto_dispatch_when_ready
        END,
        auto_dispatch_channels_json = COALESCE(VALUES(auto_dispatch_channels_json), auto_dispatch_channels_json),
        assignment_source = COALESCE(VALUES(assignment_source), assignment_source),
        assignment_rule_id = COALESCE(VALUES(assignment_rule_id), assignment_rule_id),
        assigned_by = COALESCE(VALUES(assigned_by), assigned_by),
        updated_at = VALUES(updated_at)`,
      [
        id,
        input.appointmentId,
        input.patientId,
        input.patientName,
        input.patientPhone,
        input.patientEmail,
        input.formId,
        input.assessmentUrl,
        input.primaryChannel,
        initialStatus,
        autoReady,
        autoChannelsJson,
        JSON.stringify({}),
        source,
        input.assignmentRuleId ?? null,
        input.assignedBy ?? null,
        now,
        now,
      ]
    );

    const record = await this.findByAppointmentAndForm(input.appointmentId, input.formId);
    if (!record) {
      throw new Error(
        `DispatchRepository: failed to load record after upsert for ${input.appointmentId} / ${input.formId}`
      );
    }
    return record;
  }

  async upsertInitial(input: UpsertDispatchInitialInput): Promise<AppointmentAssessmentDispatch> {
    return this.upsertForAppointmentForm(input);
  }

  async markAttemptOutcome(
    appointmentId: string,
    formIdOrUpdate: string | MarkDispatchOutcomeInput,
    maybeUpdate?: MarkDispatchOutcomeInput
  ): Promise<AppointmentAssessmentDispatch> {
    assertMariaDbOrTest(getMariaDbPool(), 'MariaDbAssessmentDispatchRepository');
    const now = formatMariaDbDateTime(new Date());

    let formId: string | null = null;
    let update: MarkDispatchOutcomeInput;

    if (typeof formIdOrUpdate === 'string') {
      formId = formIdOrUpdate;
      update = maybeUpdate!;
    } else {
      update = formIdOrUpdate;
    }

    const isHoldStatus = update.dispatchStatus === 'awaiting_prerequisites';
    const nextAutoReady =
      update.autoDispatchWhenReady !== undefined
        ? update.autoDispatchWhenReady
          ? 1
          : 0
        : isHoldStatus
        ? 1
        : 0;
    const nextAutoChannels =
      update.autoDispatchChannels !== undefined
        ? update.autoDispatchChannels
          ? JSON.stringify(update.autoDispatchChannels)
          : null
        : null;

    if (formId) {
      await executeQuery(
        `UPDATE appointment_assessment_dispatches
         SET dispatch_status = ?,
             auto_dispatch_when_ready = ?,
             auto_dispatch_channels_json = COALESCE(?, auto_dispatch_channels_json),
             channel_results_json = ?,
             provider_message_id = COALESCE(?, provider_message_id),
             attempt_count = CASE WHEN ? THEN attempt_count ELSE attempt_count + 1 END,
             last_error = ?,
             last_dispatched_at = CASE WHEN ? THEN last_dispatched_at ELSE ? END,
             updated_at = ?
         WHERE appointment_id = ? AND form_id = ?`,
        [
          update.dispatchStatus,
          nextAutoReady,
          nextAutoChannels,
          JSON.stringify(update.channelResults),
          update.providerMessageId ?? null,
          isHoldStatus ? 1 : 0,
          update.lastError ?? null,
          isHoldStatus ? 1 : 0,
          now,
          now,
          appointmentId,
          formId,
        ]
      );
      const record = await this.findByAppointmentAndForm(appointmentId, formId);
      if (!record) {
        throw new Error(
          `DispatchRepository: missing dispatch record for appointment ${appointmentId} / ${formId}`
        );
      }
      return record;
    } else {
      await executeQuery(
        `UPDATE appointment_assessment_dispatches
         SET dispatch_status = ?,
             channel_results_json = ?,
             provider_message_id = COALESCE(?, provider_message_id),
             attempt_count = attempt_count + 1,
             last_error = ?,
             last_dispatched_at = ?,
             updated_at = ?
         WHERE appointment_id = ?`,
        [
          update.dispatchStatus,
          JSON.stringify(update.channelResults),
          update.providerMessageId ?? null,
          update.lastError ?? null,
          now,
          now,
          appointmentId,
        ]
      );
      const record = await this.findByAppointmentId(appointmentId);
      if (!record) {
        throw new Error(
          `DispatchRepository: missing dispatch record for appointment ${appointmentId}`
        );
      }
      return record;
    }
  }

  async linkSubmission(
    appointmentId: string,
    formIdOrAssessmentId: string,
    maybeAssessmentId?: string
  ): Promise<void> {
    assertMariaDbOrTest(getMariaDbPool(), 'MariaDbAssessmentDispatchRepository');
    const now = formatMariaDbDateTime(new Date());

    if (maybeAssessmentId) {
      const formId = formIdOrAssessmentId;
      const assessmentId = maybeAssessmentId;
      await executeQuery(
        `UPDATE appointment_assessment_dispatches
         SET submitted_assessment_id = ?, updated_at = ?
         WHERE appointment_id = ? AND form_id = ?`,
        [assessmentId, now, appointmentId, formId]
      );
    } else {
      const assessmentId = formIdOrAssessmentId;
      await executeQuery(
        `UPDATE appointment_assessment_dispatches
         SET submitted_assessment_id = ?, updated_at = ?
         WHERE appointment_id = ?`,
        [assessmentId, now, appointmentId]
      );
    }
  }

  async findByAppointmentId(appointmentId: string): Promise<AppointmentAssessmentDispatch | null> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentDispatchRepository');
    if (!pool && isVitestRuntime()) {
      return null;
    }
    const rows = await executeQuery<DispatchRow[]>(
      'SELECT * FROM appointment_assessment_dispatches WHERE appointment_id = ? ORDER BY created_at ASC LIMIT 1',
      [appointmentId]
    );
    return rows[0] ? mapDispatchRow(rows[0]) : null;
  }

  async findByAppointmentAndForm(
    appointmentId: string,
    formId: string
  ): Promise<AppointmentAssessmentDispatch | null> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentDispatchRepository');
    if (!pool && isVitestRuntime()) {
      return null;
    }
    const rows = await executeQuery<DispatchRow[]>(
      'SELECT * FROM appointment_assessment_dispatches WHERE appointment_id = ? AND form_id = ? LIMIT 1',
      [appointmentId, formId]
    );
    return rows[0] ? mapDispatchRow(rows[0]) : null;
  }

  async findAllByAppointmentId(appointmentId: string): Promise<AppointmentAssessmentDispatch[]> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentDispatchRepository');
    if (!pool && isVitestRuntime()) {
      return [];
    }
    const rows = await executeQuery<DispatchRow[]>(
      'SELECT * FROM appointment_assessment_dispatches WHERE appointment_id = ? ORDER BY created_at ASC',
      [appointmentId]
    );
    return rows.map(mapDispatchRow);
  }

  async findByPatientId(patientId: string): Promise<AppointmentAssessmentDispatch[]> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentDispatchRepository');
    if (!pool && isVitestRuntime()) {
      return [];
    }
    const rows = await executeQuery<DispatchRow[]>(
      'SELECT * FROM appointment_assessment_dispatches WHERE patient_id = ? ORDER BY created_at DESC',
      [patientId]
    );
    return rows.map(mapDispatchRow);
  }

  async findSummariesByAppointmentIds(
    appointmentIds: string[]
  ): Promise<Record<string, AppointmentAssessmentSummary>> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentDispatchRepository');

    const result: Record<string, AppointmentAssessmentSummary> = {};
    if (!appointmentIds || appointmentIds.length === 0) {
      return result;
    }

    const uniqueIds = Array.from(new Set(appointmentIds.filter(Boolean)));
    for (const apptId of uniqueIds) {
      result[apptId] = {
        appointmentId: apptId,
        totalForms: 0,
        completedCount: 0,
        pendingUnsentCount: 0,
        awaitingPrerequisitesCount: 0,
        sentAwaitingCount: 0,
        failedCount: 0,
        statusTone: 'none',
      };
    }

    if (!pool && isVitestRuntime()) {
      return result;
    }

    const placeholders = uniqueIds.map(() => '?').join(', ');

    interface DispatchSummaryRow extends RowDataPacket {
      appointment_id: string;
      form_id: string;
      dispatch_status: DispatchStatus;
      submitted_assessment_id: string | null;
    }

    const dispatchRows = await executeQuery<DispatchSummaryRow[]>(
      `SELECT appointment_id, form_id, dispatch_status, submitted_assessment_id
       FROM appointment_assessment_dispatches
       WHERE appointment_id IN (${placeholders})`,
      uniqueIds
    );

    interface AssessmentSummaryRow extends RowDataPacket {
      appointment_id: string;
      form_id: string;
      id: string;
      status: string;
    }

    const assessmentRows = await executeQuery<AssessmentSummaryRow[]>(
      `SELECT appointment_id, form_id, id, status
       FROM patient_assessments
       WHERE appointment_id IN (${placeholders})`,
      uniqueIds
    );

    const assessmentsByApptForm = new Set<string>();
    for (const pa of assessmentRows) {
      assessmentsByApptForm.add(`${pa.appointment_id}:${pa.form_id}`);
    }

    const trackedFormsByAppt = new Map<string, Set<string>>();

    for (const d of dispatchRows) {
      const summary = result[d.appointment_id];
      if (!summary) continue;

      let formSet = trackedFormsByAppt.get(d.appointment_id);
      if (!formSet) {
        formSet = new Set<string>();
        trackedFormsByAppt.set(d.appointment_id, formSet);
      }
      formSet.add(d.form_id);

      summary.totalForms += 1;
      const isCompleted =
        Boolean(d.submitted_assessment_id) ||
        assessmentsByApptForm.has(`${d.appointment_id}:${d.form_id}`);

      if (isCompleted) {
        summary.completedCount += 1;
      } else if (d.dispatch_status === 'sent' || d.dispatch_status === 'partial') {
        summary.sentAwaitingCount += 1;
      } else if (d.dispatch_status === 'failed') {
        summary.failedCount += 1;
      } else if (d.dispatch_status === 'awaiting_prerequisites') {
        summary.awaitingPrerequisitesCount = (summary.awaitingPrerequisitesCount ?? 0) + 1;
        summary.pendingUnsentCount += 1;
      } else {
        summary.pendingUnsentCount += 1;
      }
    }

    for (const pa of assessmentRows) {
      const summary = result[pa.appointment_id];
      if (!summary) continue;

      const formSet = trackedFormsByAppt.get(pa.appointment_id);
      if (!formSet || !formSet.has(pa.form_id)) {
        summary.totalForms += 1;
        summary.completedCount += 1;
        if (!formSet) {
          trackedFormsByAppt.set(pa.appointment_id, new Set([pa.form_id]));
        } else {
          formSet.add(pa.form_id);
        }
      }
    }

    for (const apptId of uniqueIds) {
      const s = result[apptId];
      if (s.totalForms === 0) {
        s.statusTone = 'none';
      } else if (s.completedCount >= s.totalForms) {
        s.statusTone = 'completed';
      } else if (s.completedCount > 0) {
        s.statusTone = 'partial';
      } else if (s.sentAwaitingCount > 0) {
        s.statusTone = 'sent';
      } else if (s.failedCount > 0) {
        s.statusTone = 'failed';
      } else {
        s.statusTone = 'pending';
      }
    }

    return result;
  }

  async listAwaitingDispatches(
    options: ListAwaitingDispatchesOptions = {}
  ): Promise<AppointmentAssessmentDispatch[]> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentDispatchRepository');
    if (!pool && isVitestRuntime()) {
      return [];
    }

    const conditions: string[] = [
      'submitted_assessment_id IS NULL',
      "dispatch_status <> 'awaiting_prerequisites'",
    ];
    const params: SqlParam[] = [];

    if (options.appointmentIds && options.appointmentIds.length > 0) {
      const uniqueApptIds: string[] = Array.from(
        new Set(options.appointmentIds.filter((id): id is string => Boolean(id)))
      );
      if (uniqueApptIds.length > 0) {
        const placeholders = uniqueApptIds.map(() => '?').join(', ');
        conditions.push(`appointment_id IN (${placeholders})`);
        params.push(...uniqueApptIds);
      }
    }

    const limit = Math.max(1, Math.min(options.limit || 100, 500));
    const whereSql = conditions.join(' AND ');
    const query = `SELECT * FROM appointment_assessment_dispatches WHERE ${whereSql} ORDER BY created_at DESC LIMIT ${limit}`;

    const rows = await executeQuery<DispatchRow[]>(query, params);
    return rows.map(mapDispatchRow);
  }

  async listHeldForAutoDispatchByAppointment(
    appointmentId: string
  ): Promise<AppointmentAssessmentDispatch[]> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentDispatchRepository');
    if (!pool && isVitestRuntime()) {
      return [];
    }
    const rows = await executeQuery<DispatchRow[]>(
      `SELECT * FROM appointment_assessment_dispatches
       WHERE appointment_id = ?
         AND dispatch_status = 'awaiting_prerequisites'
         AND auto_dispatch_when_ready = 1
         AND submitted_assessment_id IS NULL
       ORDER BY created_at ASC`,
      [appointmentId]
    );
    return rows.map(mapDispatchRow);
  }

  async listHeldByAppointment(
    appointmentId: string
  ): Promise<AppointmentAssessmentDispatch[]> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentDispatchRepository');
    if (!pool && isVitestRuntime()) {
      return [];
    }
    const rows = await executeQuery<DispatchRow[]>(
      `SELECT * FROM appointment_assessment_dispatches
       WHERE appointment_id = ?
         AND dispatch_status = 'awaiting_prerequisites'
         AND submitted_assessment_id IS NULL
       ORDER BY created_at ASC`,
      [appointmentId]
    );
    return rows.map(mapDispatchRow);
  }

  async unlockHeldDispatch(
    appointmentId: string,
    formId: string,
    assessmentUrl: string
  ): Promise<boolean> {
    assertMariaDbOrTest(getMariaDbPool(), 'MariaDbAssessmentDispatchRepository');
    const now = formatMariaDbDateTime(new Date());
    const result = await executeQuery<ResultSetHeader>(
      `UPDATE appointment_assessment_dispatches
       SET dispatch_status = 'pending',
           assessment_url = ?,
           auto_dispatch_when_ready = 0,
           updated_at = ?
       WHERE appointment_id = ?
         AND form_id = ?
         AND dispatch_status = 'awaiting_prerequisites'
         AND submitted_assessment_id IS NULL`,
      [assessmentUrl, now, appointmentId, formId]
    );
    return result.affectedRows === 1;
  }

  async claimHeldDispatchForAutoSend(appointmentId: string, formId: string): Promise<boolean> {
    assertMariaDbOrTest(getMariaDbPool(), 'MariaDbAssessmentDispatchRepository');
    const now = formatMariaDbDateTime(new Date());
    const result = await executeQuery<ResultSetHeader>(
      `UPDATE appointment_assessment_dispatches
       SET auto_dispatch_when_ready = 0,
           updated_at = ?
       WHERE appointment_id = ?
         AND form_id = ?
         AND dispatch_status = 'awaiting_prerequisites'
         AND auto_dispatch_when_ready = 1
         AND submitted_assessment_id IS NULL`,
      [now, appointmentId, formId]
    );
    return result.affectedRows === 1;
  }

  async restoreHeldDispatchAutoSend(appointmentId: string, formId: string): Promise<void> {
    assertMariaDbOrTest(getMariaDbPool(), 'MariaDbAssessmentDispatchRepository');
    const now = formatMariaDbDateTime(new Date());
    await executeQuery(
      `UPDATE appointment_assessment_dispatches
       SET auto_dispatch_when_ready = 1,
           updated_at = ?
       WHERE appointment_id = ?
         AND form_id = ?
         AND dispatch_status = 'awaiting_prerequisites'
         AND submitted_assessment_id IS NULL`,
      [now, appointmentId, formId]
    );
  }

  async deleteUnsubmittedByAppointmentId(appointmentId: string): Promise<void> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentDispatchRepository');
    if (!pool && isVitestRuntime()) {
      return;
    }
    await executeQuery(
      'DELETE FROM appointment_assessment_dispatches WHERE appointment_id = ? AND submitted_assessment_id IS NULL',
      [appointmentId]
    );
  }
}

export const assessmentDispatchRepository = new MariaDbAssessmentDispatchRepository();
