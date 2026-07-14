'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { addFollowUp, getPatients, addPatient, updatePatient, updateFollowUp } from '@/lib/db';
import { formatPhone, isValidIndianPhone, todayISO } from '@/lib/utils';
import { Patient, FollowUpWithPatient } from '@/types';

interface Props {
  onClose: () => void;
  onDone: () => void;
  editFollowUp?: FollowUpWithPatient | null;
}

export function AddFollowUpModal({ onClose, onDone, editFollowUp }: Props) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [name, setName] = useState(editFollowUp?.patient.name ?? '');
  const [phone, setPhone] = useState(editFollowUp?.patient.phone ?? '');
  const [dueDate, setDueDate] = useState(editFollowUp?.dueDate ?? todayISO());
  const [scheduleTime, setScheduleTime] = useState((editFollowUp as any)?.scheduleTime ?? '');
  const [visitCount, setVisitCount] = useState(editFollowUp?.visitCount ? String(editFollowUp.visitCount) : '1');
  const [nextFollowUpDate, setNextFollowUpDate] = useState((editFollowUp as any)?.nextFollowUpDate ?? '');
  const [doctorFee, setDoctorFee] = useState(editFollowUp?.doctorFee ? String(editFollowUp.doctorFee) : '');
  const [medicineFee, setMedicineFee] = useState(editFollowUp?.medicineFee ? String(editFollowUp.medicineFee) : '0');
  const [problem, setProblem] = useState(editFollowUp?.problem ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [phoneError, setPhoneError] = useState('');

  useEffect(() => {
    getPatients().then(setPatients);
  }, []);

  const parsedDoctorFee = Number(doctorFee || 0);
  const parsedMedicineFee = Number(medicineFee || 0);
  const totalFee = parsedDoctorFee + parsedMedicineFee;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setPhoneError('');

    if (!name.trim()) {
      setError('Please enter the patient name.');
      return;
    }

    const formatted = formatPhone(phone);
    if (!formatted || !isValidIndianPhone(formatted)) {
      setPhoneError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    setLoading(true);
    try {
      let targetPatientId = '';
      const existing = patients.find((p) => p.phone === formatted);
      if (existing) {
        targetPatientId = existing.id;
        if (name.trim() !== existing.name) {
          await updatePatient(existing.id, { name: name.trim() });
        }
      } else {
        targetPatientId = await addPatient({
          name: name.trim(),
          phone: formatted,
          dob: null,
          doctorId: null,
        });
      }

      if (editFollowUp) {
        await updateFollowUp(editFollowUp.id, {
          patientId: targetPatientId,
          dueDate,
          visitCount: visitCount ? Number(visitCount) : null,
          problem: problem.trim() || null,
          doctorFee: doctorFee ? Number(doctorFee) : null,
          medicineFee: medicineFee ? Number(medicineFee) : null,
          totalFee,
          scheduleTime: scheduleTime || null,
          nextFollowUpDate: nextFollowUpDate || null,
        } as any);
      } else {
        await addFollowUp({
          patientId: targetPatientId,
          dueDate,
          type: 'Appointment',
          visitCount: visitCount ? Number(visitCount) : null,
          problem: problem.trim() || null,
          doctorFee: doctorFee ? Number(doctorFee) : null,
          medicineFee: medicineFee ? Number(medicineFee) : null,
          totalFee,
          repeatEvery: null,
          repeatUnit: null,
          scheduleTime: scheduleTime || null,
          nextFollowUpDate: nextFollowUpDate || null,
        } as any);

        if (nextFollowUpDate) {
          await addFollowUp({
            patientId: targetPatientId,
            dueDate: nextFollowUpDate,
            type: 'Follow-Up',
            visitCount: (visitCount ? Number(visitCount) : 0) + 1,
            problem: null,
            doctorFee: null,
            medicineFee: null,
            totalFee: null,
            repeatEvery: null,
            repeatUnit: null,
          });
        }
      }

      onDone();
    } catch (err: any) {
      setError(err?.message || 'Failed to save appointment. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in-up" style={{ animationDuration: '0.2s' }}>
      <div className="bg-white/95 backdrop-blur-md rounded-3xl shadow-2xl w-full max-w-lg border border-white/50 overflow-hidden flex flex-col" style={{ maxHeight: '90vh' }}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-gray-100 flex-shrink-0">
          <h2 className="text-lg font-bold text-gray-900">{editFollowUp ? 'Edit Appointment' : 'Add New Appointment'}</h2>
          <button onClick={onClose}><X className="w-5 h-5 text-gray-400" /></button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && <p className="text-sm text-red-600 bg-red-50 p-3 rounded-xl">{error}</p>}
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label">Patient Name *</label>
              <input required type="text" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Rahul Sharma" />
            </div>
            <div>
              <label className="label">Phone Number *</label>
              <input required type="tel" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9876543210" />
              {phoneError && <p className="text-xs text-red-600 mt-1">{phoneError}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label">Schedule Date *</label>
              <input required type="date" className="input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
            <div>
              <label className="label">Schedule Time</label>
              <input type="time" className="input" value={scheduleTime} onChange={(e) => setScheduleTime(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label">Number of Visits (for this issue)</label>
              <input type="number" min="1" className="input" value={visitCount} onChange={(e) => setVisitCount(e.target.value)} />
            </div>
            <div>
              <label className="label">Follow-Up Schedule Date</label>
              <input type="date" className="input" value={nextFollowUpDate} onChange={(e) => setNextFollowUpDate(e.target.value)} min={dueDate} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label">Doctor Fee (INR)</label>
              <input type="number" min="0" className="input" value={doctorFee} onChange={(e) => setDoctorFee(e.target.value)} placeholder="e.g. 500" />
            </div>
            <div>
              <label className="label">Medicine Fee (INR) *</label>
              <input required type="number" min="0" className="input" value={medicineFee} onChange={(e) => setMedicineFee(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="label">Total Fee</label>
            <div className="input bg-slate-50 text-slate-700 flex items-center font-semibold">₹{totalFee.toLocaleString()}</div>
          </div>

          <div>
            <label className="label">Problem & Medicine Note (optional)</label>
            <textarea className="input min-h-[88px]" value={problem} onChange={(e) => setProblem(e.target.value)} placeholder="Write details about patient issue, prescribed medicine, etc." />
          </div>

          <div className="flex gap-3 pt-4 border-t border-gray-100">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1">
              {loading ? 'Saving…' : editFollowUp ? 'Save Changes' : 'Save Appointment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
