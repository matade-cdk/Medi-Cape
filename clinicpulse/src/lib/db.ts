import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  getDoc,
  setDoc,
  query,
  where,
} from 'firebase/firestore';
import { db } from './firebase';
import { Patient, Doctor, FollowUp, ClinicSettings, FollowUpStatus, FollowUpOutcome } from '@/types';
import { DEFAULT_MESSAGE_TEMPLATE, computeNextDueDate } from './utils';

// ─── PATIENTS ────────────────────────────────────────────────────────────────

export async function getPatients(): Promise<Patient[]> {
  const snap = await getDocs(
    query(collection(db, 'patients'), where('archived', '==', false))
  );
  const patients = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Patient));
  // Sort client-side — avoids composite index requirement
  return patients.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getPatient(id: string): Promise<Patient | null> {
  const snap = await getDoc(doc(db, 'patients', id));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Patient) : null;
}

export async function addPatient(data: Omit<Patient, 'id' | 'createdAt' | 'archived'>): Promise<string> {
  const ref = await addDoc(collection(db, 'patients'), {
    ...data,
    archived: false,
    createdAt: Date.now(),
  });
  return ref.id;
}

export async function updatePatient(id: string, data: Partial<Omit<Patient, 'id'>>): Promise<void> {
  await updateDoc(doc(db, 'patients', id), data as Record<string, unknown>);
}

export async function archivePatient(id: string): Promise<void> {
  await updateDoc(doc(db, 'patients', id), { archived: true });
}

// ─── DOCTORS ─────────────────────────────────────────────────────────────────

export async function getDoctors(): Promise<Doctor[]> {
  const snap = await getDocs(collection(db, 'doctors'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Doctor));
}

export async function addDoctor(data: Omit<Doctor, 'id'>): Promise<string> {
  const ref = await addDoc(collection(db, 'doctors'), data);
  return ref.id;
}

export async function updateDoctor(id: string, data: Partial<Omit<Doctor, 'id'>>): Promise<void> {
  await updateDoc(doc(db, 'doctors', id), data as Record<string, unknown>);
}

export async function deleteDoctor(id: string): Promise<void> {
  // Unassign patients referencing this doctor first
  const patients = await getDocs(
    query(collection(db, 'patients'), where('doctorId', '==', id))
  );
  await Promise.all(patients.docs.map((p) => updateDoc(p.ref, { doctorId: null })));
  await deleteDoc(doc(db, 'doctors', id));
}

// ─── FOLLOW-UPS ──────────────────────────────────────────────────────────────

export async function getFollowUps(patientId?: string): Promise<FollowUp[]> {
  const q = patientId
    ? query(collection(db, 'followups'), where('patientId', '==', patientId))
    : query(collection(db, 'followups'));
  const snap = await getDocs(q);
  const followUps = snap.docs.map((d) => ({ id: d.id, ...d.data() } as FollowUp));
  // Sort client-side — avoids composite index requirement
  if (patientId) {
    return followUps.sort((a, b) => b.dueDate.localeCompare(a.dueDate));
  }
  return followUps.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export async function addFollowUp(data: Omit<FollowUp, 'id' | 'createdAt' | 'sentAt' | 'waitingSince' | 'outcome' | 'status'>): Promise<string> {
  const ref = await addDoc(collection(db, 'followups'), {
    ...data,
    status: 'Pending' as FollowUpStatus,
    outcome: null,
    sentAt: null,
    waitingSince: null,
    createdAt: Date.now(),
  });
  return ref.id;
}

export async function markFollowUpSent(id: string): Promise<void> {
  const snap = await getDoc(doc(db, 'followups', id));
  if (!snap.exists()) return;
  const fu = snap.data() as FollowUp;
  if (fu.status === 'Sent') return; // idempotent
  await updateDoc(doc(db, 'followups', id), {
    status: 'Sent',
    sentAt: Date.now(),
  });
}

export async function markFollowUpOutcome(id: string, outcome: FollowUpOutcome): Promise<void> {
  const snap = await getDoc(doc(db, 'followups', id));
  if (!snap.exists()) return;
  const fu = snap.data() as FollowUp;
  await updateDoc(doc(db, 'followups', id), { outcome });

  // If Came + has repeat interval, create next follow-up automatically
  if (outcome === 'Came' && fu.repeatEvery && fu.repeatUnit) {
    const nextDue = computeNextDueDate(fu.dueDate, fu.repeatEvery, fu.repeatUnit);
    await addFollowUp({
      patientId: fu.patientId,
      dueDate: nextDue,
      type: fu.type,
      repeatEvery: fu.repeatEvery,
      repeatUnit: fu.repeatUnit,
      visitCount: null,
      problem: null,
      doctorFee: null,
      medicineFee: null,
      totalFee: null,
    });
  }
}

export async function rescheduleFollowUp(id: string, newDate: string): Promise<void> {
  await updateDoc(doc(db, 'followups', id), {
    dueDate: newDate,
    status: 'Rescheduled',
    outcome: null,
    sentAt: null,
    waitingSince: null,
  });
}

export async function setFollowUpWaiting(id: string): Promise<void> {
  await updateDoc(doc(db, 'followups', id), {
    status: 'Waiting',
    waitingSince: Date.now(),
  });
}

export async function cancelFollowUp(id: string): Promise<void> {
  await updateDoc(doc(db, 'followups', id), {
    status: 'Cancelled',
    outcome: 'Declined',
  });
}

export async function deleteFollowUp(id: string): Promise<void> {
  await deleteDoc(doc(db, 'followups', id));
}

export async function updateFollowUp(id: string, data: Partial<FollowUp>): Promise<void> {
  await updateDoc(doc(db, 'followups', id), data as Record<string, unknown>);
}

// ─── SETTINGS ────────────────────────────────────────────────────────────────

const SETTINGS_DOC = doc(db, 'settings', 'clinic');

export async function getClinicSettings(): Promise<ClinicSettings> {
  const snap = await getDoc(SETTINGS_DOC);
  if (snap.exists()) return snap.data() as ClinicSettings;
  // Return defaults if not yet configured
  return {
    clinicName: 'My Clinic',
    address: '',
    phone: '',
    messageTemplate: DEFAULT_MESSAGE_TEMPLATE,
  };
}

export async function saveClinicSettings(data: ClinicSettings): Promise<void> {
  await setDoc(SETTINGS_DOC, data);
}
