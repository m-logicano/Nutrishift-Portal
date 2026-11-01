# Quick Patient Create Modal Redesign Specification

## 1. Intent & Purpose
The current `QuickPatientCreateDialog` uses a multi-tabbed layout (Basic, Address, Insurance) inside an awkward `max-w-xl` container that slows down receptionist workflow and feels cluttered.
This specification details the redesign combining **Option A's modern aesthetic** with:
1. **Tabs converted into collapsible accordions** (zero tab hunting; essential fields always visible, extra details easily accessible).
2. **2-column structured grid layout** for balanced scanning and clean horizontal distribution.
3. **Large, elegant modal container** (`max-w-2xl` to `max-w-3xl`) with generous padding, soft backdrop blur, crisp typography, and refined NutriShift emerald accents.

---

## 2. Goals & Non-Goals

### Goals
- **Receptionist Efficiency**: Register 90% of walk-in patients in under 10 seconds without switching tabs or losing context.
- **Visual Elegance**: Modern medical design system with subtle borders (`border-slate-200/80`), soft emerald gradients, smooth micro-interactions, and live carrier badge feedback.
- **Accordion Structure**: Replace Radix Tabs with seamless collapsible accordions for secondary sections (Location & Contact, Insurance & Classification).
- **2-Column Layout**: Structured 2-column grid across essential and optional fields for clean vertical rhythm.
- **Backward Compatibility**: Fully preserve existing props, ERPNext sync, server actions (`createWalkInPatientAction`), and exported helper utilities (`validateEgyptianPhone`, `calculateDobFromAge`, `calculateAgeFromDob`).

### Non-Goals
- Altering the backend `createWalkInPatientAction` contract or ERPNext API schemas.
- Modifying other appointment booking steps or full patient profile pages.

---

## 3. UI/UX Architecture & Layout

### 3.1 Modal Window & Sizing
- **Width**: `max-w-2xl` (approx 680px - 720px) on desktop/tablets, responsive full-width with safe margins on mobile.
- **Backdrop**: `bg-slate-950/45 backdrop-blur-md`.
- **Surface**: `bg-white rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden`.
- **Header**:
  - Emerald icon badge (`UserPlus` in emerald-50 with emerald-100 border).
  - Title: "تسجيل مريض جديد (Quick Intake)".
  - Subtitle: "تسجيل فوري للمريض وربطه بـ ERPNext مع دعم التأمين والملف الطبي".
  - Close button with hover transition.

### 3.2 Form Layout (2-Column Grid + Accordions)

#### Section 1: Core Patient Identity (Always Expanded, Top Card)
- **Column 1**:
  - **Full Name**: Floating label, autoFocus, required asterisk, subtle emerald focus ring.
  - **Gender Selector**: Segmented pill control (`أنثى / ذكر`) with tactile active state.
- **Column 2**:
  - **Phone Number**: Egyptian phone input (`dir="ltr"`, text-right) with live carrier badge (`Vodafone`, `Orange`, `e&`, `WE`) or validation helper.
  - **Age & DOB Row**: Inline dual sync fields (Age in years automatically updates approximate DOB, and vice versa).

#### Section 2: Collapsible Accordion — Contact & Location (Default Collapsed)
- Header: Collapsible bar with icon (`MapPin`), title "العنوان والتواصل الإضافي", optional badge, and rotating chevron.
- Content (2-Column Grid):
  - **Email**: Email field with auto-generated badge/toggle.
  - **Governorate**: Clean Egyptian governorate dropdown.
  - **City / District**: Text input.
  - **Detailed Address**: Full width spanning both columns.

#### Section 3: Collapsible Accordion — Insurance & Referral (Default Collapsed)
- Header: Collapsible bar with icon (`ShieldCheck`), title "بيانات التأمين وجهة التحويل", and rotating chevron.
- Content (2-Column Grid):
  - **Insurance Company**: Text input with datalist/suggestions.
  - **Policy / Card ID**: Mono input for policy/card numbers.
  - **Insurance Code & Class**: Sub-grid for group code and class/plan.
  - **Expiry Date & Referral**: Expiry date picker + referral source dropdown.

### 3.3 Modal Footer Actions
- Status Indicator: Live validation indicator ("البيانات الأساسية جاهزة للتسجيل" with checkmark).
- Buttons:
  - Cancel button (`variant="outline"`, rounded-xl).
  - Submit button: Primary emerald (`bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-xs`), showing loading spinner when `isPending`.

---

## 4. Technical Implementation & State Management
- **File**: [`src/components/admin/QuickPatientCreateDialog.tsx`](file:///c:/wamp64/www/Nutrishift-Portal/src/components/admin/QuickPatientCreateDialog.tsx)
- **Dependencies**: Lucide icons (`UserPlus`, `X`, `Loader2`, `User`, `MapPin`, `ShieldCheck`, `CheckCircle2`, `AlertCircle`, `Phone`, `Building`, `ChevronDown`), Radix Dialog primitives, Tailwind CSS.
- **Exported Functions**: Keep `validateEgyptianPhone`, `calculateDobFromAge`, `calculateAgeFromDob`.
