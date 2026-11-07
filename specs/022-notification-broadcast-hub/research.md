# Research: In-App Notification Broadcasting Studio & Navigation Hub

**Feature**: `022-notification-broadcast-hub`  
**Date**: 2026-11-05  
**Status**: Completed  

---

## Decision 1: Cohort Filtering & Characteristic Segmentation Architecture

### Question
How should the system resolve and filter patient cohorts based on clinical and demographic characteristics without degrading portal performance or causing ERPNext API timeouts?

### Evaluated Alternatives
1. **Ad-hoc ERPNext REST Fetch per Recipient**: Querying patient records individually during broadcast.
   - *Drawback*: $O(N)$ HTTP calls to ERPNext; unacceptable latency and rate-limit violations for cohorts > 20 patients.
2. **Local MariaDB Read-Replica / Cached Directory**: Synchronizing all ERPNext patients into a local MariaDB table.
   - *Drawback*: Adds cache invalidation complexity and violates single-source-of-truth guidelines for medical records.
3. **Parameterized Batch Filter via Patient Directory Service (Selected)**:
   - Leverage `listPatients` in `src/modules/admin/patient-directory.ts` with server-side query filters (`status`, `custom_subscription_tier`, `sex`, `blood_group`, practitioner ID).
   - Add a lightweight `countMatchingRecipientsAction` that retrieves matching patient IDs and total count without fetching full patient documents.

### Decision
Implement `CohortFilterService` exposing:
- `estimateAudience(criteria: CohortFilterCriteria): Promise<{ count: number; sample: RecipientPreview[] }>`
- `resolveRecipientUserIds(criteria: CohortFilterCriteria): Promise<string[]>`
Criteria supports:
- `audienceType`: `'all_patients' | 'active_subscribers' | 'free_tier' | 'staff' | 'custom_selection'`
- `subscriptionTier`: `'free' | 'paid' | 'vip'`
- `practitionerId`: string (assigned doctor)
- `gender`: `'Male' | 'Female'`
- `specificPatientIds`: string[]

---

## Decision 2: Broadcast Ledger & Delivery Aggregation

### Question
How do we track sent in-app broadcasts and calculate real-time read rates without running full table scans on `in_app_notifications`?

### Decision
Introduce a parent `notification_broadcasts` database record:
- Fields: `id`, `tenant_id`, `sender_user_id`, `title`, `message`, `category`, `priority`, `action_url`, `criteria_json`, `total_recipients`, `created_at`.
- Add an indexed nullable column `broadcast_id VARCHAR(36)` to `in_app_notifications`.
- Read telemetry query:
  ```sql
  SELECT 
    b.*,
    COUNT(n.id) AS total_sent,
    SUM(CASE WHEN n.read_at IS NOT NULL THEN 1 ELSE 0 END) AS read_count
  FROM notification_broadcasts b
  LEFT JOIN in_app_notifications n ON n.broadcast_id = b.id
  WHERE b.tenant_id = ?
  GROUP BY b.id
  ORDER BY b.created_at DESC;
  ```
This delivers instantaneous read rate analytics ($O(1)$ indexed aggregate) with zero table lock contention.

---

## Decision 3: Real-Time SSE Fan-Out for Multi-User Broadcasts

### Question
When a broadcast targets 500 patients, how should the real-time event be published so that it does not block the Next.js Server Action response?

### Decision
1. **Batch MariaDB Insert**: Execute multi-row SQL insert in chunks of 250 rows within a database transaction.
2. **Asynchronous Redis Pub/Sub Push**:
   - `InAppFeedService.broadcastNotification()` fires the database write first.
   - Dispatches SSE events via `notificationSseBroker` asynchronously in the background (`void broker.publishToMany(userIds, payload)`).
   - Active browser sessions receive instant notification bell count updates (< 300ms) without delaying the HTTP response to the admin.

---

## Decision 4: Sidebar Navigation Organization & Visual Grouping

### Question
How to organize the sidebar to accommodate both Communication and Notification Centers while maintaining executive cleanliness and usability?

### Decision
Add two distinct primary groups to `AdminSidebar.tsx` and `MobileNavDrawer.tsx`:
1. **`communications-hub` (مركز الاتصالات)**:
   - Icon: `MessagesSquare` (blue/indigo accent)
   - Route: `/admin/communications`
   - Sub-items:
     - المحادثات المباشرة (`/admin/communications/chat`)
     - الحملات والرسائل الجماعية (`/admin/communications/campaigns`)
     - سجل الرسائل والتسليم (`/admin/communications/logs`)
     - بوابات ومزودي الخدمة (`/admin/communications/providers`)
2. **`notifications-hub` (مركز الإشعارات)**:
   - Icon: `BellRing` (amber/orange accent)
   - Route: `/admin/notifications`
   - Sub-items:
     - صندوق الإشعارات والوارد (`/admin/notifications`)
     - استوديو إرسال الإشعارات (`/admin/notifications/broadcast`)
     - سجل الإشعارات المرسلة (`/admin/notifications/sent`)
     - التفضيلات وإعدادات القنوات (`/admin/notifications/preferences`)

Both groups follow the established accordion pattern with active route highlighting and collapsible sub-items.
