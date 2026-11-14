# Quickstart Validation Guide: Digital vs. Offline Financial Decoupling

**Feature**: `039-digital-offline-financial-decoupling`  
**Prerequisites**: Running Next.js server, Redis connection, ERPNext v15 reachable.  

---

## Scenario 1: Validate Stripe Digital Subscription Invoicing

### Objective:
Verify that completing an online Stripe subscription payment creates an official submitted `Sales Invoice` in ERPNext linked to `1250 - Stripe Clearing Account - NS` under cost center `Global Digital Platform - NS`.

### Steps:
1. Trigger mock Stripe webhook payload for `checkout.session.completed` with `plan_tier: 'vip'` and `currency: 'usd'`.
2. Observe HTTP 200 response from `/api/webhooks/payments`.
3. Query ERPNext:
   ```bash
   GET /api/resource/Sales Invoice?filters=[["cost_center","=","Global Digital Platform - NS"]]
   ```
4. Verify invoice details:
   - `items[0].income_account` == `'4170 - Digital SaaS Subscription Revenue - NS'`
   - `items[0].cost_center` == `'Global Digital Platform - NS'`
   - `status` == `'Paid'`
5. Query linked `Payment Entry`:
   - `paid_to` == `'1250 - Stripe Clearing Account - NS'`
   - `references[0].reference_name` == `Sales Invoice name`

---

## Scenario 2: Validate In-Clinic Consultation Revenue Routing

### Objective:
Verify that an in-clinic patient appointment with item `كشف استشاري` routes to `4115 - In-Clinic Consultation Fees - NS` under cost center `Physical Clinic Operations - NS` and clears with `1110 - Cash - NS` when paid cash.

### Steps:
1. Book an appointment or collect payment via `/admin/financial`.
2. Inspect the generated `Sales Invoice`:
   - `items[0].income_account` == `'4115 - In-Clinic Consultation Fees - NS'`
   - `items[0].cost_center` == `'Physical Clinic Operations - NS'`
3. Inspect the linked `Payment Entry`:
   - `paid_to` == `'1110 - Cash - NS'`

---

## Scenario 3: Validate Standalone Digital Product Sale

### Objective:
Verify that purchasing an interactive digital product guide creates an invoice under `4180 - Digital Products & Educational Guides - NS` with `update_stock = 0`.

### Steps:
1. Trigger Stripe checkout for a digital product (e.g. `DIG-METABOLIC-RESET`).
2. Verify in ERPNext:
   - `income_account` == `'4180 - Digital Products & Educational Guides - NS'`
   - `update_stock` == `0`
   - Patient library unlocks access immediately.
