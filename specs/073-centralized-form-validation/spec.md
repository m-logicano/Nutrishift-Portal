# Feature Specification: 073-centralized-form-validation

**Feature Branch**: `073-centralized-form-validation`  
**Created**: 2026-11-15  
**Status**: In Planning  
**Input**: User request: "IN : http://localhost:3001/book [ { origin: string, code: invalid_format, format: regex, pattern: /^(\\+?20|0)?1[0125][0-9]{8}$/, path: [ phone ], message: رقم الهاتف المحمول المصري غير صحيح } ] WHY ISNT THERE centralized form vlaidation inseatd of showign this nastty msg ? isnt there apckaged that already jhandle this insread of reppeaitng ocde ?"

---

## 1. Executive Summary & Problem Statement

When users enter an invalid mobile number on `http://localhost:3001/book` (such as a 10-digit number with an invalid prefix like `013...` or a non-mobile number), the UI currently dumps an ugly, raw unparsed JSON string directly onto the screen:
```json
[ { "origin": "string", "code": "invalid_format", "format": "regex", "pattern": "/^(\\+?20|0)?1[0125][0-9]{8}$/", "path": [ "phone" ], "message": "رقم الهاتف المحمول المصري غير صحيح" } ]
```

This occurs due to two architectural anti-patterns violating `.agents/rules/code-patterns.md`:
1. **Ad-hoc Duplicate Client Validation**: `PortalBookingView.tsx` bypassed the canonical `PublicBookingInputSchema` in favor of disconnected `useState` and naive imperative checks (`cleanPhone.length < 10`), allowing numbers that fail Egyptian mobile carrier rules to submit.
2. **Raw `error.message` Leakage at Server Boundary**: In `src/actions/public-booking.ts`, the server action called `PublicBookingInputSchema.parse()` inside a generic `catch (error)`. In Zod, calling `error.message` on a `ZodError` stringifies the entire internal JSON issues array, returning that raw dump to the client without extracting localized user messages.

This feature implements **Centralized Form Validation** across the booking workflow and server action boundary by:
1. Enforcing the project-standard form architecture (`react-hook-form` + `@hookform/resolvers/zod` + canonical Zod schema) in `PortalBookingView.tsx`.
2. Providing immediate inline field-level validation feedback (e.g. under the phone field: *"رقم الهاتف المحمول المصري غير صحيح"*).
3. Implementing a centralized, reusable server-side Zod error formatter (`formatZodError` / `safeActionParse`) to guarantee no raw JSON errors ever leak from any server action to the client.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 - Instant Field-Level Validation on Booking Form (Priority: P1)
A prospective patient or member on `http://localhost:3001/book` fills out their contact details in Step 4. If they type an invalid Egyptian mobile number (e.g., `01312345678` or letters), the form immediately warns them under the specific input field with an Arabic error message before submission is ever attempted.

**Why this priority**: Eliminates frustration and confusion, guarantees fast client-side feedback, and aligns with standard UX practices.

**Independent Test**:
On `http://localhost:3001/book`, proceed to Step 4, enter `01312345678` in the phone field, and verify that the red error message *"رقم الهاتف المحمول المصري غير صحيح"* appears directly under the input, disabling or blocking invalid submission.

**Acceptance Scenarios**:
1. **Given** a user on Step 4 of `/book`, **When** they enter a phone number not matching Egyptian mobile prefixes (`010`, `011`, `012`, `015`), **Then** the field displays an inline validation error and prevents server action execution.
2. **Given** a user enters a name shorter than 2 characters, **When** they blur or submit, **Then** an inline error *"الاسم يجب أن يحتوي على حرفين على الأقل"* appears under the name field.
3. **Given** a valid Egyptian mobile number (e.g. `01012345678` or `+201123456789`), **When** entered, **Then** the field error clears immediately and the submit button is enabled.

---

### User Story 2 - Sanitized, Human-Readable Server Validation Errors (Priority: P1)
In the event that an invalid payload reaches the server action (e.g., direct API invocation, altered client state, or edge-case bypass), the server action parses the input with a centralized validation utility. Instead of returning raw JSON array strings (`[ { "origin": ... } ]`), the server action returns a clean, localized string or field-specific error map.

**Why this priority**: Defense in depth. Even if client-side validation is bypassed, the user or operator is never exposed to unformatted debug JSON.

**Independent Test**:
Call `publicBookAppointmentAction` with `{ phone: '01312345678' }` in a test. Verify that `res.success` is `false` and `res.error` is `"رقم الهاتف المحمول المصري غير صحيح"`, with zero JSON syntax (`[`, `{`, `"path"`).

**Acceptance Scenarios**:
1. **Given** invalid input submitted to `publicBookAppointmentAction`, **When** schema validation fails, **Then** `res.error` contains the human-readable Arabic message from the schema's issue list.
2. **Given** any unexpected Zod schema validation failure, **When** formatted, **Then** the output is normalized into a user-friendly string without leaking internal regex patterns, codes, or stack traces.

---

### User Story 3 - Elimination of Redundant Form State Code (Priority: P2)
Developers maintain form state on `/book` through a single centralized hook (`useForm` with `zodResolver`) rather than maintaining 6 separate `useState` variables and manual string length validators.

**Why this priority**: Prevents code drift between frontend rules and backend schemas, adhering to DRY (Don't Repeat Yourself) and SOLID principles.

**Acceptance Scenarios**:
1. The form in `PortalBookingView.tsx` derives all validation rules directly from `PublicBookingInputSchema`.
2. Changing a validation rule in `PublicBookingInputSchema` immediately updates both frontend feedback and backend enforcement with zero duplicate edits.

---

## 3. Success Criteria

1. **Zero Raw JSON Leaks**: No raw Zod JSON strings (containing `"origin"`, `"code"`, `"pattern"`, or `"path"`) are ever rendered on `/book` or returned in server action error responses.
2. **100% Single Source of Truth**: All booking form validations (name, phone, email, sex, date, slot) are driven by the canonical `PublicBookingInputSchema`.
3. **Automated Verification**: Vitest unit and integration tests verify both client schema validation and server action error sanitization with 100% pass rate.
