# Research & Technical Decisions: 070-portal-booking-page

## 1. Page Shell & Layout Architecture

### Decision
Render `/book` as a first-class Server Component (`src/app/book/page.tsx`) wrapped in the canonical NutriShift Portal container structure:
```tsx
<div className="home-template gh-viewport min-h-screen flex flex-col justify-between">
  <Header user={session?.user || null} activeTab="book" />
  <main className="gh-main grow">
    <PortalBookingView defaults={defaults} sessionUser={session?.user || null} initialParams={params} />
  </main>
  <Footer onTabChange={handleTabChange} currentLang={locale} />
</div>
```

### Rationale
- **Visual & Brand Consistency**: Eliminates the "stupid orphan form" feeling by anchoring the booking journey inside the official NutriShift brand navigation, logo, clinical credentials, and footer.
- **RSC Performance**: Server Component resolves the session (`auth()`) and clinic settings (`getClinicDefaults()`) in parallel on the server with zero client waterfalls.
- **Bi-directional Navigation**: Header pills and footer links route smoothly to portal tabs (`/#tab-hub`, `/#tab-packages`, `/#tab-contact`) or admin dashboard (for staff).

### Alternatives Considered
- *Rendering as an in-page modal only*: Rejected. A direct URL (`/book`) is non-negotiable for public marketing links, WhatsApp announcements, social media bios, and physical clinic QR codes.
- *Keeping a standalone minimal header/footer*: Rejected. The user explicitly requested "a ppages in portal with portal styles", requiring the full portal identity and navigation.

---

## 2. Component Architecture & View Separation (Rule 2 & Constitution V)

### Decision
Place the full-page booking experience in `src/views/portal/PortalBookingView.tsx`, keeping `src/components/` strictly for reusable presentation widgets (such as `ReceptionSlotGrid`, `AssessmentLinkActions`, date inputs, and badges).

### Rationale
- Complies strictly with Constitution Principle V and Architectural Error Case #001 / Rule 2:
  `src/components/` is strictly for reusable UI widgets. Full-screen views and screen-level state machines belong in route folders or `src/views/`.
- De-couples the booking step state machine, validation, and session pre-fill logic from generic UI atoms.

### Alternatives Considered
- *Editing `PublicBookingWizard.tsx` directly in place inside `src/components/public/`*:
  Rejected as an architectural violation of Rule 2. `PublicBookingWizard.tsx` was acting as a monolithic full-page view inside a components directory. Refactoring into a clean view `PortalBookingView.tsx` establishes correct domain boundaries.

---

## 3. Design System & Style Tokens Alignment

### Decision
Adopt the canonical NutriShift clinical color palette and typography tokens defined in `src/app/globals.css`:
- **Canvas / Background**: `#F9F8F6` (Portal Warm Sand / Alabaster)
- **Primary Brand / Headers**: `#1C3B2B` (NutriShift Deep Clinical Forest Green)
- **Accent Gold**: `#C59B48` (NutriShift Warm Gold for badges, highlights, and borders)
- **Emerald Highlights**: `#059669` / `#10B981` (Success, available slots, confirmations)
- **Typography**: `Alexandria` for brand titles, `Cairo` for structural body copy and inputs, `Zain` for friendly captions
- **Cards & Surfaces**: Warm white `bg-white/90` with subtle border `border-[#E5E7EB]` and layered box-shadows `shadow-xs` / `shadow-md`

### Rationale
Eliminates harsh cold Tailwind `slate-50` / `slate-100` styling in favor of the warm, inviting, evidence-based nutrition clinic atmosphere present on the home page.

---

## 4. Session Awareness & Member Pre-fill

### Decision
Support dual-mode booking (Guest & Authenticated Member):
1. **Unauthenticated Visitor**: Standard 4-step wizard. Inputs empty with helpful placeholders and Egyptian phone validation.
2. **Authenticated Patient**:
   - Page recognizes `sessionUser` (name, email, phone).
   - In Step 4 (Patient Details), inputs are pre-populated.
   - Displays a verified patient badge: `تم ملء البيانات تلقائياً من حسابك المسجل`.
   - Allows switching to "الحجز لشخص آخر" (booking for a family member) with 1 click.

### Rationale
Removes unnecessary friction for existing patients, reduces typos in phone numbers, and prevents orphan patient records in ERPNext.

---

## 5. URL Query Parameter Deep-Linking

### Decision
Accept and validate incoming search parameters:
- `?doctor=[id]`: Validated against `defaults.activePractitioners`. If valid and active, pre-selects doctor.
- `?service=[id]`: Validated against active catalog items. If valid, pre-selects service.
- `?date=[YYYY-MM-DD]`: Anchored to Cairo timezone (`getClinicToday()`). If valid future date, pre-selects date.
- Auto-advance: If both `doctor` and `service` are validly pre-selected via URL, the view automatically initializes at Step 3 (Slot Picker) for rapid booking.

### Rationale
Allows receptionists, marketing campaigns, and WhatsApp bots to send targeted links (e.g. "احجز استشارتك مع د. محمود مصطفى مباشرة: /book?doctor=dr-mahmoud-mostafa").
