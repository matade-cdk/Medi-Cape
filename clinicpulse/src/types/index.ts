// Firestore data types matching the PRD §11 Data Model

export interface Patient {
  id: string;
  name: string;
  phone: string; // E.164, e.g. "+919876543210"
  dob: string | null;
  doctorId: string | null;
  createdAt: number; // Unix ms timestamp
  archived: boolean;
}

export interface Doctor {
  id: string;
  name: string;
  specialization: string;
}

export type FollowUpStatus =
  | 'Pending'
  | 'Sent'
  | 'Waiting'
  | 'Rescheduled'
  | 'Cancelled';

export type FollowUpOutcome = 'Came' | 'NoShow' | 'Declined' | null;

export type RepeatUnit = 'days' | 'weeks' | 'months';

export interface FollowUp {
  id: string;
  patientId: string;
  dueDate: string; // ISO date YYYY-MM-DD
  type: string;
  visitCount: number | null;
  problem: string | null;
  doctorFee: number | null;
  medicineFee: number | null;
  totalFee: number | null;
  status: FollowUpStatus;
  outcome: FollowUpOutcome;
  repeatEvery: number | null;
  repeatUnit: RepeatUnit | null;
  sentAt: number | null; // Unix ms
  waitingSince: number | null; // Unix ms
  createdAt: number;
}

export interface ClinicSettings {
  clinicName: string;
  address: string;
  phone: string; // E.164
  messageTemplate: string;
}

// FollowUp with computed fields for UI use
export interface FollowUpWithPatient extends FollowUp {
  patient: Patient;
  doctor: Doctor | null;
  isOverdue: boolean; // derived: dueDate < today && status === 'Pending'
  isWaitingResurface: boolean; // derived: status === 'Waiting' && waitingSince 7+ days ago
}
