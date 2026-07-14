'use client';

import { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, Clock, AlertTriangle, CalendarRange, CalendarDays, CalendarClock, Users } from 'lucide-react';
import { format, isWithinInterval, parseISO } from 'date-fns';
import { getFollowUps, getPatients, getDoctors, getClinicSettings, markFollowUpSent, deleteFollowUp } from '@/lib/db';
import { buildWhatsAppLink, todayISO, shouldResurface } from '@/lib/utils';
import { Patient, Doctor, ClinicSettings, FollowUpWithPatient } from '@/types';
import { FollowUpRow } from '@/components/FollowUpRow';
import { CantMakeItModal } from '@/components/CantMakeItModal';
import { AddFollowUpModal } from '@/components/AddFollowUpModal';
import { AppNav } from '@/components/AppNav';

type Period = 'today' | 'week' | 'month' | 'year';

const PERIODS: Array<{ key: Period; label: string; icon: typeof CalendarClock }> = [
  { key: 'today', label: 'Today', icon: CalendarClock },
  { key: 'week', label: 'Week', icon: CalendarRange },
  { key: 'month', label: 'Month', icon: CalendarDays },
  { key: 'year', label: 'Year', icon: CalendarCheck },
];

function getPeriodBounds(period: Period): { start: Date; end: Date } {
  const end = new Date();
  end.setHours(23, 59, 59, 999);

  if (period === 'today') {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return { start, end };
  }

  if (period === 'week') {
    const start = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
    start.setHours(0, 0, 0, 0);
    return { start, end };
  }

  if (period === 'month') {
    const start = new Date(Date.now() - 29 * 24 * 60 * 60 * 1000);
    start.setHours(0, 0, 0, 0);
    return { start, end };
  }

  const start = new Date(Date.now() - 364 * 24 * 60 * 60 * 1000);
  start.setHours(0, 0, 0, 0);
  return { start, end };
}

export default function DashboardPage() {
  const [followUps, setFollowUps] = useState<FollowUpWithPatient[]>([]);
  const [patientsCount, setPatientsCount] = useState(0);
  const [settings, setSettings] = useState<ClinicSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [editTarget, setEditTarget] = useState<FollowUpWithPatient | null>(null);
  const [cantMakeItTarget, setCantMakeItTarget] = useState<FollowUpWithPatient | null>(null);
  const [period, setPeriod] = useState<Period>('today');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const today = todayISO();

  const loadData = async () => {
    setLoading(true);
    const [allFollowUps, patients, doctors, clinicSettings] = await Promise.all([
      getFollowUps(),
      getPatients(),
      getDoctors(),
      getClinicSettings(),
    ]);

    setPatientsCount(patients.length);

    const patientMap = new Map<string, Patient>(patients.map((patient) => [patient.id, patient]));
    const doctorMap = new Map<string, Doctor>(doctors.map((doctor) => [doctor.id, doctor]));

    const enriched: FollowUpWithPatient[] = allFollowUps
      .filter((followUp) => followUp.status !== 'Cancelled' && followUp.type !== 'Appointment')
      .map((followUp) => {
        const patient = patientMap.get(followUp.patientId);
        if (!patient) return null;
        const doctor = patient.doctorId ? doctorMap.get(patient.doctorId) ?? null : null;
        const isOverdue = followUp.dueDate < today && followUp.status === 'Pending';
        const isWaitingResurface = followUp.status === 'Waiting' && shouldResurface(followUp.waitingSince);
        return { ...followUp, patient, doctor, isOverdue, isWaitingResurface };
      })
      .filter(Boolean) as FollowUpWithPatient[];

    setFollowUps(enriched);
    setSettings(clinicSettings);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedBounds = useMemo(() => getPeriodBounds(period), [period]);
  const periodFollowUps = useMemo(
    () => followUps.filter((followUp) => {
      if (followUp.status === 'Cancelled') return false;
      const date = parseISO(followUp.dueDate);
      const isDueInRange = isWithinInterval(date, selectedBounds);
      const isSentInRange = followUp.sentAt
        ? isWithinInterval(new Date(followUp.sentAt), selectedBounds)
        : false;
      const isWaitingInRange = followUp.waitingSince
        ? isWithinInterval(new Date(followUp.waitingSince), selectedBounds)
        : false;
      return isDueInRange || isSentInRange || isWaitingInRange;
    }),
    [followUps, selectedBounds]
  );

  const selectedPending = periodFollowUps.filter((followUp) => followUp.status === 'Pending');
  const selectedSent = periodFollowUps.filter((followUp) => followUp.status === 'Sent');
  const selectedWaiting = periodFollowUps.filter((followUp) => followUp.status === 'Waiting');
  const selectedOverdue = periodFollowUps.filter((followUp) => followUp.isOverdue);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleSendReminder = (followUp: FollowUpWithPatient) => {
    if (!settings) return;
    try {
      window.open(buildWhatsAppLink(followUp.patient, settings, followUp.doctor), '_blank');
    } catch (error: unknown) {
      showToast((error as Error).message, 'error');
    }
  };

  const handleMarkSent = async (id: string) => {
    try {
      await markFollowUpSent(id);
      showToast('Marked as sent ✓');
      await loadData();
    } catch {
      showToast('Failed to update. Please retry.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteFollowUp(id);
      showToast('Follow-up deleted ✓');
      await loadData();
    } catch {
      showToast('Failed to delete. Please retry.', 'error');
    }
  };

  const rangeLabel = PERIODS.find((item) => item.key === period)?.label ?? 'Today';

  return (
    <div className="min-h-screen bg-transparent">
      <AppNav title={settings?.clinicName ?? 'ClinicPulse'} subtitle={format(new Date(), 'EEEE, MMMM d, yyyy')} />

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-8">
        <section className="glass-panel p-4 sm:p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Dashboard Range</p>
            <h2 className="text-lg font-bold text-slate-800 mt-1">{rangeLabel} overview</h2>
            <p className="text-sm text-slate-500">Switch between today, week, month, and year to review the active appointment flow.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {PERIODS.map((item) => {
              const active = item.key === period;
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  onClick={() => setPeriod(item.key)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border transition-all ${active
                    ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                    : 'bg-white/70 text-slate-700 border-slate-200 hover:bg-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </section>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="animate-fade-in-up animate-stagger-1">
            <SummaryCard icon={<Users className="w-5 h-5 text-blue-600" />} label="Total Patients" count={patientsCount} color="blue" />
          </div>
          <div className="animate-fade-in-up animate-stagger-2">
            <SummaryCard icon={<CalendarCheck className="w-5 h-5 text-emerald-600" />} label="Follow-Ups Sent" count={selectedSent.length} color="emerald" />
          </div>
          <div className="animate-fade-in-up animate-stagger-3">
            <SummaryCard icon={<Clock className="w-5 h-5 text-indigo-600" />} label="Callbacks / Responses" count={selectedWaiting.length} color="indigo" />
          </div>
        </div>

        <section className="animate-fade-in-up animate-stagger-2">
          <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-emerald-500" />
            {rangeLabel} Follow-Ups
            <span className="ml-auto text-sm font-medium text-slate-500 bg-white/60 px-3 py-1 rounded-full shadow-sm">{periodFollowUps.length} total</span>
          </h2>

          {loading ? (
            <div className="card text-center py-10 text-slate-400">Loading…</div>
          ) : periodFollowUps.length === 0 ? (
            <div className="card text-center py-10 text-slate-400">🎉 No records found in this range.</div>
          ) : (
            <div className="space-y-3">
              {periodFollowUps
                .slice()
                .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
                .map((followUp) => (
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
          )}
        </section>

        {selectedOverdue.length > 0 && (
          <section>
            <h2 className="text-base font-semibold text-red-700 mb-3 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              Overdue ({selectedOverdue.length})
            </h2>
            <div className="space-y-3 border-l-4 border-red-400 pl-4">
              {selectedOverdue.map((followUp) => (
                <FollowUpRow
                  key={followUp.id}
                  followUp={followUp}
                  onSendReminder={() => handleSendReminder(followUp)}
                  onMarkSent={() => handleMarkSent(followUp.id)}
                  onCantMakeIt={() => setCantMakeItTarget(followUp)}
                  onEdit={() => setEditTarget(followUp)}
                  onDelete={() => handleDelete(followUp.id)}
                  isOverdue
                />
              ))}
            </div>
          </section>
        )}

        {selectedWaiting.length > 0 && (
          <section>
            <h2 className="text-base font-semibold text-indigo-700 mb-3 flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Waiting — Follow Up ({selectedWaiting.length})
            </h2>
            <div className="space-y-3 border-l-4 border-indigo-400 pl-4">
              {selectedWaiting.map((followUp) => (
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
          </section>
        )}
      </main>

      {cantMakeItTarget && (
        <CantMakeItModal
          followUp={cantMakeItTarget}
          onClose={() => setCantMakeItTarget(null)}
          onDone={async () => { setCantMakeItTarget(null); await loadData(); showToast('Updated ✓'); }}
        />
      )}

      {editTarget && (
        <AddFollowUpModal
          editFollowUp={editTarget}
          onClose={() => setEditTarget(null)}
          onDone={async () => { setEditTarget(null); await loadData(); showToast('Appointment updated ✓'); }}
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

function SummaryCard({ icon, label, count, color }: { icon: React.ReactNode; label: string; count: number; color: string }) {
  const colorMap: Record<string, string> = {
    emerald: 'from-emerald-500/10 to-teal-500/5 border-emerald-200/50',
    blue: 'from-blue-500/10 to-cyan-500/5 border-blue-200/50',
    indigo: 'from-indigo-500/10 to-violet-500/5 border-indigo-200/50',
    red: 'from-red-500/10 to-rose-500/5 border-red-200/50',
  };

  return (
    <div className={`glass-panel p-5 bg-gradient-to-br ${colorMap[color] ?? 'bg-white/50 border-slate-200/50'} hover:shadow-md transition-all hover:-translate-y-1`}>
      <div className="flex items-center gap-2 mb-3">
        {icon}
        <span className="text-xs font-semibold tracking-wide uppercase text-slate-500">{label}</span>
      </div>
      <p className="text-4xl font-bold text-slate-800 tracking-tight">{count}</p>
    </div>
  );
}
