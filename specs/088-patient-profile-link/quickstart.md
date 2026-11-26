# Phase 1: Quickstart & Validation Guide

**Feature**: Centralized Patient Profile Link Component  
**Branch**: `088-patient-profile-link`  
**Date**: 2026-11-22  

---

## 1. Importing and Using the Component

```tsx
import { PatientProfileLink } from '@/components/admin/PatientProfileLink';

// Simple usage:
<PatientProfileLink
  patientId={appt.patientId}
  patientName={appt.patientName}
/>

// With custom typography and external link icon:
<PatientProfileLink
  patientId={patient.name}
  patientName={patient.patient_name}
  className="font-bold text-base text-slate-900 hover:text-emerald-700"
  showIcon
/>

// With custom child elements:
<PatientProfileLink patientId={record.patientId}>
  <span className="font-extrabold">{record.patientName}</span>
  <span className="text-xs text-slate-400 font-mono">({record.patientId})</span>
</PatientProfileLink>
```

---

## 2. Automated Test Validation

Run the dedicated test suite:
```bash
pnpm test src/components/admin/__tests__/PatientProfileLink.test.tsx
```

Expected output:
- `✓ PatientProfileLink > renders anchor tag with valid href to patient profile`
- `✓ PatientProfileLink > sets target="_blank" and rel="noopener noreferrer" by default`
- `✓ PatientProfileLink > stops event propagation to prevent parent row triggers`
- `✓ PatientProfileLink > falls back to patientId when patientName is not provided`
- `✓ PatientProfileLink > renders custom children when passed`
- `✓ PatientProfileLink > renders external link icon when showIcon is true`
- `✓ PatientProfileLink > fails loud with console warning when patientId is invalid`

---

## 3. Manual Verification Checklist

1. **Appointments Directory (`/admin/appointments`)**:
   - Click a patient name in the directory table.
   - Confirm it opens `/admin/patients/[patientId]` in a **new browser tab**.
   - Confirm the directory table view in the original tab remains intact.
2. **Calendar View (`/admin/appointments`)**:
   - Click an appointment to reveal the card popover.
   - Click the patient name in the header.
   - Confirm it opens their profile in a new tab.
3. **Table Row Click Isolation (`PatientDirectoryTable.tsx`)**:
   - Click the patient name link: opens profile in new tab.
   - Click anywhere else on the row (e.g. whitespace): triggers current row navigation in same tab without conflict.
