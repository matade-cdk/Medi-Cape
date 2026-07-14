'use client';

import { useEffect, useMemo, useState } from 'react';
import { Search, Plus } from 'lucide-react';
import { isAfter, parseISO, startOfDay, isToday, isYesterday, format } from 'date-fns';
import { AddFollowUpModal } from '@/components/AddFollowUpModal';
import { CantMakeItModal } from '@/components/CantMakeItModal';
import { AppNav } from '@/components/AppNav';
import { FollowUpRow } from '@/components/FollowUpRow';
import { getClinicSettings, getFollowUps, getPatients, markFollowUpSent, deleteFollowUp } from '@/lib/db';
import { buildWhatsAppLink, todayISO } from '@/lib/utils';
import { FollowUpWithPatient, Patient } from '@/types';
import { ClinicSettings } from '@/types';

function formatDateHeader(dateStr: string): string {
  try {
    const date = parseISO(dateStr);
    if (isToday(date)) return 'Today';
    if (isYesterday(date)) return 'Yesterday';
    return format(date, 'd MMMM yyyy'); // e.g. "14 July 2026"
  } catch {
    return dateStr;
  }
}

export default function AppointmentsPage() {
  const [followUps, setFollowUps] = useState<FollowUpWithPatient[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [settings, setSettings] = useState<ClinicSettings | null>(null);
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editTarget, setEditTarget] = useState<FollowUpWithPatient | null>(null);
  const [cantMakeItTarget, setCantMakeItTarget] = useState<FollowUpWithPatient | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const [allFollowUps, allPatients, allClinicSettings] = await Promise.all([
      getFollowUps(),
      getPatients(),
      getClinicSettings(),
    ]);
    const patientMap = new Map(allPatients.map((patient) => [patient.id, patient]));

    const enriched = allFollowUps
      .filter((followUp) => followUp.status !== 'Cancelled' && followUp.type === 'Appointment')
      .map((followUp) => {
        const patient = patientMap.get(followUp.patientId);
        if (!patient) return null;
        return {
          ...followUp,
          patient,
          doctor: null,
          isOverdue: followUp.dueDate < todayISO() && followUp.status === 'Pending',
          isWaitingResurface: false,
        };
      })
      .filter(Boolean) as FollowUpWithPatient[];

    setFollowUps(enriched.sort((a, b) => b.createdAt - a.createdAt));
    setPatients(allPatients);
    setSettings(allClinicSettings);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const value = search.trim().toLowerCase();
    if (!value) return followUps;
    return followUps.filter((followUp) =>
      followUp.patient.name.toLowerCase().includes(value) ||
      followUp.patient.phone.includes(value)
    );
  }, [followUps, search]);

  const groupedAppointments = useMemo(() => {
    const groups: Record<string, FollowUpWithPatient[]> = {};
    filtered.forEach((fu) => {
      const dateKey = fu.dueDate;
      if (!groups[dateKey]) {
        groups[dateKey] = [];
      }
      groups[dateKey].push(fu);
    });
    return Object.keys(groups)
      .sort((a, b) => b.localeCompare(a))
      .map((dateKey) => ({
        dateKey,
        label: formatDateHeader(dateKey),
        items: groups[dateKey],
      }));
  }, [filtered]);

  const todayCount = followUps.filter((followUp) => followUp.dueDate === todayISO()).length;
  const upcomingWeekCount = followUps.filter((followUp) => {
    const due = parseISO(followUp.dueDate);
    const start = startOfDay(new Date());
    const end = new Date();
    end.setDate(end.getDate() + 7);
    return isAfter(due, start) && due <= end;
  }).length;
  const waitingCount = followUps.filter((followUp) => followUp.status === 'Waiting').length;

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleSendReminder = (followUp: FollowUpWithPatient) => {
    if (!settings) return;
    try {
      window.open(buildWhatsAppLink(followUp.patient, settings, null), '_blank');
    } catch (error: unknown) {
      showToast((error as Error).message, 'error');
    }
  };

  const handleMarkSent = async (id: string) => {
    try {
      await markFollowUpSent(id);
      await load();
      showToast('Marked as sent ✓');
    } catch {
      showToast('Failed to update. Please retry.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteFollowUp(id);
      showToast('Appointment deleted ✓');
      await load();
    } catch {
      showToast('Failed to delete. Please retry.', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-transparent">
      <AppNav
        title="Appointments"
        subtitle="Add new appointment data and review the latest records below."
      />

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-8">
        <div className="flex justify-between items-center">
          <span className="text-xs uppercase tracking-[0.2em] font-bold text-slate-400">Dashboard Metrics</span>
          <button onClick={() => setShowAdd(true)} className="btn-primary shadow-md">
            <Plus className="w-4 h-4 mr-1.5" /> Add Appointment
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Today</p>
            <p className="text-3xl font-bold text-slate-800 mt-2">{todayCount}</p>
            <p className="text-sm text-slate-500 mt-1">Appointments due today</p>
          </div>
          <div className="card">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Next 7 Days</p>
            <p className="text-3xl font-bold text-slate-800 mt-2">{upcomingWeekCount}</p>
            <p className="text-sm text-slate-500 mt-1">Upcoming follow-up flow</p>
          </div>
          <div className="card">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Waiting</p>
            <p className="text-3xl font-bold text-slate-800 mt-2">{waitingCount}</p>
            <p className="text-sm text-slate-500 mt-1">Pending call-back records</p>
          </div>
        </div>

        <section className="card space-y-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-800">Recent appointments</h2>
              <p className="text-sm text-slate-500">Showing the most recent appointment data grouped by date.</p>
            </div>
            <div className="relative w-full lg:w-96">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                className="input pl-9"
                placeholder="Search by patient name or phone number…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {loading ? (
            <div className="text-center py-10 text-slate-400">Loading…</div>
          ) : groupedAppointments.length === 0 ? (
            <div className="text-center py-10 text-slate-400">No appointments found.</div>
          ) : (
            <div className="space-y-6">
              {groupedAppointments.map((group) => (
                <div key={group.dateKey} className="space-y-2">
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider pl-1">
                    {group.label}
                  </div>
                  <div className="space-y-3">
                    {group.items.map((followUp) => (
                      <FollowUpRow
                        key={followUp.id}
                        followUp={followUp}
                        onSendReminder={() => handleSendReminder(followUp)}
                        onMarkSent={() => handleMarkSent(followUp.id)}
                        onCantMakeIt={() => setCantMakeItTarget(followUp)}
                        onEdit={() => setEditTarget(followUp)}
                        onDelete={() => handleDelete(followUp.id)}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {showAdd && (
        <AddFollowUpModal
          onClose={() => setShowAdd(false)}
          onDone={async () => { setShowAdd(false); await load(); }}
        />
      )}

      {editTarget && (
        <AddFollowUpModal
          editFollowUp={editTarget}
          onClose={() => setEditTarget(null)}
          onDone={async () => { setEditTarget(null); await load(); showToast('Appointment updated ✓'); }}
        />
      )}

      {cantMakeItTarget && (
        <CantMakeItModal
          followUp={cantMakeItTarget}
          onClose={() => setCantMakeItTarget(null)}
          onDone={async () => { setCantMakeItTarget(null); await load(); showToast('Updated ✓'); }}
        />
      )}

      {toast && (
        <div className={`fixed bottom-6 right-6 px-4 py-3 rounded-lg shadow-lg text-white text-sm font-medium z-50 transition-all ${toast.type === 'error' ? 'bg-red-600' : 'bg-emerald-600'}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}