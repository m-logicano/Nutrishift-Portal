# ERPNext Customizations Documentation: `002-financial-tab`
**Updated**: 2026-11-01  
**Status**: Applied & Synchronized Live via `scripts/erpnext-finance/04-create-appointment-custom-fields.js --execute`

## Doctype: `Patient Appointment`

The following fields are configured and active in ERPNext production (`https://erpn.nutri-shift.com`):

| Field Name | Label | Type | Options / Configuration | Description | Status |
|---|---|---|---|---|---|
| `custom_fee_gross` | Gross Fee | Currency | Default: 0 | Base consultation/service fee before discounts | ✅ Verified Active |
| `custom_discount_type` | Discount Type | Select | `none\npercent\nfixed` | Type of discount configured | ✅ Created Live |
| `custom_discount_value` | Discount Value | Float | Default: 0 | Entered discount rate (% or fixed amount) | ✅ Created Live |
| `custom_discount_amount` | Discount Amount | Currency | Default: 0 | Calculated discount in EGP | ✅ Verified Active |
| `custom_net_amount` | Net Amount Due | Currency | Default: 0 | `custom_fee_gross - custom_discount_amount` | ✅ Verified Active |
| `custom_payment_status` | Payment Status | Select | `Paid\nPartially Paid\nUnpaid\nInsurance\nFree\nRefunded` | Visual status flag of appointment fee | ✅ Updated with Refunded |
| `custom_payment_mode` | Payment Mode | Select | `Cash\nCredit Card\nVodafone Cash\nInstaPay\nBank Transfer\nInsurance` | Standardized payment methods | ✅ Synchronized |
| `billing_item` | Billing Item | Link | Options: `Item` | Standard healthcare service item | ✅ Native Field |
| `paid_amount` | Paid Amount | Currency | Default: 0 | Standard healthcare amount paid so far | ✅ Native Field |
| `ref_sales_invoice` | Linked Sales Invoice | Link | Options: `Sales Invoice` | Reference to ERPNext Sales Invoice | ✅ Verified Active |

---

## Doctype: `Sales Invoice` & `Payment Entry`
Standard ERPNext v15 doctypes used directly:
- `Sales Invoice`: Line items route automatically to dedicated income accounts via `resolveIncomeAccount()`:
  - In-Clinic Consultations: `4115 - In-Clinic Consultation Fees - NS`
  - Revisits / Follow-ups: `4125 - Patient Revisit & Follow-up Fees - NS`
  - InBody & Labs: `4130 - InBody Body Composition Analysis Fees - NS`
  - Nutrition Packages: `4140 - Clinical Nutrition Package Subscriptions - NS`
- `Payment Entry`: `payment_type = "Receive"`, linked to `party_type = "Customer"`, references `Sales Invoice`, `docstatus = 1` (submitted).
  - Operating bank: `1210 - Banque Misr Operating Account - NS`
  - POS clearing: `1220 - POS Card Clearing Account - NS`
  - InstaPay clearing: `1230 - InstaPay Clearing Account - NS`
  - Vodafone Cash wallet: `1240 - Vodafone Cash Smart Wallet - NS`
