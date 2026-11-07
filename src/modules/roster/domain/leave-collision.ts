/**
 * Leave Request & Appointment Collision Detector
 * Location: src/modules/roster/domain/leave-collision.ts
 *
 * Checks if a requested leave window collides with existing patient bookings.
 */

export interface AppointmentCollisionItem {
  appointmentId: string;
  patientName: string;
  patientPhone: string;
  appointmentDate: string;
  appointmentTime: string;
  serviceName?: string;
  status: string;
}

export interface CollisionCheckResult {
  hasCollisions: boolean;
  collisionCount: number;
  affectedAppointments: AppointmentCollisionItem[];
}

export interface CandidateAppointment {
  id: string;
  practitionerId?: string | null;
  patientName?: string;
  patientPhone?: string;
  appointmentDate: string;
  appointmentTime?: string;
  serviceName?: string;
  status: string;
}

export function detectLeaveCollisions(
  practitionerId: string,
  fromDate: string,
  toDate: string,
  appointments: CandidateAppointment[]
): CollisionCheckResult {
  if (!appointments || appointments.length === 0) {
    return { hasCollisions: false, collisionCount: 0, affectedAppointments: [] };
  }

  const cancelledStatuses = ['Cancelled', 'No-Show', 'ملغي', 'مرفوض'];

  const colliding = appointments.filter((apt) => {
    // If practitioner specified, match it
    if (apt.practitionerId && apt.practitionerId !== practitionerId) {
      return false;
    }

    // Skip already cancelled appointments
    if (cancelledStatuses.includes(apt.status)) {
      return false;
    }

    // Date range check: fromDate <= apt.appointmentDate <= toDate
    return apt.appointmentDate >= fromDate && apt.appointmentDate <= toDate;
  });

  const affected: AppointmentCollisionItem[] = colliding.map((c) => ({
    appointmentId: c.id,
    patientName: c.patientName || 'مريض مجهول',
    patientPhone: c.patientPhone || '',
    appointmentDate: c.appointmentDate,
    appointmentTime: c.appointmentTime || '00:00',
    serviceName: c.serviceName,
    status: c.status,
  }));

  return {
    hasCollisions: affected.length > 0,
    collisionCount: affected.length,
    affectedAppointments: affected,
  };
}
