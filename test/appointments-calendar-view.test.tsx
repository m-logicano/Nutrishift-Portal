import { describe, it, expect } from 'vitest';
import { AppointmentsCalendarView } from '@/components/admin/AppointmentsCalendarView';
import { DayCapacityTooltip } from '@/components/admin/DayCapacityTooltip';
import { APPOINTMENTS_COPY } from '@/copy/appointments';

describe('AppointmentsCalendarView & DayCapacityTooltip Structure & Copy Tests', () => {
  it('exports valid AppointmentsCalendarView and DayCapacityTooltip functional components', () => {
    expect(typeof AppointmentsCalendarView).toBe('function');
    expect(AppointmentsCalendarView.name).toBe('AppointmentsCalendarView');
    expect(typeof DayCapacityTooltip).toBe('function');
    expect(DayCapacityTooltip.name).toBe('DayCapacityTooltip');
  });

  it('ensures all modernized calendar copy keys exist in Arabic', () => {
    const calendarCopy = APPOINTMENTS_COPY.ar.calendar;
    expect(calendarCopy.title).toBe('التقويم الشهري والأسبوعي للمواعيد');
    expect(calendarCopy.bookOnThisDay).toBe('حجز موعد في هذا اليوم');
    expect(calendarCopy.bookFirstAppointment).toBe('حجز أول موعد في هذا اليوم');
    expect(calendarCopy.dayScheduleDetails).toBe('جدول وتفاصيل مواعيد اليوم');
    expect(calendarCopy.allStatuses).toBe('الكل');
    expect(calendarCopy.filterByStatus).toBe('فلترة حسب الحالة:');
    expect(calendarCopy.filterLegendAll).toBe('الكل');
    expect(calendarCopy.monthlyTelemetry.totalAppointments).toBe('إجمالي مواعيد الشهر');
    expect(calendarCopy.monthlyTelemetry.busiestDay).toBe('اليوم الأكثر إشغالاً');
    expect(calendarCopy.monthlyTelemetry.availableSlots).toBe('سعة متاحة');
    expect(calendarCopy.monthlyTelemetry.workingDays).toBe('أيام العمل');
    expect(calendarCopy.dayAppointmentsCount(5)).toBe('5 موعد مسجل');
    expect(calendarCopy.phone).toBe('الهاتف');
    expect(calendarCopy.callPatient).toBe('اتصال');
    expect(calendarCopy.whatsappPatient).toBe('واتساب');
    expect(calendarCopy.paid).toBe('مدفوع');
    expect(calendarCopy.unpaid).toBe('غير مدفوع');
    expect(calendarCopy.partiallyPaid).toBe('مدفوع جزئياً');
    expect(calendarCopy.checkInAction).toBe('تسجيل حضور بالعيادة');
    expect(calendarCopy.confirmAppointmentAction).toBe('تأكيد الموعد');
    expect(calendarCopy.viewInFullDirectory).toBe('عرض في سجل المواعيد الكامل');
    expect(calendarCopy.allDoctorsToday).toBe('جميع الأطباء');
  });

  it('ensures all modernized calendar copy keys exist in English', () => {
    const calendarCopy = APPOINTMENTS_COPY.en.calendar;
    expect(calendarCopy.title).toBe('Appointment Calendar');
    expect(calendarCopy.bookOnThisDay).toBe('Book Appointment on this Day');
    expect(calendarCopy.bookFirstAppointment).toBe('Book First Appointment Today');
    expect(calendarCopy.dayScheduleDetails).toBe('Day Schedule & Appointment Details');
    expect(calendarCopy.allStatuses).toBe('All');
    expect(calendarCopy.filterByStatus).toBe('Filter by status:');
    expect(calendarCopy.filterLegendAll).toBe('All');
    expect(calendarCopy.monthlyTelemetry.totalAppointments).toBe('Month Appointments');
    expect(calendarCopy.dayAppointmentsCount(3)).toBe('3 appointments recorded');
    expect(calendarCopy.phone).toBe('Phone');
    expect(calendarCopy.callPatient).toBe('Call');
    expect(calendarCopy.whatsappPatient).toBe('WhatsApp');
    expect(calendarCopy.paid).toBe('Paid');
    expect(calendarCopy.unpaid).toBe('Unpaid');
    expect(calendarCopy.partiallyPaid).toBe('Partially Paid');
    expect(calendarCopy.checkInAction).toBe('Check In Patient');
    expect(calendarCopy.confirmAppointmentAction).toBe('Confirm Appointment');
    expect(calendarCopy.viewInFullDirectory).toBe('View in Full Directory');
    expect(calendarCopy.allDoctorsToday).toBe('All Doctors');
  });

  it('validates status copy labels in Arabic and English', () => {
    expect(APPOINTMENTS_COPY.ar.dayStatus.available).toBe('متاح');
    expect(APPOINTMENTS_COPY.ar.dayStatus.partiallyReserved).toBe('حجز جزئي');
    expect(APPOINTMENTS_COPY.ar.dayStatus.fullyReserved).toBe('مكتمل بالكامل');
    expect(APPOINTMENTS_COPY.ar.dayStatus.noSchedule).toBe('عطلة');

    expect(APPOINTMENTS_COPY.en.dayStatus.available).toBe('Available');
    expect(APPOINTMENTS_COPY.en.dayStatus.partiallyReserved).toBe('Partially Reserved');
    expect(APPOINTMENTS_COPY.en.dayStatus.fullyReserved).toBe('Fully Booked');
    expect(APPOINTMENTS_COPY.en.dayStatus.noSchedule).toBe('Off Duty');
  });
});
