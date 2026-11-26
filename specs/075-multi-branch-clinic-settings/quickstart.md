# Quickstart Validation Guide: Multi-Branch Clinic Settings

**Feature Identifier**: `075-multi-branch-clinic-settings`  
**Target View**: `/admin/settings/general` and `/admin/settings/branches`  
**Date**: 2026-11-15  

---

## 1. Prerequisites
- Dev server running: `pnpm dev`
- Logged in as administrator (`role: 'admin'`)
- Redis service active on localhost:6379

---

## 2. Test Scenario 1: Verify Separation of Organization Identity
1. Navigate to `/admin/settings/general`.
2. Observe the view header: **الملف التعريفي والمنشأة** (Organization Profile & HQ Identity).
3. Verify the form fields:
   - Official Arabic Name (`nameAr`), English Name (`nameEn`), Legal Name (`legalName`).
   - Tax ID (`taxId`), Commercial Register (`commercialRegister`).
   - Unified hotline phone, WhatsApp, and support email.
4. Verify that branch-specific operating hours and the single-branch input are no longer in this form.
5. Edit a legal field (e.g., set Commercial Register to `123456`) and click Save.
6. Verify success alert: `تم حفظ وتحديث بيانات وهوية المنشأة بنجاح!`.

---

## 3. Test Scenario 2: Create and Manage Multiple Physical Branches
1. Navigate to the new sub-route: `/admin/settings/branches` (accessible via the sub-nav tabs under "إعدادات المنشأة والتشغيل").
2. Observe the **فروع ومقرات العيادة** (Clinic Branches & Facilities) directory.
3. Verify that the primary branch (`المقر الرئيسي - المعادي`) is displayed with a `الفرع الرئيسي` badge.
4. Click **إضافة فرع جديد** (Add New Branch):
   - Name (Ar): `فرع المهندسين التخصصي`
   - Name (En): `Mohandessin Branch`
   - Code: `MHD`
   - Address: `شارع جامعة الدول العربية، المهندسين`
   - Operating Hours: `10:00` to `22:00`
   - Add Room: `عيادة كشف 1`, Type: `استشارة وتغذية`
5. Click **حفظ بيانات الفرع**.
6. Verify the new branch appears in the branches grid with its address, hours, and room badge.

---

## 4. Test Scenario 3: Global Branch Switcher Verification
1. Look at the top bar in the admin shell header ([`AdminTopBarStartPills`](file:///c:/wamp64/www/Nutrishift-Portal/src/components/admin/AdminTopBarContextPills.tsx)).
2. Click the branch badge pill (`الفرع: [اسم الفرع]`).
3. An interactive dropdown menu opens, displaying:
   - `عيادات نوتري شيفت - المقر الرئيسي (المعادي)`
   - `فرع المهندسين التخصصي`
4. Click `فرع المهندسين التخصصي`.
5. The badge updates to: `الفرع: فرع المهندسين التخصصي`.
6. Navigate to `/admin/clinic-care/sessions`:
   - Verify sessions and rooms automatically filter to the Mohandessin branch.
