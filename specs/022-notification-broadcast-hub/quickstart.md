# Quickstart Validation: In-App Notification Broadcasting & Navigation Hub

**Feature**: `022-notification-broadcast-hub`  
**Date**: 2026-11-05  

---

## Scenario 1: Verify Dual Sidebar Navigation Categories

1. Open the clinic console at `http://localhost:3000/admin/dashboard`.
2. Observe the sidebar on desktop (and toggle mobile drawer on viewport < 1024px).
3. **Expected Results**:
   - Primary category **مركز الاتصالات** displays 4 sub-items:
     - المحادثات المباشرة (`/admin/communications/chat`)
     - الحملات والرسائل الجماعية (`/admin/communications/campaigns`)
     - سجل الرسائل والتسليم (`/admin/communications/logs`)
     - بوابات ومزودي الخدمة (`/admin/communications/providers`)
   - Primary category **مركز الإشعارات** displays 4 sub-items:
     - صندوق الإشعارات والوارد (`/admin/notifications`)
     - استوديو إرسال الإشعارات (`/admin/notifications/broadcast`)
     - سجل الإشعارات المرسلة (`/admin/notifications/sent`)
     - التفضيلات وإعدادات القنوات (`/admin/notifications/preferences`)

---

## Scenario 2: Broadcast In-App Notification to Cohort

1. Navigate to `/admin/notifications/broadcast`.
2. Select audience criteria:
   - Audience: "مشتركو الباقات النشطة (Active Subscribers)"
   - Category: "إكلينيكي (Clinical)"
   - Priority: "عاجل (Urgent)"
3. Observe the dynamic audience preview widget:
   - Counter updates to show matching patient count (e.g., 42 recipients).
4. Enter notification content:
   - Title: "تحديث جدول الفحوصات الدورية"
   - Body: "يرجى العلم بأنه تم تحديث مواعيد سحب العينات الأسبوعية في العيادة."
   - Action URL: `/diet-plan`
5. Click **"إرسال الإشعار الآن"**.
6. **Expected Results**:
   - Success toast appears with confirmation badge.
   - Redirects to `/admin/notifications/sent` showing new broadcast row with 42 recipients and 0% read rate.

---

## Scenario 3: Real-Time SSE Reception & Drawer Deep Link

1. Open a second browser session logged in as one of the target patients.
2. Note the notification bell in the portal top bar.
3. **Expected Results**:
   - The unread badge immediately increments by 1 without page refresh.
   - Opening the sliding drawer displays the "تحديث جدول الفحوصات الدورية" item with an "عاجل" badge.
   - Clicking the notification navigates to `/diet-plan` and marks the notification as read.
   - Refreshing `/admin/notifications/sent` in the admin console shows read rate updated (e.g., 1 / 42 = 2.4%).
