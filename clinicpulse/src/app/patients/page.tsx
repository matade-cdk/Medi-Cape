'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus, Search } from 'lucide-react';
import { getPatients } from '@/lib/db';
import { Patient } from '@/types';
import { AddPatientModal } from '@/components/AddPatientModal';

export default function PatientsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => { setLoading(true); setPatients(await getPatients()); setLoading(false); };
  useEffect(() => { load(); }, []);

  const filtered = patients.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()) || p.phone.includes(search)
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200 px-6 py-4 flex items-center gap-4">
        <Link href="/" className="text-gray-500 hover:text-gray-900"><ArrowLeft className="w-5 h-5" /></Link>
        <h1 className="text-lg font-bold text-gray-900 flex-1">All Patients</h1>
        <button onClick={() => setShowAdd(true)} className="btn-primary"><Plus className="w-4 h-4" /> Add Patient</button>
      </nav>
      <main className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
          <input className="input pl-9" placeholder="Search by name or phone…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {loading ? <p className="text-center text-gray-400 py-10">Loading…</p> : (
          <div className="space-y-3">
            {filtered.map((p) => (
              <Link key={p.id} href={`/patients/${p.id}`} className="card flex items-center gap-4 hover:border-emerald-300 transition-colors cursor-pointer">
                <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700 font-bold text-sm flex-shrink-0">
                  {p.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-900">{p.name}</p>
                  <p className="text-xs text-gray-500">{p.phone}</p>
                </div>
              </Link>
            ))}
            {filtered.length === 0 && <p className="text-center text-gray-400 py-10">No patients found.</p>}
          </div>
        )}
      </main>
      {showAdd && <AddPatientModal onClose={() => setShowAdd(false)} onDone={async () => { setShowAdd(false); await load(); }} />}
    </div>
  );
}
