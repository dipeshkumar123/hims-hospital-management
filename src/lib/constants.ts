export const ROLES = ["ADMIN", "RECEPTION", "DOCTOR", "NURSE", "BILLING", "LAB"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Admin",
  RECEPTION: "Reception",
  DOCTOR: "Doctor",
  NURSE: "Nurse",
  BILLING: "Billing",
  LAB: "Lab",
};

export const DEPARTMENTS = [
  "General Medicine",
  "Cardiology",
  "Orthopaedics",
  "Paediatrics",
  "Gynaecology",
  "Neurology",
  "Dermatology",
  "ENT",
  "General Surgery",
] as const;

export const GENDERS = ["MALE", "FEMALE", "OTHER"] as const;

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

export const APPOINTMENT_STATUSES = [
  "BOOKED",
  "CONFIRMED",
  "CHECKED_IN",
  "COMPLETED",
  "CANCELLED",
] as const;

export const BED_STATUSES = ["AVAILABLE", "OCCUPIED", "CLEANING", "MAINTENANCE"] as const;

export const MANUAL_BED_STATUSES = ["AVAILABLE", "CLEANING", "MAINTENANCE"] as const;

export const WARD_TYPES = [
  "GENERAL",
  "SEMI_PRIVATE",
  "PRIVATE",
  "ICU",
  "MATERNITY",
  "PEDIATRIC",
] as const;

export const BILL_CATEGORIES = [
  "CONSULTATION",
  "ROOM",
  "PROCEDURE",
  "LAB",
  "PHARMACY",
  "OTHER",
] as const;

export const PAYMENT_MODES = ["CASH", "CARD", "UPI", "BANK_TRANSFER", "INSURANCE"] as const;

export const PAYMENT_STATUSES = ["UNPAID", "PARTIALLY_PAID", "PAID"] as const;

export const ADMISSION_STATUSES = ["ADMITTED", "DISCHARGED"] as const;

export const STATUS_LABELS: Record<string, string> = {
  BOOKED: "Booked",
  CONFIRMED: "Confirmed",
  CHECKED_IN: "Checked In",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  AVAILABLE: "Available",
  OCCUPIED: "Occupied",
  CLEANING: "Cleaning",
  MAINTENANCE: "Maintenance",
  ADMITTED: "Admitted",
  DISCHARGED: "Discharged",
  UNPAID: "Unpaid",
  PARTIALLY_PAID: "Partially Paid",
  PAID: "Paid",
  CONSULTATION: "Consultation",
  ROOM: "Room / Bed",
  PROCEDURE: "Procedure",
  LAB: "Lab",
  PHARMACY: "Pharmacy",
  OTHER: "Other",
  CASH: "Cash",
  CARD: "Card",
  UPI: "UPI",
  BANK_TRANSFER: "Bank Transfer",
  INSURANCE: "Insurance",
  MALE: "Male",
  FEMALE: "Female",
  GENERAL: "General",
  SEMI_PRIVATE: "Semi Private",
  PRIVATE: "Private",
  ICU: "ICU",
  MATERNITY: "Maternity",
  PEDIATRIC: "Paediatric",
};

export function label(value: string | null | undefined): string {
  if (!value) return "—";
  return STATUS_LABELS[value] ?? value;
}
