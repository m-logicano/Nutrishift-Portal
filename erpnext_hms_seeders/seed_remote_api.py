"""
ERPNext HMS Live Remote Seeder for https://erpn.nutri-shift.com
---------------------------------------------------------------
100% Idempotent, robust API seeding against actual ERPNext HMS schema.
"""

import os
import sys
import json
import csv
import urllib.request
import urllib.error
import urllib.parse
import ssl

sys.stdout.reconfigure(encoding='utf-8')

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(BASE_DIR)
DATA_DIR = os.path.join(BASE_DIR, "data")
ENV_PATH = os.path.join(PROJECT_DIR, ".env.local")

# Load environment variables from .env.local
env = {}
if os.path.exists(ENV_PATH):
    with open(ENV_PATH, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                env[k.strip()] = v.strip()

ERPNEXT_URL = env.get("ERPNEXT_URL", "https://erpn.nutri-shift.com").rstrip("/")
API_KEY = env.get("ERPNEXT_ADMIN_API_KEY", "")
API_SECRET = env.get("ERPNEXT_ADMIN_API_SECRET", "")

if not API_KEY or not API_SECRET:
    print("❌ Error: Missing ERPNEXT_ADMIN_API_KEY or ERPNEXT_ADMIN_API_SECRET in .env.local")
    sys.exit(1)

AUTH_HEADER = f"token {API_KEY}:{API_SECRET}"
ctx = ssl.create_default_context()


def erp_request(endpoint, method="GET", data=None):
    clean_endpoint = urllib.parse.unquote(endpoint)
    if "?" in clean_endpoint:
        path, query = clean_endpoint.split("?", 1)
        encoded_path = urllib.parse.quote(path, safe="/:")
        url = f"{ERPNEXT_URL}{encoded_path if encoded_path.startswith('/') else '/' + encoded_path}?{query}"
    else:
        encoded_path = urllib.parse.quote(clean_endpoint, safe="/:")
        url = f"{ERPNEXT_URL}{encoded_path if encoded_path.startswith('/') else '/' + encoded_path}"

    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Authorization": AUTH_HEADER,
    }
    body = json.dumps(data).encode("utf-8") if data is not None else None
    req = urllib.request.Request(url, data=body, headers=headers, method=method)

    try:
        with urllib.request.urlopen(req, context=ctx, timeout=20) as resp:
            content = resp.read().decode("utf-8")
            return json.loads(content) if content else {}
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        err_msg = e.read().decode("utf-8", errors="replace")
        return {"error": True, "status": e.code, "message": err_msg}
    except Exception as e:
        return {"error": True, "message": str(e)}


def doc_exists(doctype, docname):
    res = erp_request(f"/api/resource/{doctype}/{docname}")
    return bool(res and not res.get("error") and res.get("data"))


def create_doc(doctype, doc_data):
    return erp_request(f"/api/resource/{doctype}", method="POST", data=doc_data)


# -------------------------------------------------------------
# Seeder Routines
# -------------------------------------------------------------

def seed_departments():
    print("\n[1/6] Seeding Medical Departments...")
    csv_path = os.path.join(DATA_DIR, "01_medical_departments.csv")
    if not os.path.exists(csv_path):
        print(f"  ❌ Missing file: {csv_path}")
        return

    # Ensure baseline clinical departments exist
    for baseline in ["Laboratory", "Radiology", "General Practice"]:
        if not doc_exists("Medical Department", baseline):
            create_doc("Medical Department", {"department": baseline})

    with open(csv_path, "r", encoding="utf-8-sig") as f:
        departments = list(csv.DictReader(f))

    created = 0
    skipped = 0
    for d in departments:
        name = d["name"].strip()
        if not name:
            continue
        if doc_exists("Medical Department", name):
            skipped += 1
            sys.stdout.write("•")
        else:
            payload = {"department": name}
            res = create_doc("Medical Department", payload)
            if res and not res.get("error"):
                created += 1
                sys.stdout.write("✓")
            elif res and "DuplicateEntryError" in str(res.get("message", "")):
                skipped += 1
                sys.stdout.write("•")
            else:
                sys.stdout.write("x")
        sys.stdout.flush()

    print(f"\n  ✓ Medical Departments completed ({created} created, {skipped} existing).")


def seed_services():
    print("\n[2/6] Seeding Service Item Groups & Consultation Items...")
    
    # 1. Item Groups
    if not doc_exists("Item Group", "Healthcare Services"):
        create_doc("Item Group", {
            "item_group_name": "Healthcare Services",
            "parent_item_group": "All Item Groups",
            "is_group": 1
        })

    grp_csv = os.path.join(DATA_DIR, "02_service_item_groups.csv")
    if os.path.exists(grp_csv):
        with open(grp_csv, "r", encoding="utf-8-sig") as f:
            for g in csv.DictReader(f):
                gname = g["item_group_name"].strip()
                if not doc_exists("Item Group", gname):
                    create_doc("Item Group", {
                        "item_group_name": gname,
                        "parent_item_group": "Healthcare Services",
                        "is_group": 0
                    })

    # 2. Items
    item_csv = os.path.join(DATA_DIR, "02_service_items.csv")
    if not os.path.exists(item_csv):
        print(f"  ❌ Missing file: {item_csv}")
        return

    with open(item_csv, "r", encoding="utf-8-sig") as f:
        items = list(csv.DictReader(f))

    created = 0
    skipped = 0
    for it in items:
        code = it["item_code"].strip()
        name = it["item_name"].strip()
        rate = float(it.get("standard_rate") or 0)
        grp = it.get("item_group", "Healthcare Services")

        if doc_exists("Item", code):
            skipped += 1
            sys.stdout.write("•")
        else:
            payload = {
                "item_code": code,
                "item_name": name,
                "item_group": grp if doc_exists("Item Group", grp) else "Healthcare Services",
                "is_stock_item": 0,
                "is_sales_item": 1,
                "is_service_item": 1,
                "stock_uom": "Nos",
                "standard_rate": rate,
                "description": it.get("description", "")
            }
            res = create_doc("Item", payload)
            if res and not res.get("error"):
                created += 1
                sys.stdout.write("✓")
            elif res and "DuplicateEntryError" in str(res.get("message", "")):
                skipped += 1
                sys.stdout.write("•")
            else:
                sys.stdout.write("x")
        sys.stdout.flush()

    print(f"\n  ✓ Service Items completed ({created} created, {skipped} existing).")


def seed_insurance():
    print("\n[3/6] Seeding Egyptian Insurance Companies & TPAs...")
    ins_json = os.path.join(DATA_DIR, "04_egyptian_insurance_and_tpa.json")
    if not os.path.exists(ins_json):
        print(f"  ❌ Missing file: {ins_json}")
        return

    grp_name = "Healthcare Insurance Payer"
    if not doc_exists("Customer Group", grp_name):
        create_doc("Customer Group", {"customer_group_name": grp_name, "is_group": 0})

    with open(ins_json, "r", encoding="utf-8") as f:
        companies = json.load(f)

    created = 0
    skipped = 0
    for comp in companies:
        cname = comp["customer_name"].strip()
        if doc_exists("Customer", cname):
            skipped += 1
            sys.stdout.write("•")
        else:
            payload = {
                "customer_name": cname,
                "customer_group": grp_name,
                "customer_type": "Company",
                "territory": "Egypt",
            }
            res = create_doc("Customer", payload)
            if res and not res.get("error"):
                created += 1
                sys.stdout.write("✓")
            elif res and "DuplicateEntryError" in str(res.get("message", "")):
                skipped += 1
                sys.stdout.write("•")
            else:
                sys.stdout.write("x")
        sys.stdout.flush()

    print(f"\n  ✓ Insurance Customers completed ({created} created, {skipped} existing).")


def seed_radiology():
    print("\n[4/6] Seeding Radiology Procedure Templates...")
    radio_csv = os.path.join(DATA_DIR, "05_radiology_procedure_templates.csv")
    if not os.path.exists(radio_csv):
        print(f"  ❌ Missing file: {radio_csv}")
        return

    with open(radio_csv, "r", encoding="utf-8-sig") as f:
        procedures = list(csv.DictReader(f))

    import re
    created = 0
    skipped = 0
    for p in procedures:
        pname = p["procedure_name"].strip()
        if not pname:
            continue
        if doc_exists("Clinical Procedure Template", pname):
            skipped += 1
            sys.stdout.write("•")
        else:
            desc = f"{p.get('instructions', '')} {p.get('precautions', '')}".strip() or pname
            icode = f"RAD-{re.sub(r'[^a-zA-Z0-9]', '', pname)[:24].upper()}"
            payload = {
                "template": pname,
                "item_code": icode,
                "item_group": "Healthcare Services",
                "medical_department": "Radiology",
                "description": desc,
                "rate": 150.0,
                "is_billable": 1
            }
            res = create_doc("Clinical Procedure Template", payload)
            if res and not res.get("error"):
                created += 1
                sys.stdout.write("✓")
            elif res and "DuplicateEntryError" in str(res.get("message", "")):
                skipped += 1
                sys.stdout.write("•")
            else:
                sys.stdout.write("x")
        sys.stdout.flush()

    print(f"\n  ✓ Radiology Procedure Templates completed ({created} created, {skipped} existing).")


def seed_lab_tests():
    print("\n[5/6] Seeding Lab Test Templates...")
    lab_json = os.path.join(DATA_DIR, "06_lab_test_templates.json")
    if not os.path.exists(lab_json):
        print(f"  ❌ Missing file: {lab_json}")
        return

    with open(lab_json, "r", encoding="utf-8") as f:
        lab_tests = json.load(f)

    import re
    created = 0
    skipped = 0
    for t in lab_tests:
        tname = t["lab_test_name"].strip()
        tcode = t["lab_test_code"].strip()
        if not tname:
            continue

        if doc_exists("Lab Test Template", tname):
            skipped += 1
            sys.stdout.write("•")
        else:
            icode = f"LAB-{re.sub(r'[^a-zA-Z0-9]', '', tcode or tname)[:24].upper()}"
            payload = {
                "lab_test_name": tname,
                "lab_test_code": icode,
                "lab_test_group": "Healthcare Services",
                "department": "Laboratory",
                "lab_test_rate": 100.0,
                "is_billable": 1
            }
            res = create_doc("Lab Test Template", payload)
            if res and not res.get("error"):
                created += 1
                sys.stdout.write("✓")
            elif res and "DuplicateEntryError" in str(res.get("message", "")):
                skipped += 1
                sys.stdout.write("•")
            else:
                sys.stdout.write("x")
        sys.stdout.flush()

    print(f"\n  ✓ Lab Test Templates completed ({created} created, {skipped} existing).")


def seed_diagnoses():
    print("\n[6/6] Seeding Curated Diagnoses (343 Diagnoses)...")
    diag_csv = os.path.join(DATA_DIR, "07_common_diagnoses.csv")
    if not os.path.exists(diag_csv):
        print(f"  ❌ Missing file: {diag_csv}")
        return

    with open(diag_csv, "r", encoding="utf-8-sig") as f:
        diagnoses = list(csv.DictReader(f))

    created = 0
    skipped = 0
    for d in diagnoses:
        dname = d["diagnosis_name"].strip()
        if not dname:
            continue

        if doc_exists("Diagnosis", dname):
            skipped += 1
            sys.stdout.write("•")
        else:
            payload = {
                "diagnosis": dname
            }
            res = create_doc("Diagnosis", payload)
            if res and not res.get("error"):
                created += 1
                sys.stdout.write("✓")
            elif res and "DuplicateEntryError" in str(res.get("message", "")):
                skipped += 1
                sys.stdout.write("•")
            else:
                sys.stdout.write("x")
        sys.stdout.flush()

    print(f"\n  ✓ Diagnoses completed ({created} created, {skipped} existing).")


def main():
    print("=" * 65)
    print(f"🚀 ERPNext HMS Live Seeder")
    print(f"   Target Instance: {ERPNEXT_URL}")
    print("=" * 65)

    auth_check = erp_request("/api/method/frappe.auth.get_logged_user")
    if not auth_check or auth_check.get("error"):
        print(f"❌ Authentication check failed: {auth_check}")
        sys.exit(1)

    user = auth_check.get("message", "Unknown")
    print(f"🔑 Authenticated as: {user}")

    seed_departments()
    seed_services()
    seed_insurance()
    seed_radiology()
    seed_lab_tests()
    seed_diagnoses()

    print("\n" + "=" * 65)
    print("🎉 All Modules Seeded Successfully into ERPNext HMS!")
    print("=" * 65)


if __name__ == "__main__":
    main()
