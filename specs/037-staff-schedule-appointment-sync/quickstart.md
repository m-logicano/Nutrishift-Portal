# Quickstart Validation Guide: Staff & Doctor Schedule Synchronization (Feature 037)

## Prerequisites
- Local Redis running on port 6379 (`redis://127.0.0.1:6379`).
- `.env.local` configured with ERPNext credentials.

---

## Runnable Validation Scenarios

### Scenario 1: Staff Schedule Multi-Key Persistence & Batch Retrieval

```typescript
import { rosterCacheRepo } from '@/modules/roster/infrastructure/roster-cache.repo';

// 1. Save schedule for Dr. Mahmoud Mostafa with practitionerId
await rosterCacheRepo.saveStaffSchedule({
  userId: 'admin@nutri-shift.com',
  employeeId: 'admin@nutri-shift.com',
  practitionerId: 'Mahmoud Mostafa',
  days: [
    {
      dayOfWeek: 'Sunday',
      dayNumber: 0,
      isWorkingDay: true,
      fromTime: '10:00',
      toTime: '18:00',
      slotDurationMinutes: 30,
      periods: [
        {
          id: 'p-1',
          periodName: 'فترة رئيسية',
          fromTime: '10:00',
          toTime: '18:00',
          breaks: [],
        },
      ],
    },
  ],
  updatedAt: new Date().toISOString(),
});

// 2. Retrieve by userId
const userSched = await rosterCacheRepo.getStaffSchedule('admin@nutri-shift.com');
console.assert(userSched !== null, 'Schedule should be found by userId');

// 3. Retrieve by practitionerId
const pracSched = await rosterCacheRepo.getStaffScheduleByPractitioner('Mahmoud Mostafa');
console.assert(pracSched !== null, 'Schedule should be found by practitionerId');
```

---

### Scenario 2: Appointment Engine Working Window Resolution

```typescript
import { getPractitioner } from '@/modules/appointments/infrastructure/practitioner.repo';
import { getPractitionerDaySchedule } from '@/modules/appointments/infrastructure/schedule.repo';

const practitioner = await getPractitioner('Mahmoud Mostafa');
const windows = await getPractitionerDaySchedule(practitioner, '2026-11-08'); // Sunday

console.assert(windows.length > 0, 'Working windows must not be empty');
console.assert(windows[0].fromTime === '10:00', 'Window should start at 10:00');
console.assert(windows[0].toTime === '18:00', 'Window should end at 18:00');
```

---

### Scenario 3: Available Slots Generation Conforms to Window & Suppresses Breaks

```typescript
import { getAvailableSlots } from '@/modules/appointments/application/get-available-slots.action';

const result = await getAvailableSlots({
  practitionerId: 'Mahmoud Mostafa',
  date: '2026-11-08',
  durationMinutes: 30,
});

console.assert(result.isDayOff === false, 'Sunday is a working day');
console.assert(result.slots.length > 0, 'Slots must be generated');
console.assert(result.slots[0].startTime >= '10:00', 'No slot before 10:00');
console.assert(result.slots[result.slots.length - 1].endTime <= '18:00', 'No slot after 18:00');
```

---

### Scenario 4: Roster Calendar Page Renders Dynamic Timings

1. Visit `http://localhost:3001/admin/staff/roster`.
2. Select "دليل الجداول التشغيلية" (Directory mode).
3. Observe that Dr. Mahmoud Mostafa's card displays `10:00 ص - 06:00 م` (not `09:00 - 17:00`).
4. Switch to "مواعيد اليوم" (Today mode) and verify the timeline bar reflects his actual shift hours.
