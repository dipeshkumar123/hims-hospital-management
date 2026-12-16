# HIMS API Reference

Base URL (local): `http://localhost:3000`

All endpoints return JSON. Authentication uses an `httpOnly` session cookie (`hims_session`) set by `POST /api/auth/login`. Send the cookie with every request (browsers do this automatically; Postman stores it automatically after login).

## Roles

`ADMIN`, `RECEPTION`, `DOCTOR`, `NURSE`, `BILLING`, `LAB`

## Error format

```json
{
  "error": "Human-readable message",
  "details": [{ "field": "phone", "message": "Enter a valid phone number (7-16 digits)" }]
}
```

| Status | Meaning |
| --- | --- |
| 200 | OK |
| 201 | Created |
| 400 | Invalid JSON body |
| 401 | Not signed in / invalid credentials |
| 403 | Signed in but role or ownership does not allow the action |
| 404 | Record not found |
| 409 | Conflict or business rule violation (duplicate slot, occupied bed, outstanding balance, invalid status transition) |
| 422 | Validation error (see `details`) |
| 500 | Unexpected server error (no internals leaked) |

---

## 1. Authentication

| Method | Path | Roles | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | Public | Sign in and set session cookie |
| POST | `/api/auth/logout` | Any | Clear session cookie |
| GET | `/api/auth/me` | Any signed-in | Current user |

**POST `/api/auth/login`**

```json
{ "email": "admin@hims.demo", "password": "Demo@1234" }
```

Response `200`:

```json
{
  "user": { "id": "…", "name": "Anita Sharma", "email": "admin@hims.demo", "role": "ADMIN", "doctorId": null }
}
```

Wrong email or password → `401 { "error": "Invalid email or password." }`.

---

## 2. Patients

| Method | Path | Roles | Description |
| --- | --- | --- | --- |
| GET | `/api/patients?q=` | All signed-in | List/search patients (name, UHID, phone). Max 200, newest first |
| POST | `/api/patients` | ADMIN, RECEPTION | Register patient; auto-generates UHID |
| GET | `/api/patients/:id` | All signed-in | Patient profile with appointments, admissions, bills, consultations |
| PATCH | `/api/patients/:id` | ADMIN, RECEPTION | Update patient details |

**POST `/api/patients`**

```json
{
  "fullName": "Rahul Test Patient",
  "dateOfBirth": "1995-05-10",
  "gender": "MALE",
  "phone": "9876543210",
  "email": "",
  "address": "101 Test Street, Pune 411001",
  "emergencyContactName": "Meena Test",
  "emergencyContactPhone": "9820000001",
  "bloodGroup": "O+",
  "allergies": ""
}
```

Response `201`: `{ "patient": { "id": "…", "uhid": "UHID-2026-0013", … } }`

Validation: `fullName` ≥ 2 chars, DOB not in the future, `gender` in `MALE|FEMALE|OTHER`, phone 7–16 digits, address ≥ 5 chars, emergency contact required, optional email must be valid.

---

## 3. Doctors

| Method | Path | Roles | Description |
| --- | --- | --- | --- |
| GET | `/api/doctors?q=` | All signed-in | List doctors (active first) |
| POST | `/api/doctors` | ADMIN | Create doctor profile |
| GET | `/api/doctors/:id` | All signed-in | Single doctor |
| PATCH | `/api/doctors/:id` | ADMIN | Update doctor profile |

**POST `/api/doctors`**

```json
{
  "name": "Dr. Arjun Mehta",
  "department": "General Medicine",
  "speciality": "Consultant Physician",
  "phone": "9820011001",
  "email": "arjun.mehta@hims.demo",
  "availability": "Mon–Sat, 09:00 AM – 5:00 PM",
  "consultationFee": 600,
  "active": true
}
```

`department` must be one of: General Medicine, Cardiology, Orthopaedics, Paediatrics, Gynaecology, Neurology, Dermatology, ENT, General Surgery.

---

## 4. Appointments & consultations

| Method | Path | Roles | Description |
| --- | --- | --- | --- |
| GET | `/api/appointments` | All signed-in (DOCTOR: own only) | List with filters: `date`, `from`, `to`, `status`, `doctorId`, `patientId`, `q` |
| POST | `/api/appointments` | ADMIN, RECEPTION | Book appointment |
| GET | `/api/appointments/:id` | All signed-in (DOCTOR: own only) | Appointment with patient, doctor, consultation |
| PATCH | `/api/appointments/:id` | ADMIN, RECEPTION | Change status (`BOOKED`, `CONFIRMED`, `CHECKED_IN`, `COMPLETED`, `CANCELLED`) or notes |
| POST | `/api/appointments/:id/consultation` | ADMIN, DOCTOR (own appointments) | Create/update consultation and mark visit COMPLETED |

**POST `/api/appointments`**

```json
{
  "patientId": "…",
  "doctorId": "…",
  "scheduledAt": "2026-12-20T10:30:00",
  "reason": "Fever and sore throat"
}
```

- `409` if the doctor already has a non-cancelled appointment at that exact time, or the patient already has one at that time.
- `422` if the time is in the past (5-minute grace) or fields are invalid.
- `department` is copied from the doctor profile.

**POST `/api/appointments/:id/consultation`**

```json
{
  "symptoms": "Fever 100F and sore throat for 2 days",
  "diagnosis": "Acute pharyngitis",
  "notes": "Throat congested, chest clear",
  "advice": "Warm fluids, rest",
  "vitals": { "bp": "120/80", "pulse": "84", "temp": "100.1", "spo2": "98", "weight": "70" },
  "prescription": [
    { "medicine": "Paracetamol 500 mg", "dosage": "1 tablet", "frequency": "Thrice daily", "duration": "3 days" }
  ]
}
```

Response `201`: `{ "consultation": {…}, "appointment": { "status": "COMPLETED", … } }`

Status transitions allowed:

| From | To |
| --- | --- |
| BOOKED | CONFIRMED, CHECKED_IN, CANCELLED |
| CONFIRMED | CHECKED_IN, CANCELLED |
| CHECKED_IN | COMPLETED, CANCELLED |
| COMPLETED | — |
| CANCELLED | — |

Invalid transition → `409`.

---

## 5. Wards & beds

| Method | Path | Roles | Description |
| --- | --- | --- | --- |
| GET | `/api/wards` | All signed-in | Wards with beds and current occupant (if admitted) |
| POST | `/api/wards` | ADMIN | Create ward |
| GET | `/api/beds?status=&wardId=` | All signed-in | Flat bed list with ward info |
| POST | `/api/beds` | ADMIN | Add bed to a ward |
| PATCH | `/api/beds/:id` | ADMIN, NURSE | Change status (`AVAILABLE`, `CLEANING`, `MAINTENANCE`); ADMIN can also edit bed number, room, type, daily rate |

Rules:
- `PATCH` on an `OCCUPIED` bed → `409` (release it through discharge).
- NURSE sending bed details (rate/type/number/room) → `403`.
- Bed number must be unique within a ward (`409`).

---

## 6. Admissions & discharge

| Method | Path | Roles | Description |
| --- | --- | --- | --- |
| GET | `/api/admissions` | All signed-in | Filters: `status`, `patientId`, `from`, `to`, `q` |
| POST | `/api/admissions` | ADMIN, RECEPTION, DOCTOR | Admit patient and allocate an available bed |
| GET | `/api/admissions/:id` | All signed-in | Admission with patient, doctor, bed, bills, discharge |
| POST | `/api/admissions/:id/discharge` | ADMIN, DOCTOR, RECEPTION (override: ADMIN only) | Finalise discharge |

**POST `/api/admissions`**

```json
{
  "patientId": "…",
  "doctorId": "…",
  "department": "General Medicine",
  "bedId": "…",
  "reason": "Observation for persistent fever",
  "admittedAt": "2026-12-16T10:30:00.000Z"
}
```

- `409` if the bed is not `AVAILABLE`, if the patient already has an active admission, or if the bed was claimed concurrently.
- On success the bed becomes `OCCUPIED` in the same transaction.

**POST `/api/admissions/:id/discharge`**

```json
{
  "dischargeAt": "2026-12-17T11:00:00.000Z",
  "diagnosis": "Acute pharyngitis — resolved",
  "summary": "Patient observed for fever, treated with antipyretics and supportive care. Stable at discharge.",
  "advice": "Warm fluids, rest, review if fever persists.",
  "followUpDate": "2026-12-24",
  "followUpNotes": "Review in OPD after 1 week",
  "override": false,
  "overrideReason": ""
}
```

Rules and responses:

| Situation | Response |
| --- | --- |
| Admission not found | `404` |
| Already discharged | `409` |
| Discharge time before admission time | `422` |
| No bill exists for the admission | `409` with `details.code = "NO_BILL"` |
| Outstanding balance and no override | `409` with `details.code = "OUTSTANDING_BALANCE"` and `details.balance` |
| Override requested by non-Admin | `403` |
| Override without a reason (min 5 chars) | `422` |
| Success | `201` with `{ discharge, admission, bed }`; admission `DISCHARGED`, bed `AVAILABLE`; override written to audit log |

---

## 7. Billing & payments

| Method | Path | Roles | Description |
| --- | --- | --- | --- |
| GET | `/api/bills` | All signed-in | Filters: `status`, `q`, `patientId`, `admissionId`, `from`, `to` |
| POST | `/api/bills` | ADMIN, BILLING | Create bill (optionally linked to an active admission) |
| GET | `/api/bills/:id` | All signed-in | Bill with items, payments, patient, admission |
| PATCH | `/api/bills/:id` | ADMIN, BILLING | Update discount %, tax %, notes; recalculates totals |
| POST | `/api/bills/:id/items` | ADMIN, BILLING, LAB (LAB category only) | Add charge line; recalculates totals |
| DELETE | `/api/bills/:id/items/:itemId` | ADMIN, BILLING | Remove charge line; recalculates totals |
| POST | `/api/bills/:id/payments` | ADMIN, BILLING | Record payment; updates paid amount, balance, status |

**POST `/api/bills`**

```json
{
  "patientId": "…",
  "admissionId": "…",
  "discountPercent": 10,
  "taxPercent": 5,
  "notes": "Insurance claim pending"
}
```

- `admissionId` is optional (omit or `""` for an OPD bill).
- If linked, the admission must belong to the patient (`422`), must be active, and must not already have a bill (`409`).
- A **ROOM** charge is auto-added: `max(1, ceil(days since admission)) × bed daily rate`.

**POST `/api/bills/:id/items`**

```json
{
  "category": "PROCEDURE",
  "description": "Nebulisation therapy",
  "quantity": 2,
  "unitPrice": 750
}
```

Categories: `CONSULTATION`, `ROOM`, `PROCEDURE`, `LAB`, `PHARMACY`, `OTHER`. LAB users may only add `LAB` items (`403` otherwise).

**POST `/api/bills/:id/payments`**

```json
{ "amount": 1000, "mode": "UPI", "reference": "UPI-TEST-001", "paidAt": "2026-12-16T12:00:00.000Z" }
```

Modes: `CASH`, `CARD`, `UPI`, `BANK_TRANSFER`, `INSURANCE`.

- Amount must be > 0 and ≤ outstanding balance (`422` otherwise).
- Bill already paid → `409`.

**Bill maths**

```
line amount   = round2(quantity × unitPrice)
subtotal      = round2(sum(line amounts))
discount      = round2(subtotal × discountPercent / 100)
taxable       = round2(subtotal − discount)
tax           = round2(taxable × taxPercent / 100)
grandTotal    = round2(taxable + tax)
paidAmount    = round2(sum(payments))
balance       = round2(max(0, grandTotal − paidAmount))
status        = paid ≤ 0 ? UNPAID : balance ≤ 0 ? PAID : PARTIALLY_PAID
```

---

## 8. Dashboard, reports & audit

| Method | Path | Roles | Description |
| --- | --- | --- | --- |
| GET | `/api/dashboard` | All signed-in | Summary cards, today's appointments (own only for DOCTOR), active admissions, ward occupancy, recent patients |
| GET | `/api/audit-logs` | ADMIN | Latest 150 audit entries with user name and role |

Reports use the list endpoints with filters:

- Appointments report: `GET /api/appointments?from=&to=&status=&doctorId=&q=`
- Admissions report: `GET /api/admissions?from=&to=&status=&q=`
- Billing report: `GET /api/bills?from=&to=&status=&q=`

**GET `/api/dashboard` response (shape)**

```json
{
  "cards": {
    "totalPatients": 12,
    "todayAppointments": 8,
    "activeAdmissions": 3,
    "occupiedBeds": 3,
    "availableBeds": 21,
    "totalBeds": 26,
    "pendingDues": 29695.88,
    "pendingBills": 6,
    "todayCollections": 6700
  },
  "bedCounts": { "AVAILABLE": 21, "OCCUPIED": 3, "CLEANING": 1, "MAINTENANCE": 1 },
  "todayAppointments": [ … ],
  "activeAdmissions": [ … ],
  "wards": [{ "id": "…", "name": "General Ward A", "type": "GENERAL", "total": 8, "occupied": 1, "available": 6 }],
  "recentPatients": [ … ]
}
```

**Audit actions recorded:** `PATIENT_REGISTERED`, `PATIENT_UPDATED`, `APPOINTMENT_BOOKED`, `APPOINTMENT_STATUS_CHANGED`, `CONSULTATION_SAVED`, `ADMISSION_CREATED`, `BED_STATUS_CHANGED`, `BILL_CREATED`, `BILL_ITEM_ADDED`, `PAYMENT_RECORDED`, `DISCHARGE_COMPLETED`, `DISCHARGE_OVERRIDE`.

---

## 9. Role permission matrix

| Action | ADMIN | RECEPTION | DOCTOR | NURSE | BILLING | LAB |
| --- | :-: | :-: | :-: | :-: | :-: | :-: |
| View patients / appointments / admissions / bills | ✓ | ✓ | ✓ (own appts) | ✓ | ✓ | ✓ |
| Register / update patient | ✓ | ✓ | — | — | — | — |
| Manage doctors | ✓ | — | — | — | — | — |
| Book / update appointment | ✓ | ✓ | — | — | — | — |
| Record consultation | ✓ | — | ✓ (own) | — | — | — |
| Admit patient | ✓ | ✓ | ✓ | — | — | — |
| Change bed status | ✓ | — | — | ✓ | — | — |
| Add / edit beds & wards | ✓ | — | — | — | — | — |
| Create bill / edit bill / add items / record payment | ✓ | — | — | — | ✓ | Lab items only |
| Initiate discharge | ✓ | ✓ | ✓ | — | — | — |
| Override outstanding balance on discharge | ✓ | — | — | — | — | — |
| View audit log | ✓ | — | — | — | — | — |
