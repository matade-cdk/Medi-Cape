'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Plus } from 'lucide-react';
import { getPatient, getFollowUps } from '@/lib/db';
import { Patient, FollowUp } from '@/types';
import { AddFollowUpModal } from '@/components/AddFollowUpModal';
import { format } from 'date-fns';

const STATUS_BADGE: Record<string, string> = {
  Pending: 'badge-pending', Sent: 'badge-sent', Waiting: 'badge-waiting',
  Rescheduled: 'badge-rescheduled', Cancelled: 'badge-cancelled',
};

export default function PatientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [showAddFU, setShowAddFU] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const [p, fus] = await Promise.all([getPatient(id), getFollowUps(id)]);
    setPatient(p); setFollowUps(fus); setLoading(false);
  };
  useEffect(() => { load(); }, [id]);

  if (loading) return <div className="p-10 text-center text-gray-400">Loading…</div>;
  if (!patient) return <div className="p-10 text-center text-gray-400">Patient not found.</div>;

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200 px-6 py-4 flex items-center gap-4">
        <Link href="/patients" className="text-gray-500 hover:text-gray-900"><ArrowLeft className="w-5 h-5" /></Link>
        <h1 className="text-lg font-bold text-gray-900 flex-1">{patient.name}</h1>
        <button onClick={() => setShowAddFU(true)} className="btn-primary"><Plus className="w-4 h-4" /> Add Follow-Up</button>
      </nav>
      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <div className="card space-y-2">
          <p className="text-sm text-gray-500">Phone: <span className="font-medium text-gray-900">{patient.phone}</span></p>
          {patient.dob && <p className="text-sm text-gray-500">DOB: <span className="font-medium text-gray-900">{patient.dob}</span></p>}
        </div>

        <section>
          <h2 className="text-base font-semibold text-gray-800 mb-3">Follow-Up History</h2>
          {followUps.length === 0 ? (
            <div className="card text-center py-8 text-gray-400">No follow-ups yet.</div>
          ) : (
            <div className="space-y-3">
              {followUps.map((fu) => (
                <div key={fu.id} className="card flex items-center gap-4">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900">{fu.type || 'Follow-up'}</p>
                    <p className="text-xs text-gray-500">Due: {format(new Date(fu.dueDate + 'T00:00:00'), 'dd MMM yyyy')}</p>
                    {fu.outcome && <p className="text-xs text-gray-500">Outcome: {fu.outcome}</p>}
                  </div>
                  <span className={STATUS_BADGE[fu.status] ?? 'badge'}>{fu.status}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
      {showAddFU && <AddFollowUpModal onClose={() => setShowAddFU(false)} onDone={async () => { setShowAddFU(false); await load(); }} />}
    </div>
  );
}
