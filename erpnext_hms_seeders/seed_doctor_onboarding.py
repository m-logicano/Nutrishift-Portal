"""
ERPNext HMS Doctor & Clinic Onboarding Seeder CLI
--------------------------------------------------
Automates the full onboarding cycle for Dr. Nada Ahmed and future practitioners:
- Healthcare Service Unit (Clinic Consultation Room)
- Doctor User (Physician role) & Healthcare Practitioner profile
- Practitioner Schedule & Time Slots (Sat-Thu 10:00-18:00, 30 min duration)
- Consultation Pricing (op_consulting_charge & new_visit item mapping)
- Fresh Operational Sample Patient (Mariam Hassan) ready for booking tests
- Portal Registry Synchronization (nutrishift_clinic_defaults preselection preset)

Zero external dependencies: uses Python standard library only (urllib, json, argparse, ssl).
100% Idempotent: checks if records exist before creating to prevent duplicate entries.
"""

import os
import sys
import json
import argparse
import re
import urllib.request
import urllib.error
import urllib.parse
import ssl

sys.stdout.reconfigure(encoding='utf-8')

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(BASE_DIR)
DATA_DIR = os.path.join(BASE_DIR, "data")
DEFAULT_TEMPLATE_PATH = os.path.join(DATA_DIR, "doctor_onboarding_template.json")
ENV_PATH = os.path.join(PROJECT_DIR, ".env.local")


class ERPClient:
    def __init__(self, env_path=ENV_PATH):
        self.env = {}
        if os.path.exists(env_path):
            with open(env_path, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if line and not line.startswith("#") and "=" in line:
                        k, v = line.split("=", 1)
                        self.env[k.strip()] = v.strip()

        self.base_url = self.env.get("ERPNEXT_URL", "https://erpn.nutri-shift.com").rstrip("/")
        self.api_key = self.env.get("ERPNEXT_ADMIN_API_KEY", "")
        self.api_secret = self.env.get("ERPNEXT_ADMIN_API_SECRET", "")
        self.ctx = ssl.create_default_context()
        self.auth_header = f"token {self.api_key}:{self.api_secret}" if self.api_key and self.api_secret else ""

    def is_configured(self):
        return bool(self.api_key and self.api_secret)

    def request(self, endpoint, method="GET", data=None):
        parts = urllib.parse.urlsplit(endpoint)
        unquoted_path = urllib.parse.unquote(parts.path)
        encoded_path = urllib.parse.quote(unquoted_path, safe="/:")

        if parts.query:
            unquoted_query = urllib.parse.unquote(parts.query)
            encoded_query = urllib.parse.quote(unquoted_query, safe="=&:,+[]\"'/{}-").replace(" ", "%20")
            url = f"{self.base_url}{encoded_path if encoded_path.startswith('/') else '/' + encoded_path}?{encoded_query}"
        else:
            url = f"{self.base_url}{encoded_path if encoded_path.startswith('/') else '/' + encoded_path}"

        headers = {
            "Content-Type": "application/json",
            "Accept": "application/json"
        }
        if self.auth_header:
            headers["Authorization"] = self.auth_header

        body = json.dumps(data).encode("utf-8") if data else None
        req = urllib.request.Request(url, data=body, headers=headers, method=method)

        try:
            with urllib.request.urlopen(req, context=self.ctx, timeout=15) as r:
                return json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            err_body = e.read().decode("utf-8")
            return {"error": True, "status": e.code, "message": err_body}
        except Exception as e:
            return {"error": True, "status": 500, "message": str(e)}

    def doc_exists(self, doctype, name_or_filters):
        encoded_doctype = urllib.parse.quote(doctype, safe="")
        if isinstance(name_or_filters, str):
            encoded_name = urllib.parse.quote(name_or_filters, safe="")
            res = self.request(f"/api/resource/{encoded_doctype}/{encoded_name}")
            return not (res.get("error") or not res.get("data"))
        elif isinstance(name_or_filters, dict):
            filters = json.dumps([[k, "=", v] for k, v in name_or_filters.items()])
            res = self.request(f"/api/resource/{encoded_doctype}?filters={urllib.parse.quote(filters)}&limit=1")
            data = res.get("data", [])
            return len(data) > 0
        return False

    def create_doc(self, doctype, data):
        return self.request(f"/api/resource/{doctype}", method="POST", data=data)

    def update_doc(self, doctype, name, data):
        return self.request(f"/api/resource/{doctype}/{name}", method="PUT", data=data)


def build_service_unit_payload(config):
    return {
        "healthcare_service_unit_name": config.get("name", "Clinic Room 1 - Clinical Nutrition"),
        "service_unit_type": config.get("service_unit_type", "Consulting Room"),
        "company": config.get("company", "Nutrishift"),
        "is_group": 0
    }


def ensure_service_unit(client, config, dry_run=False):
    unit_name = config.get("name", "Clinic Room 1 - Clinical Nutrition")
    company = config.get("company", "Nutrishift")

    if dry_run:
        print(f"  [DRY RUN] Would verify/create Healthcare Service Unit: '{unit_name}' ({company})")
        return unit_name

    # Check if exists by name or healthcare_service_unit_name
    res = client.request('/api/resource/Healthcare%20Service%20Unit?fields=["name","healthcare_service_unit_name","company"]&limit_page_length=100')
    existing = [u for u in res.get("data", []) if u.get("healthcare_service_unit_name") == unit_name and u.get("company") == company]
    if existing:
        real_name = existing[0]["name"]
        print(f"  ℹ Healthcare Service Unit '{real_name}' already exists.")
        return real_name

    # Check available Service Unit Types or create fallback
    unit_type = config.get("service_unit_type", "Consulting Room")
    if not client.doc_exists("Healthcare Service Unit Type", unit_type):
        client.create_doc("Healthcare Service Unit Type", {"service_unit_type": unit_type, "allow_appointments": 1})
        print(f"  ✓ Created Healthcare Service Unit Type '{unit_type}'")

    payload = build_service_unit_payload(config)
    create_res = client.create_doc("Healthcare Service Unit", payload)
    if create_res.get("error"):
        # Check if error is duplicate
        print(f"  ⚠️ Notice creating Healthcare Service Unit: {create_res.get('message')}")
        # Re-fetch real name
        res = client.request('/api/resource/Healthcare%20Service%20Unit?fields=["name","healthcare_service_unit_name","company"]&limit_page_length=100')
        existing = [u for u in res.get("data", []) if u.get("healthcare_service_unit_name") == unit_name]
        return existing[0]["name"] if existing else unit_name
    
    real_name = create_res.get("data", {}).get("name", unit_name)
    print(f"  ✓ Created Healthcare Service Unit: '{real_name}'")
    return real_name


def build_doctor_user_payload(config):
    return {
        "email": config.get("email", "dr.nada.ahmed@nutri-shift.com"),
        "first_name": config.get("first_name", "Nada"),
        "last_name": config.get("last_name", "Ahmed"),
        "new_password": config.get("password", "Doctor@123456"),
        "send_welcome_email": 0,
        "roles": [{"role": "Physician"}]
    }


def build_practitioner_payload(config, user_id=None):
    charge_item = config.get("charge_item", "new_visit")
    fee = float(config.get("fee", 500))
    return {
        "first_name": config.get("first_name", "Nada"),
        "last_name": config.get("last_name", "Ahmed"),
        "practitioner_name": config.get("name", "Dr. Nada Ahmed"),
        "department": config.get("department", "Clinical Nutrition"),
        "mobile_phone": config.get("mobile", "+201000000001"),
        "designation": config.get("designation", "Clinical Nutritionist & Dietitian"),
        "status": "Active",
        "op_consulting_charge": fee,
        "op_consulting_charge_item": charge_item,
        "user_id": user_id or config.get("email")
    }


def ensure_doctor(client, config, dry_run=False):
    email = config.get("email", "dr.nada.ahmed@nutri-shift.com")
    doctor_name = config.get("name", "Dr. Nada Ahmed")
    department = config.get("department", "Clinical Nutrition")

    if dry_run:
        print(f"  [DRY RUN] Would verify/create Doctor User: '{email}' with role 'Physician'")
        print(f"  [DRY RUN] Would verify/create Healthcare Practitioner: '{doctor_name}' ({department})")
        return {"practitioner_id": doctor_name, "user_id": email}

    # 1. Ensure User exists
    user_exists = client.doc_exists("User", email)
    if not user_exists:
        u_payload = build_doctor_user_payload(config)
        u_res = client.create_doc("User", u_payload)
        if u_res.get("error"):
            print(f"  ⚠️ Notice creating Doctor User: {u_res.get('message')}")
        else:
            print(f"  ✓ Created Doctor User '{email}' (role: Physician)")
    else:
        print(f"  ℹ Doctor User '{email}' already exists.")

    # 2. Ensure Department exists
    if not client.doc_exists("Medical Department", department):
        client.create_doc("Medical Department", {"department": department})
        print(f"  ✓ Created Medical Department '{department}'")

    # 2.5 Ensure Designation exists
    designation = config.get("designation", "Clinical Nutritionist & Dietitian")
    if designation and not client.doc_exists("Designation", designation):
        d_res = client.create_doc("Designation", {"designation_name": designation})
        if not d_res.get("error"):
            print(f"  ✓ Created Designation '{designation}'")

    # 2.6 Preflight check for consultation charge Item
    charge_item = config.get("charge_item", "new_visit")
    if charge_item and not client.doc_exists("Item", charge_item):
        print(f"  ⚠️ Warning: Item '{charge_item}' does not exist in ERPNext. Doctor op_consulting_charge_item might fail link validation if items are enforced.")

    # 3. Ensure Healthcare Practitioner exists
    p_exists = False
    p_res = client.request(f"/api/resource/Healthcare Practitioner?filters=[[\"user_id\",\"=\",\"{email}\"]]&limit=1")
    existing_practitioners = p_res.get("data", [])
    practitioner_id = None

    if existing_practitioners:
        p_exists = True
        practitioner_id = existing_practitioners[0]["name"]
        print(f"  ℹ Healthcare Practitioner '{practitioner_id}' already exists for user '{email}'.")
    else:
        # Check by name
        res_by_name = client.request(f"/api/resource/Healthcare Practitioner?filters=[[\"practitioner_name\",\"=\",\"{urllib.parse.quote(doctor_name)}\"]]&limit=1")
        existing_by_name = res_by_name.get("data", [])
        if existing_by_name:
            p_exists = True
            practitioner_id = existing_by_name[0]["name"]
            print(f"  ℹ Healthcare Practitioner '{practitioner_id}' already exists with name '{doctor_name}'.")

    if not p_exists:
        p_payload = build_practitioner_payload(config, user_id=email)
        create_res = client.create_doc("Healthcare Practitioner", p_payload)
        if create_res.get("error"):
            print(f"  ❌ Error creating Healthcare Practitioner: {create_res.get('message')}")
            practitioner_id = doctor_name
        else:
            practitioner_id = create_res.get("data", {}).get("name", doctor_name)
            print(f"  ✓ Created Healthcare Practitioner '{practitioner_id}' ({doctor_name})")

    return {"practitioner_id": practitioner_id, "user_id": email}


def build_schedule_payload(config, service_unit_id=None):
    schedule_name = config.get("schedule_name", "Dr. Nada Ahmed - Clinical Nutrition Schedule")
    slot_duration = int(config.get("slot_duration", 30))
    from_time = config.get("from_time", "10:00:00")
    to_time = config.get("to_time", "18:00:00")
    days = config.get("days", ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"])
    max_appointments = int(config.get("maximum_appointments", 0))

    time_slots = []
    for d in days:
        time_slots.append({
            "day": d,
            "from_time": from_time,
            "to_time": to_time,
            "duration": slot_duration,
            "maximum_appointments": max_appointments
        })

    return {
        "schedule_name": schedule_name,
        "time_slots": time_slots
    }


def ensure_schedule(client, practitioner_id, service_unit_id, config, dry_run=False):
    schedule_name = config.get("schedule_name", "Dr. Nada Ahmed - Clinical Nutrition Schedule")

    if dry_run:
        print(f"  [DRY RUN] Would verify/create Practitioner Schedule: '{schedule_name}' (30m slots, Sat-Thu)")
        print(f"  [DRY RUN] Would link schedule to Healthcare Practitioner: '{practitioner_id}'")
        return schedule_name

    # Check if schedule exists
    payload = build_schedule_payload(config, service_unit_id)
    if client.doc_exists("Practitioner Schedule", schedule_name):
        print(f"  ℹ Practitioner Schedule '{schedule_name}' already exists.")
        # Ensure time_slots are populated
        sched_res = client.request(f"/api/resource/Practitioner Schedule/{urllib.parse.quote(schedule_name)}")
        sched_data = sched_res.get("data", {})
        existing_slots = sched_data.get("time_slots", [])
        if not existing_slots or len(existing_slots) == 0:
            up_res = client.update_doc("Practitioner Schedule", urllib.parse.quote(schedule_name), {"time_slots": payload["time_slots"]})
            if up_res.get("error"):
                print(f"  ⚠️ Notice updating Practitioner Schedule time slots: {up_res.get('message')}")
            else:
                print(f"  ✓ Updated time slots for '{schedule_name}' ({len(payload['time_slots'])} slots)")
        else:
            print(f"  ℹ Practitioner Schedule '{schedule_name}' already has {len(existing_slots)} time slots configured.")
    else:
        res = client.create_doc("Practitioner Schedule", payload)
        if res.get("error"):
            print(f"  ⚠️ Notice creating Practitioner Schedule: {res.get('message')}")
        else:
            print(f"  ✓ Created Practitioner Schedule: '{schedule_name}'")

    # Link schedule into Healthcare Practitioner practitioner_schedules child table if not linked
    prac_res = client.request(f"/api/resource/Healthcare%20Practitioner/{urllib.parse.quote(practitioner_id)}")
    prac_doc = prac_res.get("data", {})
    existing_schedules = [s.get("schedule") for s in prac_doc.get("practitioner_schedules", [])]

    if schedule_name not in existing_schedules:
        new_row = {"schedule": schedule_name}
        if service_unit_id:
            new_row["service_unit"] = service_unit_id
        updated_schedules = prac_doc.get("practitioner_schedules", []) + [new_row]
        update_res = client.update_doc("Healthcare Practitioner", urllib.parse.quote(practitioner_id), {
            "practitioner_schedules": updated_schedules
        })
        if update_res.get("error"):
            print(f"  ⚠️ Notice linking schedule to practitioner: {update_res.get('message')}")
        else:
            print(f"  ✓ Linked schedule '{schedule_name}' and room '{service_unit_id}' to practitioner '{practitioner_id}'")
    else:
        print(f"  ℹ Schedule '{schedule_name}' already linked to practitioner '{practitioner_id}'.")

    return schedule_name


def build_customer_payload(config):
    return {
        "customer_name": config.get("name", "Mariam Hassan"),
        "customer_type": "Individual",
        "customer_group": config.get("customer_group", "Commercial"),
        "territory": config.get("territory", "All Territories"),
        "email_id": config.get("email", "mariam.hassan.test@nutri-shift.com"),
        "mobile_no": config.get("mobile", "+201099887766")
    }


def build_patient_payload(config, customer_id=None, practitioner_id=None):
    payload = {
        "first_name": config.get("first_name", config.get("name", "Mariam Hassan")),
        "patient_name": config.get("name", "Mariam Hassan"),
        "sex": config.get("sex", "Female"),
        "dob": config.get("dob", "1998-05-14"),
        "mobile": config.get("mobile", "+201099887766"),
        "email": config.get("email", "mariam.hassan.test@nutri-shift.com"),
        "status": "Active",
        "invite_user": 0
    }
    if customer_id:
        payload["customer"] = customer_id
    if practitioner_id:
        payload["primary_healthcare_practitioner"] = practitioner_id
    return payload


def ensure_sample_patient(client, practitioner_id, config, dry_run=False):
    patient_name = config.get("name", "Mariam Hassan")
    email = config.get("email", "mariam.hassan.test@nutri-shift.com")
    mobile = config.get("mobile", "+201099887766")

    if dry_run:
        print(f"  [DRY RUN] Would verify/create Customer & Patient: '{patient_name}' ({email})")
        print(f"  [DRY RUN] Would link primary practitioner to '{practitioner_id}'")
        return {"patient_id": patient_name, "customer_id": patient_name}

    # 1. Resolve or create Customer
    customer_id = None
    cust_res = client.request(f"/api/resource/Customer?filters=[[\"email_id\",\"=\",\"{email}\"]]&limit=1")
    existing_custs = cust_res.get("data", [])

    if existing_custs:
        customer_id = existing_custs[0]["name"]
        print(f"  ℹ Customer '{customer_id}' already exists.")
    else:
        cust_payload = build_customer_payload(config)
        create_cust = client.create_doc("Customer", cust_payload)
        if create_cust.get("error"):
            print(f"  ⚠️ Notice creating Customer: {create_cust.get('message')}")
            customer_id = patient_name
        else:
            customer_id = create_cust.get("data", {}).get("name", patient_name)
            print(f"  ✓ Created Customer '{customer_id}' ({patient_name})")

    # 2. Resolve or create Patient
    pat_res = client.request('/api/resource/Patient?fields=["name","email","customer","patient_name"]&limit_page_length=100')
    existing_pats = [p for p in pat_res.get("data", []) if p.get("email") == email or p.get("customer") == customer_id or p.get("patient_name") == patient_name]
    patient_id = None

    if existing_pats:
        patient_id = existing_pats[0]["name"]
        print(f"  ℹ Patient '{patient_id}' already exists.")
    else:
        pat_payload = build_patient_payload(config, customer_id, practitioner_id)
        create_pat = client.create_doc("Patient", pat_payload)
        if create_pat.get("error"):
            print(f"  ⚠️ Notice creating Patient: {create_pat.get('message')}")
            patient_id = patient_name
        else:
            patient_id = create_pat.get("data", {}).get("name", patient_name)
            print(f"  ✓ Created Patient '{patient_id}' ({patient_name}, primary doc: {practitioner_id})")

    return {"patient_id": patient_id, "customer_id": customer_id}


def merge_portal_defaults(raw_content, new_practitioner):
    defaults = {}
    if isinstance(raw_content, str) and raw_content.strip():
        try:
            defaults = json.loads(raw_content)
        except Exception:
            defaults = {}
    elif isinstance(raw_content, dict):
        defaults = dict(raw_content)

    active_list = defaults.get("activePractitioners", [])
    target_id = new_practitioner.get("id", "dr-nada-ahmed")

    # Filter out if already in list to avoid duplicates
    filtered = [p for p in active_list if p.get("id") != target_id]
    
    # Prepend new practitioner so it becomes the default preselection
    updated_practitioners = [new_practitioner] + filtered
    defaults["activePractitioners"] = updated_practitioners

    return defaults


def sync_portal_defaults(client, practitioner_id, preset_config, dry_run=False):
    note_title = "nutrishift_clinic_defaults"
    preset = {
        "id": preset_config.get("id", "dr-nada-ahmed"),
        "name": preset_config.get("name", "د. ندى أحمد"),
        "specialty": preset_config.get("specialty", "أخصائي التغذية العلاجية والسمنة"),
        "active": True
    }

    if dry_run:
        print(f"  [DRY RUN] Would update ERPNext Note '{note_title}' with practitioner preset:")
        print(f"            {json.dumps(preset, ensure_ascii=False)}")
        return preset

    # 1. Fetch existing note
    notes_res = client.request(f"/api/resource/Note?filters=[[\"title\",\"=\",\"{note_title}\"]]&fields=[\"name\",\"title\",\"content\"]")
    notes = notes_res.get("data", [])

    if notes and notes[0].get("name"):
        note_doc = notes[0]
        note_name = note_doc["name"]
        content = note_doc.get("content", "") or ""
        updated_defaults = merge_portal_defaults(content, preset)
        serialized = json.dumps(updated_defaults, ensure_ascii=False, indent=2)

        update_res = client.update_doc("Note", urllib.parse.quote(note_name), {"content": serialized})
        if update_res.get("error"):
            print(f"  ⚠️ Warning updating Note '{note_title}': {update_res.get('message')}")
        else:
            print(f"  ✓ Updated Note '{note_title}' with Dr. Nada Ahmed as preselected practitioner.")
    else:
        # Create new Note
        initial_defaults = merge_portal_defaults("{}", preset)
        serialized = json.dumps(initial_defaults, ensure_ascii=False, indent=2)
        create_res = client.create_doc("Note", {
            "title": note_title,
            "content": serialized,
            "public": 0
        })
        if create_res.get("error"):
            print(f"  ⚠️ Warning creating Note '{note_title}': {create_res.get('message')}")
        else:
            print(f"  ✓ Created Note '{note_title}' with Dr. Nada Ahmed as preselected practitioner.")

    return preset


def parse_args(args_list=None):
    parser = argparse.ArgumentParser(description="ERPNext Doctor & Clinic Onboarding Seeder")
    parser.add_argument("--config", help="Path to JSON configuration template", default=DEFAULT_TEMPLATE_PATH)
    parser.add_argument("--name", help="Doctor Full Name (e.g. 'Dr. Nada Ahmed')")
    parser.add_argument("--first-name", help="Doctor First Name (e.g. 'Nada')")
    parser.add_argument("--last-name", help="Doctor Last Name (e.g. 'Ahmed')")
    parser.add_argument("--dept", help="Medical Department (e.g. 'Clinical Nutrition')")
    parser.add_argument("--email", help="Doctor User Email")
    parser.add_argument("--mobile", help="Doctor Mobile Phone")
    parser.add_argument("--fee", type=float, help="Consultation Fee (EGP)")
    parser.add_argument("--followup-fee", type=float, help="Follow-up Consultation Fee (EGP)")
    parser.add_argument("--duration", type=int, help="Appointment Slot Duration in Minutes (default: 30)")
    parser.add_argument("--dry-run", action="store_true", help="Simulate execution without modifying ERPNext")

    if args_list is not None:
        return parser.parse_args(args_list)
    return parser.parse_args()


def resolve_config(args):
    config = {}
    config_path = args.config if args.config else DEFAULT_TEMPLATE_PATH
    if not os.path.exists(config_path):
        print(f"❌ Error: Configuration file not found at '{config_path}'", file=sys.stderr)
        sys.exit(1)

    with open(config_path, "r", encoding="utf-8") as f:
        config = json.load(f)

    # Apply CLI argument overrides
    if args.name:
        config.setdefault("doctor", {})["name"] = args.name
        slug_id = re.sub(r'[^a-z0-9]+', '-', args.name.lower()).strip('-')
        config.setdefault("portal_preset", {})["id"] = slug_id
        config.setdefault("portal_preset", {})["name"] = args.name
    if args.first_name:
        config.setdefault("doctor", {})["first_name"] = args.first_name
    if args.last_name:
        config.setdefault("doctor", {})["last_name"] = args.last_name
    if args.dept:
        config.setdefault("doctor", {})["department"] = args.dept
    if args.email:
        config.setdefault("doctor", {})["email"] = args.email
    if args.mobile:
        config.setdefault("doctor", {})["mobile"] = args.mobile
    if args.fee is not None:
        config.setdefault("doctor", {})["fee"] = args.fee
    if args.followup_fee is not None:
        config.setdefault("doctor", {})["followup_fee"] = args.followup_fee
    if args.duration is not None:
        config.setdefault("schedule", {})["slot_duration"] = args.duration

    # Ensure portal preset has id and name
    doctor_name = config.get("doctor", {}).get("name", "Dr. Nada Ahmed")
    if "id" not in config.get("portal_preset", {}):
        slug_id = re.sub(r'[^a-z0-9]+', '-', doctor_name.lower()).strip('-')
        config.setdefault("portal_preset", {})["id"] = slug_id
    if "name" not in config.get("portal_preset", {}):
        config.setdefault("portal_preset", {})["name"] = doctor_name

    return config


def main():
    args = parse_args()
    config = resolve_config(args)
    dry_run = args.dry_run

    print("=" * 65)
    print("🚀 ERPNext HMS Doctor & Clinic Onboarding Seeder")
    if dry_run:
        print("   MODE: DRY-RUN (Simulating without database changes)")
    print("=" * 65)

    client = ERPClient()
    if not dry_run and not client.is_configured():
        print("❌ Error: Missing ERPNEXT_ADMIN_API_KEY or ERPNEXT_ADMIN_API_SECRET in .env.local")
        sys.exit(1)

    print(f"📡 ERPNext Host: {client.base_url}")
    print(f"👩‍⚕️ Doctor:      {config['doctor'].get('name', 'Dr. Nada Ahmed')}")
    print(f"🏥 Department:  {config['doctor'].get('department', 'Clinical Nutrition')}")
    print(f"💵 Fee:         {config['doctor'].get('fee', 500)} EGP")
    print(f"⏱ Slot:        {config['schedule'].get('slot_duration', 30)} minutes")
    print("-" * 65)

    # 1. Healthcare Service Unit
    print("\n[1/5] Ensuring Healthcare Service Unit (Clinic Consultation Room)...")
    service_unit_id = ensure_service_unit(client, config.get("service_unit", {}), dry_run=dry_run)

    # 2. Doctor User & Healthcare Practitioner
    print("\n[2/5] Ensuring Doctor User & Healthcare Practitioner Record...")
    doctor_res = ensure_doctor(client, config.get("doctor", {}), dry_run=dry_run)
    practitioner_id = doctor_res.get("practitioner_id", "Dr. Nada Ahmed")

    # 3. Practitioner Schedule
    print("\n[3/5] Ensuring Practitioner Schedule & Operating Hours...")
    ensure_schedule(client, practitioner_id, service_unit_id, config.get("schedule", {}), dry_run=dry_run)

    # 4. Fresh Operational Sample Patient
    print("\n[4/5] Ensuring Fresh Test Patient (Mariam Hassan)...")
    patient_res = ensure_sample_patient(client, practitioner_id, config.get("patient", {}), dry_run=dry_run)

    # 5. Portal Defaults Synchronization
    print("\n[5/5] Synchronizing Portal Preselection Defaults (nutrishift_clinic_defaults)...")
    sync_portal_defaults(client, practitioner_id, config.get("portal_preset", {}), dry_run=dry_run)

    print("\n" + "=" * 65)
    print("🎉 Doctor Onboarding Completed Successfully!")
    print(f"   Practitioner ID:   {practitioner_id}")
    print(f"   Service Unit:      {service_unit_id}")
    print(f"   Test Patient ID:   {patient_res.get('patient_id')}")
    print(f"   Portal Preset:     Preselected as primary doctor in booking dropdowns")
    print("=" * 65)


if __name__ == "__main__":
    main()
