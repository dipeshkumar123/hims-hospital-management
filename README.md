# Aarogya HIMS — Hospital Information Management System

A full-stack MVP for the **HIMS 48-Hour Technical Assignment** (CodeShape Software Solutions Pvt. Ltd.).

It covers the complete patient journey in one connected workflow:

**Register patient → Book appointment → Doctor consultation → Admit patient → Allocate bed → Itemised bill & payments → Discharge → Release bed**

All data is fictional demo data. This project is for evaluation only and must not be used for clinical decisions.

---

## 1. Live application

| Item | URL |
| --- | --- |
| **Live application** (frontend + API) | **https://hims-hospital-management-one.vercel.app** |
| Source code (GitHub) | https://github.com/dipeshkumar123/hims-hospital-management |
| Local URL | `http://localhost:3000` |

> The app is a single Next.js application: the React UI and the REST API (`/api/*`) are served from the same deployment, so one public URL covers both frontend and backend.

### Demo credentials (all roles)

Password for every demo account: **`Demo@1234`**

| Role | Email | What they can do |
| --- | --- | --- |
| Admin | `admin@hims.demo` | Everything, including **discharge override** with audit log |
| Reception | `reception@hims.demo` | Register patients, book/confirm/check-in appointments, admit patients, initiate discharge |
| Doctor | `doctor@hims.demo` | View own appointments, record consultations (marks visit completed) |
| Nurse | `nurse@hims.demo` | View patients/admissions/beds, change bed housekeeping status (Cleaning / Maintenance / Available) |
| Billing | `billing@hims.demo` | Create bills, add charges, apply discount/tax, record payments |
| Lab | `lab@hims.demo` | View records and add **Lab** charge lines to bills |

The login page has one-click demo account buttons that fill the email and password.

---

## 2. Features (mapped to the assignment)

| Module | Implemented |
| --- | --- |
| **A. Authentication & roles** | Login/logout, bcrypt password hashing, JWT session in an `httpOnly` cookie, protected pages and APIs, 6 roles (Admin, Reception, Doctor, Nurse, Billing, Lab), role checks enforced on the **server** for every mutating endpoint, role-aware navigation |
| **B. Patient registration & records** | Create, view, search (name / UHID / phone) and update patients. Auto-generated unique UHID (`UHID-YYYY-0001`). Captures name, DOB (age computed), gender, phone, email, address, emergency contact, blood group, allergies. Profile shows appointment, admission, billing, discharge and consultation history |
| **C. Appointments & OPD** | Book against patient + doctor + date + time slot. Statuses: Booked → Confirmed → Checked-in → Completed / Cancelled with validated transitions. Duplicate booking for the same doctor and slot is blocked (409), and the same patient cannot be double-booked at the same time |
| **D. Doctors & consultation** | Doctor profiles with department, speciality, availability, fee and active flag (Admin can add/edit). Doctors only see their own appointments. Consultation form saves symptoms, diagnosis, vitals, notes, advice and prescription items, and marks the visit Completed |
| **E. IPD admission & beds** | Admit with date/time, doctor, department, reason and an available bed. Wards → beds with status Available / Occupied / Cleaning / Maintenance. Bed allocation is atomic: an occupied bed cannot be allocated again (409). Occupied beds can only be released by discharge. Live bed board and inpatient list |
| **F. Billing & payments** | Itemised bills (Consultation, Room/Bed, Procedure, Lab, Pharmacy, Other), discount %, tax %, accurate subtotal/discount/tax/grand total, partial and full payments with mode + reference, payment status Unpaid / Partially Paid / Paid, outstanding balance. IPD bills auto-add the room charge for days stayed. Payments above the balance are rejected |
| **G. Discharge** | Discharge form captures date/time, diagnosis, summary, advice and follow-up. Shows the final bill and outstanding balance first. **Discharge is blocked while dues exist**; only an **Admin** can override with a mandatory reason, and the override is stored on the discharge record and in the audit log. On success the admission becomes Discharged and the bed returns to Available |
| **H. Dashboard & reports** | Summary cards (total patients, today's appointments, active admissions, beds occupied/available, pending dues, today's collections), today's schedule, active admissions, ward occupancy bars, recent registrations. Reports page with Appointments / Admissions / Billing tabs, date range, status, doctor and search filters, summary totals and CSV export. Admin-only audit log page |

---

## 3. Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Frontend | **Next.js 16 (App Router) + React 19 + TypeScript** | One codebase for UI and API, server-side route protection, fast setup |
| Styling | **Tailwind CSS v4** | Responsive layout (desktop / tablet / mobile) without a heavy UI kit |
| Icons | `lucide-react` | Small, consistent icon set |
| Backend | **Next.js Route Handlers** (`src/app/api/**`) | REST API with clear separation from UI code |
| Database | **Prisma ORM + PostgreSQL** (Supabase free tier) | Relational integrity, transactions and a managed cloud database for the live deployment |
| Auth | `jose` (HS256 JWT in `httpOnly` cookie) + `bcryptjs` | Stateless sessions, passwords never stored in plain text |
| Validation | `zod` on every API input | Consistent 422 responses with field-level errors |
| Tooling | ESLint, TypeScript strict mode, `tsx` for seed script | Clean build and lint |

---

## 4. Architecture

```
Browser (React client components)
        │  fetch /api/*  (session cookie sent automatically)
        ▼
Next.js App Router
  ├── Server layouts/pages  → validate session against DB (getAuthUser)
  ├── Route handlers /api/* → requireUser(roles) → zod validation → Prisma transaction
  └── Prisma Client → SQLite (local) / PostgreSQL (production)
```

Key design decisions:

- **Server-side authorization.** Every API route calls `requireUser([...roles])`. Hiding buttons in the UI is only a convenience; the backend rejects unauthorised actions with `403`.
- **Transactions for state changes.** Bed allocation, bill recalculation, payments and discharge run inside Prisma transactions so related records stay consistent.
- **Atomic bed claim.** `UPDATE bed SET status='OCCUPIED' WHERE id=? AND status='AVAILABLE'` — if zero rows change, the request fails with `409`. Two concurrent admissions cannot take the same bed.
- **Single source of truth for money.** `src/lib/money.ts` (`computeTotals`) rounds every step to 2 decimals. Bills are recalculated from items + payments after every change (`src/lib/billing.ts`).
- **Human-readable IDs.** `Counter` table with atomic increments generates `UHID-YYYY-0001` and `BILL-YYYY-0001`.
- **Audit trail.** `AuditLog` records key actions (registration, booking, consultation, admission, bed status change, bill creation, payments, discharge, and every Admin override).

---

## 5. End-to-end workflow (reviewer walkthrough)

Use these accounts in order to complete the full scenario on the deployed app:

| Step | Action | Where | Expected result |
| --- | --- | --- | --- |
| 1 | **Register patient** — log in as **Reception**, go to *Patients → Register Patient*, fill the form and save | `/patients/new` | Patient saved, unique UHID shown (e.g. `UHID-2026-0013`) |
| 2 | **Book appointment** — *Appointments → Book Appointment*, pick the patient, a doctor, a future date/time slot and reason | `/appointments` | Appointment appears in the list with status **Booked**. Booking the same doctor + slot again is rejected |
| 3 | **Consultation** — log in as **Doctor** (`doctor@hims.demo`), open the appointment, click **Check in** (or ask Reception to check in), fill symptoms/diagnosis/vitals/prescription and save | `/appointments/[id]` | Consultation saved, appointment status becomes **Completed** |
| 4 | **Admit patient** — log in as **Reception**, *Admissions (IPD) → New Admission*, choose the patient, doctor, an **Available** bed and reason | `/admissions` | Admission created, bed changes to **Occupied** |
| 5 | **Bed allocation check** — try to admit another patient into the same bed, or open *Beds & Wards* | `/beds` | Occupied bed is not listed as available and the API rejects it with 409; the bed tile shows the patient name |
| 6 | **Add bill items** — log in as **Billing** (`billing@hims.demo`), open the admission, click **Create Bill** (room charge is added automatically), then add at least one more charge (e.g. Procedure / Lab / Pharmacy) | `/billing/[id]` | Totals, discount, tax and balance update accurately |
| 7 | **Discharge with dues** — as Reception/Doctor/Admin open the admission and click **Initiate Discharge** | `/admissions/[id]` | Blocked with an outstanding-balance message. Only **Admin** can tick the override and must enter a reason (recorded in *Audit Log*). To use the normal path, record the payment in Billing first |
| 8 | **Release bed** — after settling the bill (or Admin override), finalise discharge | `/admissions/[id]` | Admission becomes **Discharged**, discharge summary is shown, and the bed returns to **Available** on *Beds & Wards* |

The seed data already contains active admissions with unpaid/partially paid bills so steps 6–8 can be tested immediately.

---

## 6. Local setup

### Prerequisites

- Node.js 20+ (tested on Node 22)
- npm
- A PostgreSQL database (the deployed app uses a free Supabase project; any PostgreSQL 15+ works, e.g. Neon, Railway, or a local Postgres)

### Steps

```bash
# 1. Install dependencies (also generates the Prisma client)
npm install

# 2. Create your environment file
cp .env.example .env
#    Set DATABASE_URL to your PostgreSQL connection string, e.g.
#    DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/postgres?schema=public"
#    Set AUTH_SECRET to a long random string, e.g.:
#    node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 3. Create the tables and load demo data
npm run db:reset

# 4. Start the development server
npm run dev
```

Open `http://localhost:3000` and sign in with `admin@hims.demo` / `Demo@1234`.

### Production build locally

```bash
npm run build
npm run start
```

### Useful scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start dev server |
| `npm run build` | Generate Prisma client + production build |
| `npm run start` | Start production server |
| `npm run lint` | ESLint |
| `npm run db:push` | Apply schema to the database |
| `npm run db:seed` | Load demo data (clears existing rows first) |
| `npm run db:reset` | Force-reset schema + seed demo data |
| `node scripts/smoke-test.mjs` | Optional end-to-end API test (66 checks). Set `BASE_URL` if not on port 3000. Run `npm run db:reset` afterwards to restore clean demo data |

### Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string, e.g. `postgresql://USER:PASSWORD@HOST:5432/postgres?schema=public`. For serverless hosting behind a pooler use the transaction pooler URL with `?pgbouncer=true&connection_limit=1` |
| `AUTH_SECRET` | Yes | Long random string used to sign session JWTs (min 16 chars) |

`.env.example` contains placeholder names only. `.env` is git-ignored.

---

## 7. Database schema

See `prisma/schema.prisma` for full details.

| Entity | Key fields / relationships |
| --- | --- |
| **User** | name, email (unique), passwordHash, role, active |
| **Patient** | uhid (unique), fullName, dateOfBirth, gender, phone, email, address, emergencyContactName/Phone, bloodGroup, allergies |
| **Doctor** | name, department, speciality, phone, email, availability, consultationFee, active, optional link to a User login |
| **Appointment** | patientId, doctorId, department, scheduledAt, status, reason, notes, createdById |
| **Consultation** | appointmentId (unique), patientId, doctorId, symptoms, diagnosis, notes, advice, prescription (JSON), vitals (JSON) |
| **Ward / Bed** | ward name/type/floor; bedNumber (unique per ward), roomNumber, type, dailyRate, status |
| **Admission** | patientId, doctorId, bedId, department, reason, admittedAt, status, dischargedAt |
| **Bill / BillItem** | billNumber (unique), patientId, admissionId?, discountPercent, taxPercent, subtotal, discountAmount, taxAmount, grandTotal, paidAmount, balance, status; items with category, description, quantity, unitPrice, amount |
| **Payment** | billId, amount, mode, reference, paidAt, receivedById |
| **Discharge** | admissionId (unique), dischargeAt, diagnosis, summary, advice, followUpDate/Notes, isOverride, overrideReason, overrideById |
| **AuditLog** | userId, action, entity, entityId, details (JSON), createdAt |
| **Counter** | key, value — atomic counters for UHID and bill numbers |

Relationships are enforced with foreign keys. Indexes exist on appointment (doctor + time), patient name/phone, bed status, admission status, bill status and audit timestamp.

---

## 8. API documentation

- Full endpoint reference with request/response examples: [`docs/API.md`](docs/API.md)
- Importable Postman collection: [`docs/postman_collection.json`](docs/postman_collection.json) (set `baseUrl`, run **Auth → Login** first; Postman stores the session cookie automatically)

Quick summary:

| Area | Endpoints |
| --- | --- |
| Auth | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Patients | `GET/POST /api/patients`, `GET/PATCH /api/patients/:id` |
| Doctors | `GET/POST /api/doctors`, `GET/PATCH /api/doctors/:id` |
| Appointments | `GET/POST /api/appointments`, `GET/PATCH /api/appointments/:id`, `POST /api/appointments/:id/consultation` |
| Wards & beds | `GET/POST /api/wards`, `GET/POST /api/beds`, `PATCH /api/beds/:id` |
| Admissions | `GET/POST /api/admissions`, `GET /api/admissions/:id`, `POST /api/admissions/:id/discharge` |
| Billing | `GET/POST /api/bills`, `GET/PATCH /api/bills/:id`, `POST /api/bills/:id/items`, `DELETE /api/bills/:id/items/:itemId`, `POST /api/bills/:id/payments` |
| Dashboard & audit | `GET /api/dashboard`, `GET /api/audit-logs` (Admin) |

Error format is consistent:

```json
{ "error": "Human-readable message", "details": [{ "field": "phone", "message": "Enter a valid phone number (7-16 digits)" }] }
```

Status codes used: `200`, `201`, `400`, `401`, `403`, `404`, `409` (conflict / business rule), `422` (validation), `500` (generic, no stack traces leaked).

---

## 9. Business rules & validations

- **Duplicate appointment:** same doctor + exact time slot with status ≠ Cancelled → `409`. Same patient + same time → `409`. Past bookings → `422`.
- **Appointment transitions:** Booked → Confirmed / Checked-in / Cancelled; Confirmed → Checked-in / Cancelled; Checked-in → Completed / Cancelled; Completed and Cancelled are final.
- **Bed allocation:** bed must be `AVAILABLE`; patient cannot have two active admissions; bed status update is conditional inside a transaction.
- **Bed status:** occupied beds cannot be changed manually; nurses can only change status (not rate/type/number).
- **Billing:** line amount = `round2(qty × unitPrice)`; discount = `round2(subtotal × discount%)`; tax = `round2((subtotal − discount) × tax%)`; grand total = `subtotal − discount + tax`; balance = `max(0, grandTotal − paid)`. Payment cannot exceed the balance. One bill per admission.
- **Discharge:** requires an existing bill; blocked with `409` + `OUTSTANDING_BALANCE` while any linked bill has a balance; override requires Admin role **and** a reason of at least 5 characters; override is saved on the discharge and written to the audit log. On success: admission `DISCHARGED`, bed `AVAILABLE`.
- **Consultation:** only the assigned doctor (or Admin) can save it; saving sets the appointment to `COMPLETED`.

---

## 10. Security notes

- Passwords hashed with bcrypt (cost 10); never returned by any API.
- Session JWT stored in an `httpOnly`, `sameSite=lax` cookie; `secure` in production; 12-hour expiry.
- Session is validated against the database on page loads and API calls, so deactivated/deleted users lose access immediately.
- Role checks on the server for every mutating endpoint; doctors are scoped to their own appointments.
- All inputs validated with zod on the server; the UI also validates required fields and shows server field errors.
- Generic error handler: no stack traces, SQL, credentials or tokens in responses.
- Secrets only in environment variables; `.env` is git-ignored and `.env.example` has placeholders.

---

## 11. Deployment

The live app is deployed on **Vercel** with a **Supabase PostgreSQL** database (both free tier).

| Part | Service | Notes |
| --- | --- | --- |
| App (UI + API) | Vercel | Project `hims-hospital-management`, region `bom1` (Mumbai) via `vercel.json`, close to the database |
| Database | Supabase PostgreSQL 17 | Region `ap-south-1` (Mumbai); schema pushed with `prisma db push`; demo data loaded with `npm run db:seed` |

Environment variables set in Vercel (Production):

- `DATABASE_URL` — Supabase **transaction pooler** URL on port 6543 with `?pgbouncer=true&connection_limit=1`
- `AUTH_SECRET` — long random string for signing session JWTs

Deploying your own copy:

1. Create a PostgreSQL database (Supabase, Neon, Railway, etc.) and copy its connection string.
2. From your machine, with `DATABASE_URL` pointing at that database:
   ```bash
   npx prisma db push
   npm run db:seed
   ```
3. Import the repository in Vercel (or run `vercel --prod` with the Vercel CLI) and set `DATABASE_URL` and `AUTH_SECRET` in the project's environment variables.
4. `npm run build` runs `prisma generate && next build`; `postinstall` also generates the Prisma client.
5. Keep the function region close to the database (this project uses `bom1` in `vercel.json`). Interactive transactions use a 30-second timeout (`withTx` in `src/lib/prisma.ts`) to tolerate serverless latency.
6. Open the deployed URL and sign in with the demo accounts.

> **SQLite alternative:** the schema uses `provider = "postgresql"`. To run fully offline with SQLite, change the provider in `prisma/schema.prisma` to `sqlite`, set `DATABASE_URL="file:./dev.db"`, and run `npm run db:reset`.

### Deployment checklist

- [x] `DATABASE_URL` and `AUTH_SECRET` set in the hosting dashboard
- [x] Schema pushed and demo data seeded on the production database
- [x] Public URL opens the login page and all six demo accounts work
- [x] Full 8-step workflow tested on the deployed URL
- [x] README updated with the live URL

---

## 12. Assumptions & known limitations

- **Single facility, single currency (INR).** Tax and discount are simple percentages per bill; no insurance claim workflow or payment gateway (as allowed by the brief).
- **One bill per admission.** Additional charges are added as bill items; multiple bills per admission are not supported.
- **Room charge auto-fill** on IPD bill creation uses `ceil(days since admission) × bed daily rate`, minimum 1 day. Staff can edit or remove the line before discharge.
- **Appointment slots** are 30-minute slots from 09:00 to 17:30 in the UI; the API accepts any future datetime and enforces conflicts on exact timestamps. Doctor availability text is informational and not used to block bookings.
- **Discharge with no bill** is blocked (a bill must exist first). This keeps the "final bill before discharge" rule strict.
- **Logout** clears the session cookie; the stateless JWT itself remains valid until its 12-hour expiry (no server-side token blacklist).
- **PostgreSQL** is used for both local development and the live deployment (Supabase). For a fully offline setup, switch the Prisma provider to SQLite as noted in section 11.
- **No real patient data** is included; all names, phone numbers and clinical notes are fictional.
- Not implemented (out of MVP scope): password reset / user management UI, email/SMS notifications, lab order workflow, pharmacy inventory, PDF export (browser print is supported for bills), multi-tenancy.

---

## 13. Testing

- `npx tsc --noEmit` — passes
- `npm run lint` — passes (0 errors, 0 warnings)
- `npm run build` — passes
- `node scripts/smoke-test.mjs` — **66 checks passed** against a running server, covering:
  - authentication, wrong password, protected routes, all six roles
  - patient creation, unique UHID, validation errors, search, role restriction
  - appointment booking, duplicate-slot block, past-date block, doctor scoping
  - consultation save + status completion + invalid transition block
  - admission, bed becomes occupied, occupied-bed conflict, duplicate active admission, nurse bed rules
  - bill creation with auto room charge, duplicate bill block, lab-only charge rule, accurate totals, overpayment block, partial payment
  - discharge blocked with dues, non-admin override blocked, admin override requires reason, override audited, bed released
  - normal settle-then-discharge path, repeat discharge block
  - dashboard cards, doctor dashboard scoping, page rendering, logout

The UI was also checked manually in a browser at desktop and mobile widths (login, dashboard, appointments, admission detail, bill detail, booking and discharge modals).

---

## 14. Project structure

```
prisma/
  schema.prisma          # Database models
  seed.ts                # Demo data (users, doctors, wards/beds, patients, appointments, admissions, bills)
scripts/
  smoke-test.mjs         # Optional end-to-end API test
docs/
  API.md                 # API reference
  postman_collection.json
src/
  app/
    login/               # Login page + form
    (app)/               # Authenticated pages (dashboard, patients, appointments, doctors,
                         # admissions, beds, billing, reports, audit) with shared shell
    api/                 # REST API route handlers
    layout.tsx, globals.css, page.tsx
  components/            # UI primitives, AppShell, Toast, Session, PatientForm, ConsultationForm
  lib/
    auth.ts              # JWT session + DB user validation
    api.ts               # requireUser, error handling, helpers
    validation.ts        # zod schemas
    money.ts             # Bill maths (single source of truth)
    billing.ts           # recalculate bill totals in a transaction
    audit.ts             # audit log helper
    constants.ts, format.ts, client.ts, types.ts, prisma.ts
```

---

## 15. Third-party services, templates and generated code (disclosure)

As required by the assignment brief:

- **Open-source libraries:** Next.js, React, Prisma, Tailwind CSS, lucide-react, zod, jose, bcryptjs, tsx. No paid services, templates or UI kits were used.
- **Starter scaffold:** project scaffolded with `create-next-app` (Next.js 16, TypeScript, Tailwind, ESLint).
- **AI coding assistant:** an AI coding assistant was used to help write and review code, seed data and documentation. All code was reviewed, tested and understood by the candidate, who can explain the architecture, data model and decisions in the interview.
- **Data:** all demo data is fictional and generated for this assignment.

---

## 16. Submission checklist

| Deliverable | Where |
| --- | --- |
| 1. Source code | This repository (frontend + API + Prisma schema + seed script) |
| 2. Live application | https://hims-hospital-management-one.vercel.app |
| 3. Reviewer login | Six demo accounts in section 1 (password `Demo@1234`) |
| 4. README | This file |
| 5. Database setup | `npm run db:reset` (schema + seed) |
| 6. Short walkthrough | 3–5 minute screen recording or screenshots of the 8-step workflow (to be attached) |
| 7. API documentation | `docs/API.md` + `docs/postman_collection.json` |
