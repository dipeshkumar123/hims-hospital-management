export type Patient = {
  id: string;
  uhid: string;
  fullName: string;
  dateOfBirth: string;
  gender: string;
  phone: string;
  email: string | null;
  address: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  bloodGroup: string | null;
  allergies: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PatientRef = {
  id: string;
  uhid: string;
  fullName: string;
  phone?: string;
  gender?: string;
  dateOfBirth?: string;
  bloodGroup?: string | null;
  allergies?: string | null;
};

export type DoctorRef = {
  id: string;
  name: string;
  department: string;
  speciality?: string;
};

export type Doctor = {
  id: string;
  userId: string | null;
  name: string;
  email: string | null;
  phone: string;
  department: string;
  speciality: string;
  availability: string;
  consultationFee: number;
  active: boolean;
  user?: { email: string } | null;
};

export type PrescriptionItem = {
  medicine: string;
  dosage: string;
  frequency: string;
  duration: string;
};

export type Vitals = {
  bp?: string;
  pulse?: string;
  temp?: string;
  spo2?: string;
  weight?: string;
};

export type Consultation = {
  id: string;
  appointmentId: string;
  patientId: string;
  doctorId: string;
  symptoms: string;
  diagnosis: string;
  notes: string | null;
  advice: string | null;
  prescription: string;
  vitals: string | null;
  createdAt: string;
  updatedAt: string;
  doctor?: DoctorRef;
  appointment?: { id: string; scheduledAt: string };
};

export type Appointment = {
  id: string;
  patientId: string;
  doctorId: string;
  department: string;
  scheduledAt: string;
  status: string;
  reason: string;
  notes: string | null;
  createdAt: string;
  patient: PatientRef;
  doctor: DoctorRef;
  consultation?: { id: string } | null;
};

export type AppointmentDetail = Omit<Appointment, "consultation"> & {
  consultation: Consultation | null;
  createdBy?: { name: string } | null;
};

export type WardBed = {
  id: string;
  wardId: string;
  bedNumber: string;
  roomNumber: string | null;
  type: string;
  dailyRate: number;
  status: string;
  ward?: { id: string; name: string; type: string };
  admissions?: { id: string; patient: { id: string; fullName: string; uhid: string } }[];
};

export type Ward = {
  id: string;
  name: string;
  type: string;
  floor: string | null;
  beds: WardBed[];
};

export type Bed = WardBed & { ward: { id: string; name: string; type: string } };

export type Discharge = {
  id: string;
  admissionId: string;
  dischargeAt: string;
  diagnosis: string;
  summary: string;
  advice: string | null;
  followUpDate: string | null;
  followUpNotes: string | null;
  finalStatus: string;
  isOverride: boolean;
  overrideReason: string | null;
  createdAt: string;
  createdBy?: { name: string } | null;
  overrideBy?: { name: string } | null;
};

export type Admission = {
  id: string;
  patientId: string;
  doctorId: string;
  bedId: string;
  department: string;
  reason: string;
  admittedAt: string;
  status: string;
  dischargedAt: string | null;
  createdAt: string;
  patient: PatientRef;
  doctor: DoctorRef;
  bed: Bed;
  discharge?: { id: string; dischargeAt: string; isOverride: boolean } | null;
};

export type BillItem = {
  id: string;
  billId: string;
  category: string;
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  createdAt?: string;
};

export type Payment = {
  id: string;
  billId: string;
  amount: number;
  mode: string;
  reference: string | null;
  paidAt: string;
  receivedBy?: { name: string } | null;
};

export type Bill = {
  id: string;
  billNumber: string;
  patientId: string;
  admissionId: string | null;
  status: string;
  discountPercent: number;
  taxPercent: number;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  grandTotal: number;
  paidAmount: number;
  balance: number;
  notes: string | null;
  createdAt: string;
  updatedAt?: string;
  patient?: PatientRef;
  admission?: {
    id: string;
    status: string;
    admittedAt?: string;
    dischargedAt?: string | null;
    bed?: { bedNumber: string; ward: { name: string } };
    doctor?: { name: string };
  } | null;
  items?: BillItem[];
  payments?: Payment[];
  createdBy?: { name: string } | null;
  _count?: { items: number };
};

export type AdmissionDetail = Omit<Admission, "discharge"> & {
  discharge: Discharge | null;
  bills: Bill[];
  createdBy?: { name: string } | null;
};

export type PatientDetail = Patient & {
  appointments: Appointment[];
  admissions: Admission[];
  bills: Bill[];
  consultations: Consultation[];
};

export type DashboardData = {
  cards: {
    totalPatients: number;
    todayAppointments: number;
    activeAdmissions: number;
    occupiedBeds: number;
    availableBeds: number;
    totalBeds: number;
    pendingDues: number;
    pendingBills: number;
    todayCollections: number;
  };
  bedCounts: Record<string, number>;
  todayAppointments: Appointment[];
  activeAdmissions: {
    id: string;
    patient: PatientRef;
    doctor: { name: string };
    bed: { bedNumber: string; ward: { name: string } };
    admittedAt: string;
  }[];
  wards: { id: string; name: string; type: string; total: number; occupied: number; available: number }[];
  recentPatients: { id: string; uhid: string; fullName: string; gender: string; createdAt: string }[];
};

export type AuditLog = {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  details: string | null;
  createdAt: string;
  user?: { name: string; role: string } | null;
};
