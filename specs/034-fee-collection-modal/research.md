# Research & Technical Decisions: 034 - Reception Fee Collection Modal Redesign

## 1. Technical Context & Scope

- **Primary Target**: In-place fee collection modal triggered by "تحصيل الرسوم الآن" in `AppointmentsDirectory.tsx`.
- **Primary Files**:
  - `src/components/admin/FinancialPaymentControl.tsx`
  - `src/components/admin/AppointmentsDirectory.tsx`
  - `src/copy/appointments.ts`
- **Related Consumers**:
  - `src/components/admin/QuickBookingForm.tsx` (uses `FinancialPaymentControl` in `mode="creation"`).
  - Must ensure 100% backward-compatibility for creation mode props and behavior.

---

## 2. Key Architectural Decisions

### Decision 1: Dedicated Modal Container & Structure
- **Problem**: Previously, `AppointmentsDirectory.tsx` provided a generic dialog wrapper with `p-4`, while `FinancialPaymentControl` provided an inner card with `p-4`, creating redundant borders, wasted screen real estate, and awkward scrolling on smaller screens.
- **Decision**: 
  - Standardize `Dialog.Content` in `AppointmentsDirectory.tsx` as a clean, spacious dialog shell (`max-w-xl`, `p-0`, `overflow-hidden`, `rounded-3xl`, `shadow-2xl`).
  - In `FinancialPaymentControl` when in `collection` mode, structure into three distinct zones:
    1. **Fixed Header**: Patient summary (name, ID, current status badge) and close button (`X`).
    2. **Scrollable Body**: 3-tier financial ledger, tactile payment method grid, rapid preset chips, stepper input, and reference field.
    3. **Action Footer**: Elevated bottom bar with dismiss and high-contrast submit button.
- **Alternatives Considered**: Keeping inner and outer nested cards. Rejected because it causes visual clutter, inconsistent padding, and poor mobile rendering.

### Decision 2: 3-Tier Historical Ledger Breakdown
- **Problem**: Receptionists couldn't easily tell how much was already paid in past installments versus what remains due right now.
- **Decision**: Calculate and present three distinct ledger statistics:
  1. **إجمالي تكلفة الخدمة**: Gross minus discount (`netAmount`).
  2. **المسدد مسبقاً**: `initialSnapshot?.paidAmount || 0`.
  3. **المتبقي المطلوب**: `Math.max(0, netAmount - alreadyPaid)`.
  The collection input auto-initializes to this remaining balance.
- **Rationale**: Prevents accidental overcharging or undercharging by desk staff.

### Decision 3: Rapid Preset Chips Instead of HTML Select Dropdown
- **Problem**: The existing HTML `<select>` dropdown was cramped beside the stepper, required two taps/clicks on mobile, and obscured choices.
- **Decision**: Replace the `<select>` with a segmented row of quick-tap chips:
  - `كامل المتبقي`
  - `50%`
  - `25%`
  - `مخصص`
- **Rationale**: 95% of clinic collection actions are for 100% or 50% deposit. One-tap chips accelerate reception desk throughput.

### Decision 4: Contextual Reference Input Placeholders
- **Problem**: The reference input showed a static placeholder regardless of payment method.
- **Decision**: Dynamically provide intuitive hints:
  - **InstaPay**: "رقم العملية أو كود تحويل إنستاباي (مثال: IP-12345)"
  - **Card / POS**: "رقم تفويض الماكينة أو رقم الإيصال"
  - **Vodafone Cash**: "رقم محفظة التحويل أو كود الرسالة"
  - **Bank Transfer**: "رقم الحوالة البنكية أو اسم البنك"
  - **Cash / Others**: "رقم الإيصال الدفتري أو ملاحظة اختيارية"
- **Rationale**: Enforces accurate accounting trail without friction.

---

## 3. Constitution & Quality Principles Verification

- **Fail Loud**: Errors from `collectAppointmentPaymentAction` are rendered via explicit alert banner with red warning icon.
- **No Hardcoded Values**: All copy strings are sourced from `APPOINTMENTS_COPY` or configuration constants.
- **Strict Typing**: Full adherence to `AppointmentFinancialSnapshot`, `FinancialPaymentStatus`, and `PaymentMode` types.
