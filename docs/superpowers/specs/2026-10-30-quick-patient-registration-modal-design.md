# Design Document: Enterprise Multi-Tab Quick Patient Registration Modal

**Date**: 2026-10-30  
**Status**: Pending User Approval  
**Topic**: High-efficiency multi-tab quick patient registration modal for Nutrishift Portal appointment desk and reception, inspired by `mdiprove-local`.

---

## 1. Intent & Context

The current walk-in patient registration dialog in [`QuickPatientCreateDialog.tsx`](file:///c:/wamp64/www/Nutrishift-Portal/src/components/admin/QuickPatientCreateDialog.tsx) on `/admin/appointments` is inadequate for clinic workflows:
1. **UX / Visual Defects**:
   - Default browser validation triggers ugly, unstyled English tooltips (*"Please fill out this field"*) overlapping Arabic labels in RTL.
   - Cramped single-box layout with plain unstyled inputs.
   - Gender defaults to a clumsy `<select>` with "غير محدد" (Other).
   - Missing essential clinical demographic fields: no Age, no Date of Birth (DOB), no location, and no insurance coverage info.
2. **Backend Defect Discovered**:
   - In [`syncMemberWithERPNext`](file:///c:/wamp64/www/Nutrishift-Portal/src/lib/erpnext/services.ts#L604), the patient's `sex` is hardcoded as `'Other'`, and `dob` is never forwarded to ERPNext. The server action [`createWalkInPatientAction`](file:///c:/wamp64/www/Nutrishift-Portal/src/actions/admin.ts#L105) discards the selected gender.

We are replacing this dialog with an enterprise-grade multi-tab modal that draws on the field structure and bidirectional calculation patterns from `mdiprove-local` (`quick-create-modal.blade.php` and `quick-fields.blade.php`), tailored for Nutrishift Portal's Next.js + Tailwind + Radix UI + ERPNext architecture.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Multi-Tab Architecture with `@radix-ui/react-tabs`**:
  - **Tab 1: Basic & Identity (البيانات الأساسية)**: Full name (auto-trimmed), Egyptian Mobile/WhatsApp (with carrier recognition and digit sanitizer), Age <-> Date of Birth bidirectional calculation, and Male/Female interactive pill toggle.
  - **Tab 2: Contact & Location (الاتصال والموقع)**: Email (with auto-generated clean fallback for walk-ins without email), Governorate/City selector, and street address.
  - **Tab 3: Clinical & Insurance (التأمين والتصنيف)**: Insurance Company name/provider, Insurance Card/Member ID (`pt_insurance_num`), Insurance Code (`pt_insurance_code`), Plan/Tier (`insurance_plan`), Expiry Date (`exp_date`), Employer/Job Company (`job_company`), and Referral Source. *(Note: Blood Group removed as per user instruction)*.
- **Quick-Submit Workflow**:
  - Receptionists can click **"تسجيل المريض"** immediately once Tab 1 (Essential) is valid, enabling 5-second walk-in intake.
  - If additional tabs are filled, that data is included in the registration payload.
- **Flawless RTL & Validation**:
  - `noValidate` on `<form>` to suppress browser tooltips.
  - Inline Arabic micro-copy validation for mobile numbers (e.g. 010, 011, 012, 015) and required fields.
- **Backend ERPNext Sync Fix**:
  - Update [`syncMemberWithERPNext`](file:///c:/wamp64/www/Nutrishift-Portal/src/lib/erpnext/services.ts) and [`createWalkInPatientAction`](file:///c:/wamp64/www/Nutrishift-Portal/src/actions/admin.ts) to accept and persist `sex`, `dob`, and insurance fields into ERPNext.

### Non-Goals
- Modifying the appointment booking slots engine or practitioner schedules.
- Full insurance claims submission (this modal captures policy details for reception & billing reference).

### Anti-Goals
- Forcing receptionists to fill out all 3 tabs during a crowded clinic rush (Tab 1 must remain sufficient for quick creation).
- English browser alert tooltips on an Arabic RTL interface.

---

## 3. Approaches Considered

### Approach 1: Radix Multi-Tab Modal with Quick-Submit (Chosen)
- **Architecture**:
  - Centered dialog with 3 clean tabs (`@radix-ui/react-tabs`).
  - Active visual tab indicators with status badges.
  - Global action bar at the footer: "تسجيل المريض" is active as soon as mandatory Tab 1 fields are filled.
- **Trade-offs**: Fast, flexible, preserves quick-intake speed while enabling rich clinical & insurance records.

### Approach 2: Sequential Step Wizard (1 → 2 → 3)
- **Architecture**: A multi-step stepper requiring next/back buttons.
- **Trade-offs**: Too rigid for walk-in receptionists who need to register someone in under 10 seconds.

---

## 4. UI/UX Specification

### Header & Shell
- Clean backdrop blur with modern rounded border.
- Header badge: UserPlus icon with emerald accent, title "تسجيل مريض جديد", and subtitle "إدخال سريع لبيانات المريض وربطه بـ ERPNext".
- Tab Navigation Bar:
  - Tab 1: **البيانات الأساسية** (Icon: User, Required badge)
  - Tab 2: **العنوان والتواصل** (Icon: MapPin)
  - Tab 3: **التأمين والتصنيف** (Icon: ShieldCheck / FileText)

### Tab 1: Identity & Primary Info
- **الاسم الكامل**: Text input with real-time trim and preview.
- **رقم الهاتف / واتساب**: Phone input with Egyptian prefix support (`010...`, `011...`, `012...`, `015...`), real-time length checker (11 digits), and checkmark indicator.
- **Dual Age & Birth Date**:
  - `العمر (بالسنوات)`: Number input. When changed, sets `تاريخ الميلاد` year to `currentYear - age`.
  - `تاريخ الميلاد`: Date picker. When changed, calculates exact age in years.
- **الجنس (Gender)**:
  - Pill toggle buttons: **أنثى (Female)** [Pre-selected default, matching Nutrishift's primary clinic demographic] with female icon, and **ذكر (Male)** with male icon. Clear active visual highlights. Fallback "غير محدد" available if needed.

### Tab 2: Contact & Location
- **البريد الإلكتروني**: Email input with placeholder `patient@example.com` and an option checkbox "إنشاء بريد تلقائي من رقم الهاتف" (Auto-generated portal email).
- **المحافظة / المدينة**: Dropdown of major Egyptian governorates (القاهرة، الجيزة، الإسكندرية، الدقهلية، الشرقية، القليوبية، البحيرة، الغربية، المنوفية، أسيوط، سوهاج، قنا، أسوان، البحر الأحمر، etc.).
- **العنوان بالتفصيل**: Text input for street/district.

### Tab 3: Insurance & Classification
- **بيانات التأمين الطبي (Insurance Details)**:
  - `شركة التأمين (Insurance Company)`: e.g., أكسـا (AXA), بوبا (Bupa), ميتلايف (MetLife), نقابة الأطباء, نقابة المهندسين, الرعاية الصحية, مصر للتأمين, etc.
  - `رقم الكارنيه / البوليصة (Policy No / Member ID)`: Input string.
  - `كود التأمين (Insurance Code)`: Optional code.
  - `خطة / فئة التأمين (Insurance Plan / Tier)`: e.g., فئة A, فئة B, Gold, Silver.
  - `تاريخ انتهاء البطاقة (Expiry Date)`: Date picker.
  - `جهة العمل / الشركة (Job / Employer)`: Optional text input.
- **طريقة المعرفة / التصنيف (Referral Source)**:
  - Dropdown: فيسبوك / انستجرام، ترشيح طبيب، مريض سابق، موقع العيادة، زيارة مباشرة.

---

## 5. Technical Implementation Details

### Client Component: `src/components/admin/QuickPatientCreateDialog.tsx`
- Replace single-form markup with Radix Tabs (`Tabs.Root`, `Tabs.List`, `Tabs.Trigger`, `Tabs.Content`).
- State management for all 3 tabs with bidirectional sync for `age` and `dob`.
- `noValidate` on the `<form>` to suppress browser default popups.
- Custom inline error alerts in Arabic for invalid phone format or missing name.

### Server Action: `src/actions/admin.ts`
- Enhance `createWalkInPatientAction` input schema:
  ```ts
  export interface CreateWalkInPatientInput {
    patientName: string;
    phone: string;
    email?: string;
    sex?: 'Male' | 'Female' | 'Other';
    dob?: string;
    age?: number;
    governorate?: string;
    city?: string;
    address?: string;
    // Insurance Details
    insuranceCompany?: string;
    insurancePolicyNo?: string;
    insuranceCode?: string;
    insurancePlan?: string;
    insuranceExpiry?: string;
    jobCompany?: string;
    referralSource?: string;
  }
  ```

### ERPNext Services: `src/lib/erpnext/services.ts` & `src/lib/erpnext/types.ts`
- Update `PatientDocSchema` in `types.ts` to include optional fields: `dob`, `sex`, `blood_group`, `country`, `custom_insurance_company`, `custom_insurance_policy_no`, `custom_insurance_plan`, `custom_insurance_expiry`, `custom_referral_source`.
- Update `syncMemberWithERPNext`:
  - Pass the actual `sex` value from input instead of `'Other'`.
  - Pass `dob` if present.
  - Set custom insurance fields if present on the Patient doc.

---

## 6. Verification & Test Plan

1. **Validation & Visual Test**:
   - Open `/admin/appointments` and click "+ تسجيل مريض جديد".
   - Confirm tabs render smoothly in RTL with proper typography.
   - Verify typing in `Age` updates `DOB` year, and picking `DOB` updates `Age`.
   - Verify submitting empty phone shows Arabic inline alert without English browser tooltips.
2. **Quick Submission Test**:
   - Fill only Tab 1 (Name, Phone, Gender, Age) and click "تسجيل المريض".
   - Confirm patient is created immediately and auto-selected in `PatientSearchCombobox`.
3. **Comprehensive Data Submission Test**:
   - Fill Tab 1, Tab 2 (Address/Email), and Tab 3 (Insurance Company, Policy No, Expiry).
   - Submit and verify all fields are persisted in ERPNext.
