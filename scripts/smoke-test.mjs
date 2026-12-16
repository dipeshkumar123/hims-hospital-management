/**
 * Optional end-to-end smoke test for the HIMS API.
 * It creates a few test records (patients, appointments, admissions, bills).
 * Run it against a running server:  node scripts/smoke-test.mjs
 * After testing, restore clean demo data with:  npm run db:reset
 */
const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const PASSWORD = "Demo@1234";

let passed = 0;
let failed = 0;

function check(name, condition, extra = "") {
  if (condition) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failed++;
    console.log(`  FAIL  ${name}${extra ? ` -> ${extra}` : ""}`);
  }
}

function getCookie(res) {
  const list =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : [res.headers.get("set-cookie")].filter(Boolean);
  for (const c of list) {
    const m = /hims_session=([^;]+)/.exec(c || "");
    if (m) return `hims_session=${m[1]}`;
  }
  return null;
}

async function req(method, path, { cookie, body, redirect = "follow" } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    redirect,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data, location: res.headers.get("location"), cookie: getCookie(res) };
}

async function login(email) {
  const res = await req("POST", "/api/auth/login", { body: { email, password: PASSWORD } });
  if (res.status !== 200 || !res.cookie) {
    throw new Error(`Login failed for ${email}: ${res.status} ${JSON.stringify(res.data)}`);
  }
  return { cookie: res.cookie, user: res.data.user };
}

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function futureDate(dayOffset, time) {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T${time}:00`;
}

async function main() {
  console.log(`Testing ${BASE}\n`);

  console.log("1. Authentication & route protection");
  const unauthPatients = await req("GET", "/api/patients");
  check("Unauthenticated API request returns 401", unauthPatients.status === 401, `got ${unauthPatients.status}`);

  const unauthPage = await req("GET", "/dashboard", { redirect: "manual" });
  check(
    "Unauthenticated /dashboard redirects to /login",
    [307, 302, 303].includes(unauthPage.status) && (unauthPage.location || "").includes("/login"),
    `got ${unauthPage.status} ${unauthPage.location}`
  );

  const badLogin = await req("POST", "/api/auth/login", {
    body: { email: "admin@hims.demo", password: "WrongPassword1" },
  });
  check("Wrong password is rejected with 401", badLogin.status === 401, `got ${badLogin.status}`);

  const admin = await login("admin@hims.demo");
  const reception = await login("reception@hims.demo");
  const doctor = await login("doctor@hims.demo");
  const nurse = await login("nurse@hims.demo");
  const billing = await login("billing@hims.demo");
  const lab = await login("lab@hims.demo");
  check("All six demo roles can log in", [admin, reception, doctor, nurse, billing, lab].every((u) => u.cookie));

  const me = await req("GET", "/api/auth/me", { cookie: admin.cookie });
  check("Session returns the signed-in admin", me.status === 200 && me.data.user.role === "ADMIN");

  console.log("\n2. Patient registration (Step 1)");
  const uniquePhone = `9${String(Date.now()).slice(-9)}`;
  const createPatient = await req("POST", "/api/patients", {
    cookie: reception.cookie,
    body: {
      fullName: "Rahul Test Patient",
      dateOfBirth: "1995-05-10",
      gender: "MALE",
      phone: uniquePhone,
      email: "",
      address: "101 Test Street, Pune 411001",
      emergencyContactName: "Meena Test",
      emergencyContactPhone: "9820000001",
      bloodGroup: "O+",
      allergies: "",
    },
  });
  const testPatient = createPatient.data?.patient;
  check("Reception can register a patient (201)", createPatient.status === 201, JSON.stringify(createPatient.data));
  check(
    "UHID is auto-generated in the expected format",
    !!testPatient && /^UHID-\d{4}-\d{4}$/.test(testPatient.uhid),
    testPatient?.uhid
  );

  const createPatient2 = await req("POST", "/api/patients", {
    cookie: reception.cookie,
    body: {
      fullName: "Second Test Patient",
      dateOfBirth: "1988-11-20",
      gender: "FEMALE",
      phone: `8${String(Date.now()).slice(-9)}`,
      email: "",
      address: "202 Test Street, Pune 411002",
      emergencyContactName: "Suresh Test",
      emergencyContactPhone: "9820000002",
      bloodGroup: "",
      allergies: "",
    },
  });
  check(
    "Second patient gets a different UHID",
    createPatient2.status === 201 && createPatient2.data.patient.uhid !== testPatient?.uhid,
    createPatient2.data?.patient?.uhid
  );

  const invalidPatient = await req("POST", "/api/patients", {
    cookie: reception.cookie,
    body: { fullName: "A", dateOfBirth: "2099-01-01", gender: "MALE", phone: "123", address: "x", emergencyContactName: "", emergencyContactPhone: "", email: "bad" },
  });
  check("Invalid patient input returns 422 with field details", invalidPatient.status === 422 && Array.isArray(invalidPatient.data?.details));

  const searchPatients = await req("GET", "/api/patients?q=Rahul%20Test", { cookie: doctor.cookie });
  check(
    "Search finds the new patient",
    searchPatients.status === 200 && searchPatients.data.patients.some((p) => p.id === testPatient.id)
  );

  const doctorCreatePatient = await req("POST", "/api/patients", {
    cookie: doctor.cookie,
    body: {
      fullName: "Should Fail", dateOfBirth: "1990-01-01", gender: "MALE", phone: "9820000099",
      address: "Some address", emergencyContactName: "X Y", emergencyContactPhone: "9820000098",
    },
  });
  check("Doctor cannot register a patient (403)", doctorCreatePatient.status === 403, `got ${doctorCreatePatient.status}`);

  console.log("\n3. Appointment booking (Step 2)");
  const doctorsRes = await req("GET", "/api/doctors", { cookie: admin.cookie });
  const doctors = doctorsRes.data.doctors;
  const mehta = doctors.find((d) => d.name.includes("Mehta"));
  const rao = doctors.find((d) => d.name.includes("Rao"));
  // Use a unique future slot so the test can be re-run without collisions.
  const slotDate = new Date();
  slotDate.setDate(slotDate.getDate() + 30 + Math.floor(Math.random() * 300));
  slotDate.setHours(9 + Math.floor(Math.random() * 8), Math.floor(Math.random() * 60), 0, 0);
  const pad = (n) => String(n).padStart(2, "0");
  const slot = `${slotDate.getFullYear()}-${pad(slotDate.getMonth() + 1)}-${pad(slotDate.getDate())}T${pad(slotDate.getHours())}:${pad(slotDate.getMinutes())}:00`;

  const book = await req("POST", "/api/appointments", {
    cookie: reception.cookie,
    body: { patientId: testPatient.id, doctorId: mehta.id, scheduledAt: slot, reason: "Fever and sore throat" },
  });
  const appointment = book.data?.appointment;
  check("Reception can book an appointment (201)", book.status === 201, JSON.stringify(book.data));
  check("Appointment department is taken from the doctor", appointment?.department === mehta.department);

  const duplicate = await req("POST", "/api/appointments", {
    cookie: reception.cookie,
    body: { patientId: createPatient2.data.patient.id, doctorId: mehta.id, scheduledAt: slot, reason: "Duplicate slot test" },
  });
  check("Duplicate booking for same doctor + slot is blocked (409)", duplicate.status === 409, `got ${duplicate.status}`);

  const pastBook = await req("POST", "/api/appointments", {
    cookie: reception.cookie,
    body: { patientId: testPatient.id, doctorId: mehta.id, scheduledAt: "2020-01-01T10:00:00", reason: "Past booking" },
  });
  check("Booking in the past is rejected (422)", pastBook.status === 422, `got ${pastBook.status}`);

  const listAppointments = await req("GET", "/api/appointments?date=" + slot.slice(0, 10), { cookie: reception.cookie });
  check(
    "Booked appointment appears in the appointment list",
    listAppointments.status === 200 && listAppointments.data.appointments.some((a) => a.id === appointment.id)
  );

  const doctorAppointments = await req("GET", "/api/appointments", { cookie: doctor.cookie });
  check(
    "Doctor only sees own assigned appointments",
    doctorAppointments.status === 200 &&
      doctorAppointments.data.appointments.length > 0 &&
      doctorAppointments.data.appointments.every((a) => a.doctorId === doctor.user.doctorId)
  );

  const raoAppt = doctorAppointments.data.appointments.length
    ? (await req("GET", "/api/appointments", { cookie: admin.cookie })).data.appointments.find(
        (a) => a.doctorId === rao.id && a.status !== "CANCELLED"
      )
    : null;
  const otherDoctorGet = await req("GET", `/api/appointments/${raoAppt.id}`, { cookie: doctor.cookie });
  check("Doctor cannot view another doctor's appointment (403)", otherDoctorGet.status === 403, `got ${otherDoctorGet.status}`);

  console.log("\n4. Consultation (Step 3)");
  const checkIn = await req("PATCH", `/api/appointments/${appointment.id}`, {
    cookie: reception.cookie,
    body: { status: "CHECKED_IN" },
  });
  check("Reception can check in the patient", checkIn.status === 200 && checkIn.data.appointment.status === "CHECKED_IN");

  const consultOther = await req("POST", `/api/appointments/${raoAppt.id}/consultation`, {
    cookie: doctor.cookie,
    body: { symptoms: "Test symptoms", diagnosis: "Test diagnosis", prescription: [] },
  });
  check("Doctor cannot consult on another doctor's appointment (403)", consultOther.status === 403, `got ${consultOther.status}`);

  const consult = await req("POST", `/api/appointments/${appointment.id}/consultation`, {
    cookie: doctor.cookie,
    body: {
      symptoms: "Fever 100F and sore throat for 2 days",
      diagnosis: "Acute pharyngitis",
      notes: "Throat congested, chest clear",
      advice: "Warm fluids, rest",
      vitals: { bp: "120/80", pulse: "84", temp: "100.1", spo2: "98", weight: "70" },
      prescription: [
        { medicine: "Paracetamol 500 mg", dosage: "1 tablet", frequency: "Thrice daily", duration: "3 days" },
      ],
    },
  });
  check("Doctor saves consultation (201)", consult.status === 201, JSON.stringify(consult.data));
  check("Saving consultation marks visit COMPLETED", consult.data?.appointment?.status === "COMPLETED");

  const afterConsult = await req("GET", `/api/appointments/${appointment.id}`, { cookie: admin.cookie });
  check(
    "Consultation is persisted with prescription",
    afterConsult.status === 200 &&
      afterConsult.data.appointment.status === "COMPLETED" &&
      afterConsult.data.appointment.consultation?.diagnosis === "Acute pharyngitis" &&
      JSON.parse(afterConsult.data.appointment.consultation.prescription).length === 1
  );

  const invalidTransition = await req("PATCH", `/api/appointments/${appointment.id}`, {
    cookie: reception.cookie,
    body: { status: "CONFIRMED" },
  });
  check("Invalid status transition is blocked (409)", invalidTransition.status === 409, `got ${invalidTransition.status}`);

  console.log("\n5. Admission & bed allocation (Steps 4-5)");
  const availableBeds = (await req("GET", "/api/beds?status=AVAILABLE", { cookie: reception.cookie })).data.beds;
  const bed1 = availableBeds[availableBeds.length - 1];
  const bed2 = availableBeds[availableBeds.length - 2];

  const admit = await req("POST", "/api/admissions", {
    cookie: reception.cookie,
    body: {
      patientId: testPatient.id,
      doctorId: mehta.id,
      department: mehta.department,
      bedId: bed1.id,
      reason: "Observation for persistent fever",
    },
  });
  const admission = admit.data?.admission;
  check("Reception can admit a patient with an available bed (201)", admit.status === 201, JSON.stringify(admit.data));

  const bedAfter = await req("GET", "/api/beds?status=OCCUPIED", { cookie: reception.cookie });
  check("Allocated bed changes to OCCUPIED", bedAfter.data.beds.some((b) => b.id === bed1.id));

  const bedConflict = await req("POST", "/api/admissions", {
    cookie: reception.cookie,
    body: {
      patientId: createPatient2.data.patient.id,
      doctorId: mehta.id,
      department: mehta.department,
      bedId: bed1.id,
      reason: "Attempt to reuse occupied bed",
    },
  });
  check("Occupied bed cannot be allocated to another patient (409)", bedConflict.status === 409, `got ${bedConflict.status}`);

  const patientConflict = await req("POST", "/api/admissions", {
    cookie: reception.cookie,
    body: {
      patientId: testPatient.id,
      doctorId: mehta.id,
      department: mehta.department,
      bedId: bed2.id,
      reason: "Second active admission for same patient",
    },
  });
  check("Same patient cannot have two active admissions (409)", patientConflict.status === 409, `got ${patientConflict.status}`);

  const nurseSetCleaning = await req("PATCH", `/api/beds/${bed2.id}`, {
    cookie: nurse.cookie,
    body: { status: "CLEANING" },
  });
  check("Nurse can set an available bed to CLEANING", nurseSetCleaning.status === 200 && nurseSetCleaning.data.bed.status === "CLEANING");
  const nurseSetBack = await req("PATCH", `/api/beds/${bed2.id}`, {
    cookie: nurse.cookie,
    body: { status: "AVAILABLE" },
  });
  check("Nurse can set bed back to AVAILABLE", nurseSetBack.status === 200 && nurseSetBack.data.bed.status === "AVAILABLE");
  const nurseEditRate = await req("PATCH", `/api/beds/${bed2.id}`, {
    cookie: nurse.cookie,
    body: { dailyRate: 1 },
  });
  check("Nurse cannot edit bed rate (403)", nurseEditRate.status === 403, `got ${nurseEditRate.status}`);

  const occupiedBedEdit = await req("PATCH", `/api/beds/${bed1.id}`, {
    cookie: admin.cookie,
    body: { status: "AVAILABLE" },
  });
  check("Occupied bed cannot be manually released (409)", occupiedBedEdit.status === 409, `got ${occupiedBedEdit.status}`);

  console.log("\n6. Billing (Step 6)");
  const receptionBill = await req("POST", "/api/bills", {
    cookie: reception.cookie,
    body: { patientId: testPatient.id, admissionId: admission.id },
  });
  check("Reception cannot create bills (403)", receptionBill.status === 403, `got ${receptionBill.status}`);

  const createBill = await req("POST", "/api/bills", {
    cookie: billing.cookie,
    body: { patientId: testPatient.id, admissionId: admission.id, discountPercent: 10, taxPercent: 5 },
  });
  let bill = createBill.data?.bill;
  check("Billing can create an IPD bill (201)", createBill.status === 201, JSON.stringify(createBill.data));
  check(
    "Room/bed charge is auto-added for the admission",
    bill?.items?.length === 1 && bill.items[0].category === "ROOM" && bill.items[0].unitPrice === bed1.dailyRate,
    JSON.stringify(bill?.items)
  );

  const duplicateBill = await req("POST", "/api/bills", {
    cookie: billing.cookie,
    body: { patientId: testPatient.id, admissionId: admission.id },
  });
  check("Duplicate bill for same admission is blocked (409)", duplicateBill.status === 409, `got ${duplicateBill.status}`);

  const addItem = await req("POST", `/api/bills/${bill.id}/items`, {
    cookie: billing.cookie,
    body: { category: "PROCEDURE", description: "Nebulisation therapy", quantity: 2, unitPrice: 750 },
  });
  bill = addItem.data?.bill;
  check("Billing can add a charge line (201)", addItem.status === 201 && bill.items.length === 2);

  const labWrong = await req("POST", `/api/bills/${bill.id}/items`, {
    cookie: lab.cookie,
    body: { category: "PROCEDURE", description: "Not allowed", quantity: 1, unitPrice: 100 },
  });
  check("Lab user can only add LAB charges (403)", labWrong.status === 403, `got ${labWrong.status}`);
  const labRight = await req("POST", `/api/bills/${bill.id}/items`, {
    cookie: lab.cookie,
    body: { category: "LAB", description: "CBC", quantity: 1, unitPrice: 400 },
  });
  bill = labRight.data?.bill;
  check("Lab user can add a LAB charge (201)", labRight.status === 201);

  // Verify totals independently
  const expectedSubtotal = round2(bill.items.reduce((s, i) => s + round2(i.quantity * i.unitPrice), 0));
  const expectedDiscount = round2((expectedSubtotal * 10) / 100);
  const expectedTax = round2(((expectedSubtotal - expectedDiscount) * 5) / 100);
  const expectedGrand = round2(expectedSubtotal - expectedDiscount + expectedTax);
  check(
    "Subtotal, discount, tax and grand total are calculated accurately",
    bill.subtotal === expectedSubtotal &&
      bill.discountAmount === expectedDiscount &&
      bill.taxAmount === expectedTax &&
      bill.grandTotal === expectedGrand,
    `got ${JSON.stringify({ subtotal: bill.subtotal, discount: bill.discountAmount, tax: bill.taxAmount, grand: bill.grandTotal })} expected ${JSON.stringify({ subtotal: expectedSubtotal, discount: expectedDiscount, tax: expectedTax, grand: expectedGrand })}`
  );

  const overPay = await req("POST", `/api/bills/${bill.id}/payments`, {
    cookie: billing.cookie,
    body: { amount: round2(bill.balance + 100), mode: "CASH" },
  });
  check("Payment above outstanding balance is rejected (422)", overPay.status === 422, `got ${overPay.status}`);

  const partialPay = await req("POST", `/api/bills/${bill.id}/payments`, {
    cookie: billing.cookie,
    body: { amount: 1000, mode: "UPI", reference: "UPI-TEST-001" },
  });
  bill = partialPay.data?.bill;
  check(
    "Partial payment updates paid amount, balance and status",
    partialPay.status === 201 &&
      bill.paidAmount === 1000 &&
      bill.balance === round2(bill.grandTotal - 1000) &&
      bill.status === "PARTIALLY_PAID"
  );

  console.log("\n7. Discharge rules (Steps 7-8)");
  const dischargeBase = {
    diagnosis: "Acute pharyngitis — resolved",
    summary: "Patient observed for fever, treated with antipyretics and supportive care. Stable at discharge.",
    advice: "Warm fluids, rest, review if fever persists.",
    followUpDate: "",
    followUpNotes: "",
  };

  const blockedDischarge = await req("POST", `/api/admissions/${admission.id}/discharge`, {
    cookie: reception.cookie,
    body: dischargeBase,
  });
  check(
    "Discharge with pending dues is blocked (409)",
    blockedDischarge.status === 409 && blockedDischarge.data?.details?.code === "OUTSTANDING_BALANCE",
    `${blockedDischarge.status} ${JSON.stringify(blockedDischarge.data)}`
  );

  const doctorOverride = await req("POST", `/api/admissions/${admission.id}/discharge`, {
    cookie: doctor.cookie,
    body: { ...dischargeBase, override: true, overrideReason: "Doctor trying override" },
  });
  check("Non-admin cannot override outstanding balance (403)", doctorOverride.status === 403, `got ${doctorOverride.status}`);

  const adminNoReason = await req("POST", `/api/admissions/${admission.id}/discharge`, {
    cookie: admin.cookie,
    body: { ...dischargeBase, override: true, overrideReason: "" },
  });
  check("Admin override without reason is rejected (422)", adminNoReason.status === 422, `got ${adminNoReason.status}`);

  const adminOverride = await req("POST", `/api/admissions/${admission.id}/discharge`, {
    cookie: admin.cookie,
    body: { ...dischargeBase, override: true, overrideReason: "Balance approved as charity write-off" },
  });
  check("Admin override with reason completes discharge (201)", adminOverride.status === 201, JSON.stringify(adminOverride.data));
  check("Override discharge is flagged on the discharge record", adminOverride.data?.discharge?.isOverride === true);

  const afterOverride = await req("GET", `/api/admissions/${admission.id}`, { cookie: admin.cookie });
  check(
    "Admission marked DISCHARGED and bed released to AVAILABLE",
    afterOverride.data.admission.status === "DISCHARGED" &&
      afterOverride.data.admission.bed.status === "AVAILABLE" &&
      afterOverride.data.admission.discharge?.isOverride === true
  );

  const auditLogs = await req("GET", "/api/audit-logs", { cookie: admin.cookie });
  check(
    "Admin override is recorded in the audit log",
    auditLogs.status === 200 &&
      auditLogs.data.logs.some(
        (l) => l.action === "DISCHARGE_OVERRIDE" && l.entityId === admission.id && (l.details || "").includes("charity write-off")
      )
  );
  const receptionAudit = await req("GET", "/api/audit-logs", { cookie: reception.cookie });
  check("Non-admin cannot read audit logs (403)", receptionAudit.status === 403, `got ${receptionAudit.status}`);

  console.log("\n8. Settle bill then discharge (normal path)");
  const ramesh = (await req("GET", "/api/patients?q=Ramesh", { cookie: reception.cookie })).data.patients.find(
    (p) => p.fullName === "Ramesh Kumar"
  );
  const admit2 = await req("POST", "/api/admissions", {
    cookie: reception.cookie,
    body: {
      patientId: ramesh.id,
      doctorId: rao.id,
      department: rao.department,
      bedId: bed2.id,
      reason: "Chest pain evaluation",
    },
  });
  check("Second patient admitted to newly available bed (201)", admit2.status === 201, JSON.stringify(admit2.data));
  const admission2 = admit2.data.admission;

  const bill2Res = await req("POST", "/api/bills", {
    cookie: billing.cookie,
    body: { patientId: ramesh.id, admissionId: admission2.id, discountPercent: 0, taxPercent: 0 },
  });
  let bill2 = bill2Res.data.bill;
  const addItem2 = await req("POST", `/api/bills/${bill2.id}/items`, {
    cookie: billing.cookie,
    body: { category: "CONSULTATION", description: "Cardiology consultation", quantity: 1, unitPrice: rao.consultationFee },
  });
  bill2 = addItem2.data.bill;
  check("Bill total updates after adding consultation", bill2.grandTotal === round2(bill2.items.reduce((s, i) => s + i.amount, 0)));

  const noBillDischargeCheck = await req("POST", "/api/admissions/not-a-real-id/discharge", {
    cookie: reception.cookie,
    body: dischargeBase,
  });
  check("Discharge on unknown admission returns 404", noBillDischargeCheck.status === 404, `got ${noBillDischargeCheck.status}`);

  const fullPay = await req("POST", `/api/bills/${bill2.id}/payments`, {
    cookie: billing.cookie,
    body: { amount: bill2.balance, mode: "CARD", reference: "CARD-TEST-002" },
  });
  bill2 = fullPay.data.bill;
  check("Full payment marks bill PAID with zero balance", fullPay.status === 201 && bill2.status === "PAID" && bill2.balance === 0);

  const dischargeOk = await req("POST", `/api/admissions/${admission2.id}/discharge`, {
    cookie: reception.cookie,
    body: dischargeBase,
  });
  check("Discharge succeeds once bill is settled (201)", dischargeOk.status === 201, JSON.stringify(dischargeOk.data));

  const afterOk = await req("GET", `/api/admissions/${admission2.id}`, { cookie: admin.cookie });
  check(
    "Admission is DISCHARGED and bed is AVAILABLE after normal discharge",
    afterOk.data.admission.status === "DISCHARGED" && afterOk.data.admission.bed.status === "AVAILABLE"
  );

  const repeatDischarge = await req("POST", `/api/admissions/${admission2.id}/discharge`, {
    cookie: reception.cookie,
    body: dischargeBase,
  });
  check("Second discharge on same admission is blocked (409)", repeatDischarge.status === 409, `got ${repeatDischarge.status}`);

  console.log("\n9. Dashboard, reports & role checks");
  const dashboard = await req("GET", "/api/dashboard", { cookie: admin.cookie });
  const cards = dashboard.data?.cards;
  check(
    "Dashboard returns all summary cards",
    dashboard.status === 200 &&
      typeof cards?.totalPatients === "number" &&
      typeof cards?.todayAppointments === "number" &&
      typeof cards?.occupiedBeds === "number" &&
      typeof cards?.availableBeds === "number" &&
      typeof cards?.activeAdmissions === "number" &&
      typeof cards?.pendingDues === "number"
  );

  const doctorDashboard = await req("GET", "/api/dashboard", { cookie: doctor.cookie });
  check(
    "Doctor dashboard only lists own appointments",
    doctorDashboard.status === 200 &&
      doctorDashboard.data.todayAppointments.every((a) => a.doctorId === doctor.user.doctorId)
  );

  const billPatchReception = await req("PATCH", `/api/bills/${bill2.id}`, {
    cookie: reception.cookie,
    body: { discountPercent: 5 },
  });
  check("Reception cannot edit bills (403)", billPatchReception.status === 403, `got ${billPatchReception.status}`);

  const doctorBook = await req("POST", "/api/appointments", {
    cookie: doctor.cookie,
    body: { patientId: testPatient.id, doctorId: mehta.id, scheduledAt: futureDate(2, "15:00"), reason: "Should fail" },
  });
  void futureDate;
  check("Doctor cannot book appointments (403)", doctorBook.status === 403, `got ${doctorBook.status}`);

  const labDashboard = await req("GET", "/api/dashboard", { cookie: lab.cookie });
  check("Lab user can view the dashboard", labDashboard.status === 200);

  const page = await req("GET", "/login");
  check("Login page renders (200)", page.status === 200);
  const dashPage = await req("GET", "/dashboard", { cookie: admin.cookie });
  check("Dashboard page renders for signed-in admin (200)", dashPage.status === 200);
  const patientsPage = await req("GET", "/patients", { cookie: admin.cookie });
  check("Patients page renders (200)", patientsPage.status === 200);

  const logout = await req("POST", "/api/auth/logout", { cookie: admin.cookie });
  check(
    "Logout succeeds and clears the session cookie",
    logout.status === 200 && logout.cookie === null,
    `status ${logout.status}, cookie ${logout.cookie}`
  );

  console.log(`\nResult: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("Smoke test crashed:", err);
  process.exit(1);
});
