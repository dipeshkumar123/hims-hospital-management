import { z } from "zod";
import {
  APPOINTMENT_STATUSES,
  BILL_CATEGORIES,
  BLOOD_GROUPS,
  DEPARTMENTS,
  GENDERS,
  MANUAL_BED_STATUSES,
  PAYMENT_MODES,
  WARD_TYPES,
} from "./constants";

const phone = z
  .string()
  .trim()
  .regex(/^[0-9+\-\s()]{7,16}$/, "Enter a valid phone number (7-16 digits)");

const optionalEmail = z
  .string()
  .trim()
  .regex(/^\S+@\S+\.\S+$/, "Enter a valid email address")
  .optional()
  .or(z.literal(""));

const dateString = z
  .string()
  .min(1, "Date is required")
  .refine((v) => !Number.isNaN(new Date(v).getTime()), "Enter a valid date");

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^\S+@\S+\.\S+$/, "Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const patientSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(100),
  dateOfBirth: dateString.refine(
    (v) => new Date(v).getTime() <= Date.now(),
    "Date of birth cannot be in the future"
  ),
  gender: z.enum(GENDERS, { error: "Select a gender" }),
  phone,
  email: optionalEmail,
  address: z.string().trim().min(5, "Address is required").max(300),
  emergencyContactName: z.string().trim().min(2, "Emergency contact name is required").max(100),
  emergencyContactPhone: phone,
  bloodGroup: z.enum(BLOOD_GROUPS).optional().or(z.literal("")),
  allergies: z.string().trim().max(300).optional().or(z.literal("")),
});

export const doctorSchema = z.object({
  name: z.string().trim().min(2, "Doctor name is required").max(100),
  department: z.enum(DEPARTMENTS, { error: "Select a department" }),
  speciality: z.string().trim().min(2, "Speciality is required").max(100),
  phone,
  email: optionalEmail,
  availability: z.string().trim().min(2, "Availability is required").max(200),
  consultationFee: z.number().min(0, "Fee cannot be negative").max(100000, "Fee is too high"),
  active: z.boolean().optional(),
});

export const appointmentCreateSchema = z.object({
  patientId: z.string().min(1, "Select a patient"),
  doctorId: z.string().min(1, "Select a doctor"),
  scheduledAt: dateString,
  reason: z.string().trim().min(2, "Reason for visit is required").max(300),
});

export const appointmentUpdateSchema = z.object({
  status: z.enum(APPOINTMENT_STATUSES).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const prescriptionItemSchema = z.object({
  medicine: z.string().trim().min(1, "Medicine name is required").max(120),
  dosage: z.string().trim().min(1, "Dosage is required").max(80),
  frequency: z.string().trim().min(1, "Frequency is required").max(80),
  duration: z.string().trim().min(1, "Duration is required").max(80),
});

export const consultationSchema = z.object({
  symptoms: z.string().trim().min(2, "Symptoms are required").max(1000),
  diagnosis: z.string().trim().min(2, "Diagnosis is required").max(1000),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  advice: z.string().trim().max(1000).optional().or(z.literal("")),
  vitals: z
    .object({
      bp: z.string().trim().max(20).optional(),
      pulse: z.string().trim().max(10).optional(),
      temp: z.string().trim().max(10).optional(),
      spo2: z.string().trim().max(10).optional(),
      weight: z.string().trim().max(10).optional(),
    })
    .optional(),
  prescription: z.array(prescriptionItemSchema).max(20).default([]),
});

export const wardSchema = z.object({
  name: z.string().trim().min(2, "Ward name is required").max(80),
  type: z.enum(WARD_TYPES, { error: "Select a ward type" }),
  floor: z.string().trim().max(40).optional().or(z.literal("")),
});

export const bedSchema = z.object({
  wardId: z.string().min(1, "Select a ward"),
  bedNumber: z.string().trim().min(1, "Bed number is required").max(20),
  roomNumber: z.string().trim().max(20).optional().or(z.literal("")),
  type: z.enum(WARD_TYPES, { error: "Select a bed type" }),
  dailyRate: z.number().min(0, "Rate cannot be negative").max(100000, "Rate is too high"),
});

export const bedUpdateSchema = z.object({
  status: z.enum(MANUAL_BED_STATUSES).optional(),
  bedNumber: z.string().trim().min(1).max(20).optional(),
  roomNumber: z.string().trim().max(20).optional().or(z.literal("")),
  type: z.enum(WARD_TYPES).optional(),
  dailyRate: z.number().min(0).max(100000).optional(),
});

export const admissionSchema = z.object({
  patientId: z.string().min(1, "Select a patient"),
  doctorId: z.string().min(1, "Select a doctor"),
  department: z.enum(DEPARTMENTS, { error: "Select a department" }),
  bedId: z.string().min(1, "Select an available bed"),
  reason: z.string().trim().min(2, "Reason for admission is required").max(500),
  admittedAt: dateString.optional(),
});

export const dischargeSchema = z.object({
  dischargeAt: dateString.optional(),
  diagnosis: z.string().trim().min(2, "Discharge diagnosis is required").max(1000),
  summary: z.string().trim().min(10, "Discharge summary must be at least 10 characters").max(3000),
  advice: z.string().trim().max(1000).optional().or(z.literal("")),
  followUpDate: dateString.optional().or(z.literal("")),
  followUpNotes: z.string().trim().max(500).optional().or(z.literal("")),
  override: z.boolean().optional(),
  overrideReason: z.string().trim().max(500).optional().or(z.literal("")),
});

export const billCreateSchema = z.object({
  patientId: z.string().min(1, "Select a patient"),
  admissionId: z.string().optional().or(z.literal("")),
  discountPercent: z.number().min(0, "Discount cannot be negative").max(100, "Discount cannot exceed 100%").default(0),
  taxPercent: z.number().min(0, "Tax cannot be negative").max(100, "Tax cannot exceed 100%").default(0),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const billUpdateSchema = z.object({
  discountPercent: z.number().min(0).max(100).optional(),
  taxPercent: z.number().min(0).max(100).optional(),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const billItemSchema = z.object({
  category: z.enum(BILL_CATEGORIES, { error: "Select a charge category" }),
  description: z.string().trim().min(2, "Description is required").max(200),
  quantity: z.number().positive("Quantity must be greater than 0").max(1000, "Quantity is too large"),
  unitPrice: z.number().min(0, "Unit price cannot be negative").max(10000000, "Unit price is too large"),
});

export const paymentSchema = z.object({
  amount: z.number().positive("Amount must be greater than 0").max(10000000, "Amount is too large"),
  mode: z.enum(PAYMENT_MODES, { error: "Select a payment mode" }),
  reference: z.string().trim().max(100).optional().or(z.literal("")),
  paidAt: dateString.optional(),
});
