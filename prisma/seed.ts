/**
 * HIMS demo seed script.
 * All data is fictional and for evaluation only.
 * Run with: npm run db:seed  (or npm run db:reset to recreate the database first)
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { computeTotals, round2 } from "../src/lib/money";

const prisma = new PrismaClient();

const now = new Date();
function at(dayOffset: number, hour: number, minute = 0): Date {
  const d = new Date(now);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d;
}

type SeedItem = { category: string; description: string; quantity: number; unitPrice: number };
type SeedPayment = {
  amount: number;
  mode: string;
  reference?: string;
  paidAt?: Date;
  receivedById?: string;
};

async function createBill(opts: {
  billNumber: string;
  patientId: string;
  admissionId?: string;
  items: SeedItem[];
  discountPercent?: number;
  taxPercent?: number;
  payments?: SeedPayment[];
  notes?: string;
  createdById?: string;
  createdAt?: Date;
}) {
  const items = opts.items.map((item) => ({
    ...item,
    amount: round2(item.quantity * item.unitPrice),
  }));
  const paid = (opts.payments ?? []).reduce((sum, p) => sum + p.amount, 0);
  const totals = computeTotals(items, opts.discountPercent ?? 0, opts.taxPercent ?? 0, paid);

  return prisma.bill.create({
    data: {
      billNumber: opts.billNumber,
      patientId: opts.patientId,
      admissionId: opts.admissionId ?? null,
      discountPercent: opts.discountPercent ?? 0,
      taxPercent: opts.taxPercent ?? 0,
      notes: opts.notes ?? null,
      createdById: opts.createdById ?? null,
      createdAt: opts.createdAt ?? now,
      ...totals,
      items: { create: items },
      payments: {
        create: (opts.payments ?? []).map((p) => ({
          amount: p.amount,
          mode: p.mode,
          reference: p.reference ?? null,
          paidAt: p.paidAt ?? now,
          receivedById: p.receivedById ?? null,
        })),
      },
    },
  });
}

async function main() {
  console.log("Clearing existing data...");
  await prisma.auditLog.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.billItem.deleteMany();
  await prisma.bill.deleteMany();
  await prisma.discharge.deleteMany();
  await prisma.admission.deleteMany();
  await prisma.consultation.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.bed.deleteMany();
  await prisma.ward.deleteMany();
  await prisma.doctor.deleteMany();
  await prisma.patient.deleteMany();
  await prisma.user.deleteMany();
  await prisma.counter.deleteMany();

  console.log("Creating demo users...");
  const passwordHash = await bcrypt.hash("Demo@1234", 10);

  const admin = await prisma.user.create({
    data: { name: "Anita Sharma", email: "admin@hims.demo", passwordHash, role: "ADMIN" },
  });
  const reception = await prisma.user.create({
    data: { name: "Riya Verma", email: "reception@hims.demo", passwordHash, role: "RECEPTION" },
  });
  const doctorUser = await prisma.user.create({
    data: { name: "Dr. Arjun Mehta", email: "doctor@hims.demo", passwordHash, role: "DOCTOR" },
  });
  const nurse = await prisma.user.create({
    data: { name: "Sister Mary Thomas", email: "nurse@hims.demo", passwordHash, role: "NURSE" },
  });
  const billing = await prisma.user.create({
    data: { name: "Vikram Singh", email: "billing@hims.demo", passwordHash, role: "BILLING" },
  });
  const lab = await prisma.user.create({
    data: { name: "Neha Gupta", email: "lab@hims.demo", passwordHash, role: "LAB" },
  });

  console.log("Creating doctors...");
  const drMehta = await prisma.doctor.create({
    data: {
      userId: doctorUser.id,
      name: "Dr. Arjun Mehta",
      email: "arjun.mehta@hims.demo",
      phone: "9820011001",
      department: "General Medicine",
      speciality: "Consultant Physician",
      availability: "Mon–Sat, 09:00 AM – 5:00 PM",
      consultationFee: 600,
    },
  });
  const drRao = await prisma.doctor.create({
    data: {
      name: "Dr. Kavita Rao",
      email: "kavita.rao@hims.demo",
      phone: "9820011002",
      department: "Cardiology",
      speciality: "Consultant Cardiologist",
      availability: "Mon–Fri, 10:00 AM – 4:00 PM",
      consultationFee: 1200,
    },
  });
  const drSharma = await prisma.doctor.create({
    data: {
      name: "Dr. Rohit Sharma",
      email: "rohit.sharma@hims.demo",
      phone: "9820011003",
      department: "Orthopaedics",
      speciality: "Orthopaedic Surgeon",
      availability: "Mon, Wed, Fri, 09:00 AM – 2:00 PM",
      consultationFee: 900,
    },
  });
  const drIyer = await prisma.doctor.create({
    data: {
      name: "Dr. Sneha Iyer",
      email: "sneha.iyer@hims.demo",
      phone: "9820011004",
      department: "Paediatrics",
      speciality: "Paediatrician",
      availability: "Mon–Sat, 09:00 AM – 1:00 PM",
      consultationFee: 700,
    },
  });
  const drKhan = await prisma.doctor.create({
    data: {
      name: "Dr. Farhan Khan",
      email: "farhan.khan@hims.demo",
      phone: "9820011005",
      department: "Neurology",
      speciality: "Consultant Neurologist",
      availability: "Tue, Thu, Sat, 11:00 AM – 5:00 PM",
      consultationFee: 1500,
    },
  });
  const drNair = await prisma.doctor.create({
    data: {
      name: "Dr. Meera Nair",
      email: "meera.nair@hims.demo",
      phone: "9820011006",
      department: "Gynaecology",
      speciality: "Obstetrician & Gynaecologist",
      availability: "Mon–Sat, 10:00 AM – 4:00 PM",
      consultationFee: 1000,
    },
  });

  console.log("Creating wards and beds...");
  const generalWard = await prisma.ward.create({
    data: { name: "General Ward A", type: "GENERAL", floor: "Ground Floor" },
  });
  const privateWard = await prisma.ward.create({
    data: { name: "Private Rooms", type: "PRIVATE", floor: "2nd Floor" },
  });
  const icuWard = await prisma.ward.create({
    data: { name: "ICU", type: "ICU", floor: "1st Floor" },
  });
  const maternityWard = await prisma.ward.create({
    data: { name: "Maternity Ward", type: "MATERNITY", floor: "2nd Floor" },
  });
  const paediatricWard = await prisma.ward.create({
    data: { name: "Paediatric Ward", type: "PEDIATRIC", floor: "1st Floor" },
  });

  const bedData: { wardId: string; bedNumber: string; roomNumber: string; type: string; dailyRate: number; status?: string }[] = [];

  for (let i = 1; i <= 8; i++) {
    bedData.push({
      wardId: generalWard.id,
      bedNumber: `A-10${i}`,
      roomNumber: `10${Math.ceil(i / 2)}`,
      type: "GENERAL",
      dailyRate: 1500,
      status: i === 5 ? "CLEANING" : "AVAILABLE",
    });
  }
  for (let i = 1; i <= 4; i++) {
    bedData.push({
      wardId: privateWard.id,
      bedNumber: `P-20${i}`,
      roomNumber: `20${i}`,
      type: "PRIVATE",
      dailyRate: 4500,
    });
  }
  for (let i = 1; i <= 6; i++) {
    bedData.push({
      wardId: icuWard.id,
      bedNumber: `ICU-0${i}`,
      roomNumber: `ICU-${Math.ceil(i / 2)}`,
      type: "ICU",
      dailyRate: 8000,
    });
  }
  for (let i = 1; i <= 4; i++) {
    bedData.push({
      wardId: maternityWard.id,
      bedNumber: `M-30${i}`,
      roomNumber: `30${Math.ceil(i / 2)}`,
      type: "MATERNITY",
      dailyRate: 3000,
    });
  }
  for (let i = 1; i <= 4; i++) {
    bedData.push({
      wardId: paediatricWard.id,
      bedNumber: `PED-0${i}`,
      roomNumber: `40${Math.ceil(i / 2)}`,
      type: "PEDIATRIC",
      dailyRate: 2000,
      status: i === 4 ? "MAINTENANCE" : "AVAILABLE",
    });
  }

  const beds: Record<string, { id: string }> = {};
  for (const bed of bedData) {
    const created = await prisma.bed.create({ data: bed });
    beds[bed.bedNumber] = created;
  }

  console.log("Creating patients...");
  const patientSeed = [
    ["Ramesh Kumar", "1968-04-12", "MALE", "9820012345", "12 MG Road, Pune 411001", "Sunita Kumar", "9820012346", "B+", "Penicillin"],
    ["Priya Deshmukh", "1992-09-23", "FEMALE", "9820023456", "45 FC Road, Pune 411005", "Amit Deshmukh", "9820023457", "O+", null],
    ["Suresh Patil", "1958-01-30", "MALE", "9820034567", "78 Shivaji Nagar, Pune 411005", "Kavita Patil", "9820034568", "A+", null],
    ["Ananya Sharma", "1998-06-15", "FEMALE", "9820045678", "22 Koregaon Park, Pune 411001", "Rajesh Sharma", "9820045679", "AB+", "Sulfa drugs"],
    ["Mohammed Irfan", "1975-11-08", "MALE", "9820056789", "9 Camp Road, Pune 411001", "Ayesha Irfan", "9820056790", "B-", null],
    ["Lakshmi Menon", "1985-03-19", "FEMALE", "9820067890", "31 Baner Road, Pune 411045", "Suresh Menon", "9820067891", "O-", null],
    ["Arjun Reddy", "2016-08-05", "MALE", "9820078901", "15 Kothrud, Pune 411038", "Deepa Reddy", "9820078902", "A-", null],
    ["Neha Kulkarni", "1994-12-02", "FEMALE", "9820089012", "67 Aundh Road, Pune 411007", "Prakash Kulkarni", "9820089013", "B+", null],
    ["Vikram Joshi", "1970-07-27", "MALE", "9820090123", "4 Hadapsar, Pune 411028", "Meena Joshi", "9820090124", "O+", null],
    ["Fatima Sheikh", "1962-02-14", "FEMALE", "9820101234", "18 Kondhwa, Pune 411048", "Imran Sheikh", "9820101235", "A+", "Aspirin"],
    ["Karan Malhotra", "2001-10-10", "MALE", "9820112345", "90 Viman Nagar, Pune 411014", "Ritu Malhotra", "9820112346", "AB-", null],
    ["Sunita Agarwal", "1988-05-21", "FEMALE", "9820123456", "12 Wakad, Pune 411057", "Manoj Agarwal", "9820123457", "B+", null],
  ] as const;

  const patients: { id: string; uhid: string }[] = [];
  for (let i = 0; i < patientSeed.length; i++) {
    const [fullName, dob, gender, phone, address, ecName, ecPhone, bloodGroup, allergies] = patientSeed[i];
    const created = await prisma.patient.create({
      data: {
        uhid: `UHID-2026-${String(i + 1).padStart(4, "0")}`,
        fullName,
        dateOfBirth: new Date(`${dob}T00:00:00`),
        gender,
        phone,
        address,
        emergencyContactName: ecName,
        emergencyContactPhone: ecPhone,
        bloodGroup,
        allergies,
        createdAt: at(-(30 - i), 10),
      },
    });
    patients.push(created);
  }

  console.log("Creating appointments and consultations...");
  const appointmentData: {
    patientId: string;
    doctorId: string;
    department: string;
    scheduledAt: Date;
    status: string;
    reason: string;
    createdById: string;
  }[] = [
    // Today
    { patientId: patients[0].id, doctorId: drMehta.id, department: drMehta.department, scheduledAt: at(0, 9, 0), status: "CHECKED_IN", reason: "Fever and cough for 3 days", createdById: reception.id },
    { patientId: patients[5].id, doctorId: drMehta.id, department: drMehta.department, scheduledAt: at(0, 10, 0), status: "CONFIRMED", reason: "Follow-up for hypertension", createdById: reception.id },
    { patientId: patients[8].id, doctorId: drMehta.id, department: drMehta.department, scheduledAt: at(0, 11, 30), status: "BOOKED", reason: "Routine health check-up", createdById: reception.id },
    { patientId: patients[10].id, doctorId: drMehta.id, department: drMehta.department, scheduledAt: at(0, 15, 0), status: "BOOKED", reason: "Skin rash on forearm", createdById: reception.id },
    { patientId: patients[11].id, doctorId: drRao.id, department: drRao.department, scheduledAt: at(0, 10, 30), status: "CONFIRMED", reason: "Palpitations for 2 weeks", createdById: reception.id },
    { patientId: patients[6].id, doctorId: drIyer.id, department: drIyer.department, scheduledAt: at(0, 9, 30), status: "BOOKED", reason: "Cold and mild fever", createdById: reception.id },
    { patientId: patients[9].id, doctorId: drSharma.id, department: drSharma.department, scheduledAt: at(0, 11, 0), status: "CHECKED_IN", reason: "Knee pain while walking", createdById: reception.id },
    { patientId: patients[3].id, doctorId: drNair.id, department: drNair.department, scheduledAt: at(0, 12, 0), status: "BOOKED", reason: "Antenatal check-up", createdById: reception.id },
    // Yesterday (completed with consultations)
    { patientId: patients[1].id, doctorId: drMehta.id, department: drMehta.department, scheduledAt: at(-1, 10, 0), status: "COMPLETED", reason: "Acute gastritis", createdById: reception.id },
    { patientId: patients[8].id, doctorId: drRao.id, department: drRao.department, scheduledAt: at(-1, 11, 0), status: "COMPLETED", reason: "Hypertension review", createdById: reception.id },
    { patientId: patients[10].id, doctorId: drMehta.id, department: drMehta.department, scheduledAt: at(-1, 15, 0), status: "CANCELLED", reason: "Rescheduled by patient", createdById: reception.id },
    // Two days ago (completed)
    { patientId: patients[6].id, doctorId: drIyer.id, department: drIyer.department, scheduledAt: at(-2, 10, 0), status: "COMPLETED", reason: "Viral fever", createdById: reception.id },
    // Upcoming
    { patientId: patients[1].id, doctorId: drMehta.id, department: drMehta.department, scheduledAt: at(1, 9, 30), status: "BOOKED", reason: "Gastritis follow-up", createdById: reception.id },
    { patientId: patients[11].id, doctorId: drNair.id, department: drNair.department, scheduledAt: at(1, 11, 0), status: "BOOKED", reason: "Routine gynaecology consultation", createdById: reception.id },
    { patientId: patients[9].id, doctorId: drSharma.id, department: drSharma.department, scheduledAt: at(2, 10, 0), status: "BOOKED", reason: "Knee pain follow-up", createdById: reception.id },
  ];

  const appointments = [];
  for (const data of appointmentData) {
    appointments.push(await prisma.appointment.create({ data }));
  }

  // Consultations for completed visits
  const completedGastritis = appointments[8];
  await prisma.consultation.create({
    data: {
      appointmentId: completedGastritis.id,
      patientId: completedGastritis.patientId,
      doctorId: completedGastritis.doctorId,
      symptoms: "Epigastric pain, nausea and bloating for 2 days after eating outside food.",
      diagnosis: "Acute gastritis",
      notes: "No red flags. Abdomen soft, non-tender.",
      advice: "Eat bland small meals. Avoid spicy food, NSAIDs and alcohol for 1 week.",
      vitals: JSON.stringify({ bp: "118/76", pulse: "82", temp: "98.4", spo2: "98", weight: "64" }),
      prescription: JSON.stringify([
        { medicine: "Pantoprazole 40 mg", dosage: "1 tablet", frequency: "Once daily before breakfast", duration: "5 days" },
        { medicine: "Domperidone 10 mg", dosage: "1 tablet", frequency: "Thrice daily after meals", duration: "3 days" },
      ]),
      createdAt: at(-1, 10, 25),
    },
  });

  const completedHypertension = appointments[9];
  await prisma.consultation.create({
    data: {
      appointmentId: completedHypertension.id,
      patientId: completedHypertension.patientId,
      doctorId: completedHypertension.doctorId,
      symptoms: "Routine hypertension review. No chest pain or breathlessness.",
      diagnosis: "Essential hypertension — controlled",
      notes: "BP 132/84. Continue current medication.",
      advice: "Low salt diet, 30 minutes brisk walk daily, monitor BP twice a week.",
      vitals: JSON.stringify({ bp: "132/84", pulse: "74", temp: "98.6", spo2: "99", weight: "78" }),
      prescription: JSON.stringify([
        { medicine: "Telmisartan 40 mg", dosage: "1 tablet", frequency: "Once daily in the morning", duration: "30 days" },
      ]),
      createdAt: at(-1, 11, 20),
    },
  });

  const completedViralFever = appointments[11];
  await prisma.consultation.create({
    data: {
      appointmentId: completedViralFever.id,
      patientId: completedViralFever.patientId,
      doctorId: completedViralFever.doctorId,
      symptoms: "Fever up to 101°F, runny nose and sore throat for 2 days.",
      diagnosis: "Viral upper respiratory tract infection",
      notes: "Throat mildly congested. Chest clear.",
      advice: "Plenty of fluids and rest. Return if fever lasts more than 3 days.",
      vitals: JSON.stringify({ bp: "100/66", pulse: "96", temp: "100.2", spo2: "98", weight: "24" }),
      prescription: JSON.stringify([
        { medicine: "Paracetamol syrup 250 mg/5 ml", dosage: "5 ml", frequency: "Thrice daily after food", duration: "3 days" },
        { medicine: "Saline nasal drops", dosage: "2 drops", frequency: "Twice daily", duration: "5 days" },
      ]),
      createdAt: at(-2, 10, 20),
    },
  });

  console.log("Creating admissions, bills, payments and discharges...");

  // Admission 1: active, partially paid bill
  await prisma.bed.update({ where: { id: beds["A-101"].id }, data: { status: "OCCUPIED" } });
  const admission1 = await prisma.admission.create({
    data: {
      patientId: patients[2].id,
      doctorId: drMehta.id,
      bedId: beds["A-101"].id,
      department: "General Medicine",
      reason: "Community-acquired pneumonia",
      admittedAt: at(-2, 10, 30),
      status: "ADMITTED",
      createdById: reception.id,
    },
  });
  const bill1 = await createBill({
    billNumber: "BILL-2026-0001",
    patientId: patients[2].id,
    admissionId: admission1.id,
    createdById: billing.id,
    createdAt: at(-2, 11, 0),
    discountPercent: 5,
    taxPercent: 5,
    items: [
      { category: "ROOM", description: "Room charges — General Ward A / Bed A-101 (2 days)", quantity: 2, unitPrice: 1500 },
      { category: "CONSULTATION", description: "Physician consultation — Dr. Arjun Mehta", quantity: 1, unitPrice: 600 },
      { category: "LAB", description: "CBC + Chest X-ray", quantity: 1, unitPrice: 800 },
      { category: "PHARMACY", description: "IV antibiotics and nebulisation", quantity: 1, unitPrice: 450 },
    ],
    payments: [
      { amount: 2000, mode: "UPI", reference: "UPI-8841203", paidAt: at(-1, 16, 0), receivedById: billing.id },
    ],
    notes: "Insurance claim pending. Patient paid advance.",
  });

  // Admission 2: active ICU, unpaid bill
  await prisma.bed.update({ where: { id: beds["ICU-01"].id }, data: { status: "OCCUPIED" } });
  const admission2 = await prisma.admission.create({
    data: {
      patientId: patients[4].id,
      doctorId: drRao.id,
      bedId: beds["ICU-01"].id,
      department: "Cardiology",
      reason: "Acute coronary syndrome",
      admittedAt: at(-1, 18, 0),
      status: "ADMITTED",
      createdById: doctorUser.id,
    },
  });
  const bill2 = await createBill({
    billNumber: "BILL-2026-0002",
    patientId: patients[4].id,
    admissionId: admission2.id,
    createdById: billing.id,
    createdAt: at(-1, 19, 0),
    taxPercent: 5,
    items: [
      { category: "ROOM", description: "Room charges — ICU / Bed ICU-01 (1 day)", quantity: 1, unitPrice: 8000 },
      { category: "PROCEDURE", description: "Coronary angiography", quantity: 1, unitPrice: 5000 },
      { category: "PHARMACY", description: "Cardiac medication", quantity: 1, unitPrice: 1200 },
    ],
  });

  // Admission 3: active maternity, unpaid bill
  await prisma.bed.update({ where: { id: beds["M-301"].id }, data: { status: "OCCUPIED" } });
  const admission3 = await prisma.admission.create({
    data: {
      patientId: patients[7].id,
      doctorId: drNair.id,
      bedId: beds["M-301"].id,
      department: "Gynaecology",
      reason: "Observation for threatened preterm labour",
      admittedAt: at(0, 8, 0),
      status: "ADMITTED",
      createdById: reception.id,
    },
  });
  const bill3 = await createBill({
    billNumber: "BILL-2026-0003",
    patientId: patients[7].id,
    admissionId: admission3.id,
    createdById: billing.id,
    createdAt: at(0, 9, 0),
    items: [
      { category: "ROOM", description: "Room charges — Maternity Ward / Bed M-301 (1 day)", quantity: 1, unitPrice: 3000 },
      { category: "CONSULTATION", description: "Gynaecologist consultation — Dr. Meera Nair", quantity: 1, unitPrice: 1000 },
    ],
  });

  // Admission 4: discharged, fully paid
  const admission4 = await prisma.admission.create({
    data: {
      patientId: patients[1].id,
      doctorId: drMehta.id,
      bedId: beds["A-102"].id,
      department: "General Medicine",
      reason: "Acute gastroenteritis with dehydration",
      admittedAt: at(-10, 14, 0),
      status: "DISCHARGED",
      dischargedAt: at(-7, 11, 0),
      createdById: reception.id,
    },
  });
  const bill4 = await createBill({
    billNumber: "BILL-2026-0004",
    patientId: patients[1].id,
    admissionId: admission4.id,
    createdById: billing.id,
    createdAt: at(-10, 15, 0),
    items: [
      { category: "ROOM", description: "Room charges — General Ward A / Bed A-102 (3 days)", quantity: 3, unitPrice: 1500 },
      { category: "CONSULTATION", description: "Physician consultation — Dr. Arjun Mehta", quantity: 1, unitPrice: 600 },
      { category: "LAB", description: "Serum electrolytes and CBC", quantity: 1, unitPrice: 500 },
    ],
    payments: [
      { amount: 5600, mode: "CASH", reference: "RCPT-2201", paidAt: at(-7, 10, 30), receivedById: billing.id },
    ],
  });
  await prisma.discharge.create({
    data: {
      admissionId: admission4.id,
      dischargeAt: at(-7, 11, 0),
      diagnosis: "Acute gastroenteritis with dehydration — resolved",
      summary:
        "Patient admitted with vomiting and loose motions for 2 days. Treated with IV fluids, antiemetics and oral rehydration. Tolerating oral diet well at discharge. Vitals stable.",
      advice: "Oral rehydration solution after each loose stool. Soft bland diet for 3 days. Avoid outside food.",
      followUpDate: at(-1, 10, 0),
      followUpNotes: "Review in General Medicine OPD if symptoms return.",
      finalStatus: "DISCHARGED",
      isOverride: false,
      createdById: drMehta.userId,
      createdAt: at(-7, 11, 0),
    },
  });

  // Admission 5: discharged with Admin override (audited)
  const admission5 = await prisma.admission.create({
    data: {
      patientId: patients[9].id,
      doctorId: drSharma.id,
      bedId: beds["A-103"].id,
      department: "Orthopaedics",
      reason: "Closed fracture of right wrist — cast applied",
      admittedAt: at(-6, 16, 0),
      status: "DISCHARGED",
      dischargedAt: at(-5, 12, 0),
      createdById: reception.id,
    },
  });
  const bill5 = await createBill({
    billNumber: "BILL-2026-0005",
    patientId: patients[9].id,
    admissionId: admission5.id,
    createdById: billing.id,
    createdAt: at(-6, 17, 0),
    items: [
      { category: "ROOM", description: "Room charges — General Ward A / Bed A-103 (1 day)", quantity: 1, unitPrice: 1500 },
      { category: "PROCEDURE", description: "Plaster cast application", quantity: 1, unitPrice: 1200 },
      { category: "PHARMACY", description: "Analgesics and calcium supplements", quantity: 1, unitPrice: 300 },
    ],
    payments: [
      { amount: 2000, mode: "CASH", reference: "RCPT-2215", paidAt: at(-5, 11, 0), receivedById: billing.id },
    ],
  });
  await prisma.discharge.create({
    data: {
      admissionId: admission5.id,
      dischargeAt: at(-5, 12, 0),
      diagnosis: "Closed fracture of right distal radius — cast in place",
      summary:
        "Patient admitted for closed reduction and plaster cast application. Post-procedure X-ray satisfactory. Pain controlled with oral analgesics.",
      advice: "Keep the cast dry. Avoid lifting weight with the right hand. Physiotherapy after cast removal.",
      followUpDate: at(9, 10, 0),
      followUpNotes: "Orthopaedics OPD for cast review and X-ray.",
      finalStatus: "DISCHARGED",
      isOverride: true,
      overrideReason: "Balance of Rs. 1000 approved as charity write-off by Admin.",
      overrideById: admin.id,
      createdById: drSharma.userId ?? admin.id,
      createdAt: at(-5, 12, 0),
    },
  });

  // OPD bills
  await createBill({
    billNumber: "BILL-2026-0006",
    patientId: patients[1].id,
    createdById: billing.id,
    createdAt: at(-1, 10, 40),
    items: [
      { category: "CONSULTATION", description: "Physician consultation — Dr. Arjun Mehta", quantity: 1, unitPrice: 600 },
      { category: "PHARMACY", description: "Pantoprazole and Domperidone", quantity: 1, unitPrice: 250 },
    ],
    payments: [{ amount: 850, mode: "UPI", reference: "UPI-8845571", paidAt: at(-1, 10, 45), receivedById: billing.id }],
  });
  await createBill({
    billNumber: "BILL-2026-0007",
    patientId: patients[8].id,
    createdById: billing.id,
    createdAt: at(-1, 11, 30),
    items: [
      { category: "CONSULTATION", description: "Cardiology consultation — Dr. Kavita Rao", quantity: 1, unitPrice: 1200 },
      { category: "LAB", description: "Lipid profile", quantity: 1, unitPrice: 700 },
    ],
  });
  await createBill({
    billNumber: "BILL-2026-0008",
    patientId: patients[6].id,
    createdById: billing.id,
    createdAt: at(-2, 10, 30),
    items: [
      { category: "CONSULTATION", description: "Paediatric consultation — Dr. Sneha Iyer", quantity: 1, unitPrice: 700 },
      { category: "PHARMACY", description: "Paracetamol syrup and saline drops", quantity: 1, unitPrice: 180 },
    ],
    payments: [{ amount: 880, mode: "CASH", reference: "RCPT-2198", paidAt: at(-2, 10, 35), receivedById: billing.id }],
  });

  // Counters so new records continue after the seeded ones
  await prisma.counter.createMany({
    data: [
      { key: "uhid-2026", value: 12 },
      { key: "bill-2026", value: 8 },
    ],
  });

  // A few audit entries so the audit page is not empty on first login
  await prisma.auditLog.createMany({
    data: [
      { userId: reception.id, action: "ADMISSION_CREATED", entity: "Admission", entityId: admission1.id, details: JSON.stringify({ uhid: patients[2].uhid, bed: "General Ward A / A-101" }), createdAt: at(-2, 10, 30) },
      { userId: billing.id, action: "BILL_CREATED", entity: "Bill", entityId: bill1.id, details: JSON.stringify({ billNumber: "BILL-2026-0001", uhid: patients[2].uhid }), createdAt: at(-2, 11, 0) },
      { userId: billing.id, action: "PAYMENT_RECORDED", entity: "Bill", entityId: bill1.id, details: JSON.stringify({ billNumber: "BILL-2026-0001", amount: 2000, mode: "UPI" }), createdAt: at(-1, 16, 0) },
      { userId: drMehta.userId, action: "DISCHARGE_COMPLETED", entity: "Admission", entityId: admission4.id, details: JSON.stringify({ uhid: patients[1].uhid, bed: "General Ward A / A-102", outstandingBalance: 0 }), createdAt: at(-7, 11, 0) },
      { userId: admin.id, action: "DISCHARGE_OVERRIDE", entity: "Admission", entityId: admission5.id, details: JSON.stringify({ uhid: patients[9].uhid, bed: "General Ward A / A-103", outstandingBalance: 1000, overrideReason: "Balance of Rs. 1000 approved as charity write-off by Admin." }), createdAt: at(-5, 12, 0) },
    ],
  });

  // Keep references used for readability
  void bill2;
  void bill3;
  void bill4;
  void bill5;
  void drKhan;
  void nurse;
  void lab;

  console.log("Seed complete.");
  console.log("Demo accounts (password for all: Demo@1234):");
  console.log("  admin@hims.demo / reception@hims.demo / doctor@hims.demo / nurse@hims.demo / billing@hims.demo / lab@hims.demo");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
