'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { addPatient } from '@/lib/db';
import { getDoctors } from '@/lib/db';
import { formatPhone, isValidIndianPhone } from '@/lib/utils';
import { Doctor } from '@/types';
import { useEffect } from 'react';

interface Props { onClose: () => void; onDone: () => void; }

export function AddPatientModal({ onClose, onDone }: Props) {
  const [name, setName] = useState('');
  const [rawPhone, setRawPhone] = useState('');
  const [dob, setDob] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [phoneError, setPhoneError] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { getDoctors().then(setDoctors); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); setPhoneError('');

    const formatted = formatPhone(rawPhone);
    if (!formatted || !isValidIndianPhone(formatted)) {
      setPhoneError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    setLoading(true);
    try {
      await addPatient({
        name: name.trim(),
        phone: formatted,
        dob: dob || null,
        doctorId: doctorId || null,
      });
      onDone();
    } catch {
      setError('Failed to add patient. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in-up" style={{ animationDuration: '0.2s' }}>
      <div className="bg-white/95 backdrop-blur-md rounded-3xl shadow-2xl w-full max-w-md border border-white/50 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-gray-100">
          <h2 className="text-base font-semibold text-gray-900">Add New Patient</h2>
          <button onClick={onClose}><X className="w-5 h-5 text-gray-400" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div>
            <label className="label">Full Name *</label>
            <input required className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Rahul Sharma" />
          </div>
          <div>
            <label className="label">Phone Number *</label>
            <input required type="tel" className="input" value={rawPhone} onChange={(e) => setRawPhone(e.target.value)} placeholder="9876543210" />
            {phoneError && <p className="text-xs text-red-600 mt-1">{phoneError}</p>}
            <p className="text-xs text-gray-400 mt-1">10-digit Indian number (country code auto-added)</p>
          </div>
          <div>
            <label className="label">Date of Birth</label>
            <input type="date" className="input" value={dob} onChange={(e) => setDob(e.target.value)} />
          </div>
          <div>
            <label className="label">Assigned Doctor</label>
            <select className="input" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
              <option value="">Unassigned</option>
              {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1">
              {loading ? 'Saving…' : 'Add Patient'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
