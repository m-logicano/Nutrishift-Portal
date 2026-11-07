# Feature Specification: Public Booking Share Link & Card for Reception Desk

**Feature Branch**: `033-public-booking-share-card`  
**Created**: 2026-11-06  
**Status**: Ready for Planning  
**Input**: "ad btn uib add this link to admin as note if uwanrt to swent to customer s to boo"

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - One-Click Link Copy with Clear Guidance for Staff (Priority: P1)

As a receptionist or clinic administrator on the Appointments Desk (`/admin/appointments`), I need a dedicated button and card that displays the self-service booking link with clear instructions, so that I can copy the public booking link in one click and send it to customers asking to book their appointments online.

**Why this priority**:
This delivers the core MVP requested by the user: staff can instantly copy the booking link with an informative note explaining its purpose, eliminating the need to type or remember the public booking route.

**Independent Test**:
Can be fully tested by navigating to `/admin/appointments`, clicking the "Copy Link" button in the share card, and confirming that the URL is written to the clipboard with visual feedback (`Copied ✓` / `تم النسخ`).

**Acceptance Scenarios**:
1. **Given** staff is viewing the Appointments Desk, **When** they inspect the header area, **Then** they see the Public Booking card with an explanatory note informing them this link is for patients to self-book online.
2. **Given** the share card is visible, **When** staff clicks "Copy Link", **Then** the absolute URL (or `/book`) is copied to the clipboard and the button changes to a confirmed state (`تم النسخ ✓` / `Copied ✓`) for 2 seconds.

---

### User Story 2 - Instant WhatsApp Sharing for Direct Patient Dispatch (Priority: P2)

As a receptionist receiving a WhatsApp inquiry or phone inquiry, I need a direct "Share via WhatsApp" button so that I can open WhatsApp Web or the WhatsApp app with a friendly, pre-filled invitation message and the booking URL already populated.

**Why this priority**:
WhatsApp is the primary patient communication channel in Egypt and the region. Having a pre-filled invitation link drastically reduces friction for receptionists communicating with prospective or existing patients.

**Independent Test**:
Clicking "Share via WhatsApp" opens `https://wa.me/?text=...` with the preformatted bilingual message including the `/book` link.

**Acceptance Scenarios**:
1. **Given** staff wants to send the booking link via WhatsApp, **When** they click "Share via WhatsApp", **Then** a new window opens to `wa.me` with an encoded message template inviting the customer to book online.

---

### User Story 3 - Visual Preview & Responsive Collapsible Layout (Priority: P3)

As a receptionist working on different screen sizes (mobile, tablet, desktop), I want the share widget to be sleek, non-intrusive, and allow opening a preview of the public booking page in a new tab without interrupting my current queue or desk workflow.

**Why this priority**:
Prevents cluttering the reception dashboard on smaller screens while giving staff confidence in what the patient sees by providing a preview link.

**Acceptance Scenarios**:
1. **Given** the share card is rendered, **When** the screen is narrow (mobile/tablet), **Then** the layout gracefully stacks buttons and keeps all controls touch-friendly.
2. **Given** staff clicks "Open Preview", **Then** `/book` opens in a new secure tab (`rel="noopener noreferrer"`).

---

## Technical Constraints & Constitution Principles

1. **Principle II (No Hardcoded Values)**: All strings (titles, instructions, button labels, WhatsApp message templates) must reside in `src/copy/appointments.ts`. All URLs/paths must reside in `src/config/appointments.ts`.
2. **Principle V & VIII (SOLID & Component Placement)**: The card must be an isolated, single-responsibility component (`src/components/admin/PublicBookingShareCard.tsx`) imported into `AppointmentsDeskManager.tsx`.
3. **Accessibility**: All buttons must include accessible labels (`aria-label`) and keyboard focus rings.
4. **Localization**: Dynamic RTL/LTR support based on active locale (`ar` or `en`).
