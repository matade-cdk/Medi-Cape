'use client';

import { useEffect, useMemo, useState } from 'react';
import { AppNav } from '@/components/AppNav';
import { getPatients, getFollowUps } from '@/lib/db';
import { Patient, FollowUp } from '@/types';
import { format, parseISO, eachDayOfInterval, endOfMonth, startOfMonth } from 'date-fns';
import { Users, Wallet, Download, Calendar, BarChart2 } from 'lucide-react';

type PeriodKey = 'week' | 'month' | 'year';

function getPatientGrowthData(patients: Patient[], period: PeriodKey) {
  const now = new Date();
  const points: { label: string; count: number }[] = [];

  if (period === 'week') {
    // Last 7 days
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(now.getDate() - i);
      d.setHours(0, 0, 0, 0);
      const nextDay = new Date(d);
      nextDay.setDate(d.getDate() + 1);

      const count = patients.filter(p => p.createdAt >= d.getTime() && p.createdAt < nextDay.getTime()).length;
      points.push({
        label: format(d, 'eee'), // e.g. "Mon"
        count
      });
    }
  } else if (period === 'month') {
    // Last 30 days
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(now.getDate() - i);
      d.setHours(0, 0, 0, 0);
      const nextDay = new Date(d);
      nextDay.setDate(d.getDate() + 1);

      const count = patients.filter(p => p.createdAt >= d.getTime() && p.createdAt < nextDay.getTime()).length;
      points.push({
        label: format(d, 'd MMM'), // e.g. "14 Jul"
        count
      });
    }
  } else {
    // Last 12 months
    for (let i = 11; i >= 0; i--) {
      const d = new Date();
      d.setMonth(now.getMonth() - i);
      const start = new Date(d.getFullYear(), d.getMonth(), 1);
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 1);

      const count = patients.filter(p => p.createdAt >= start.getTime() && p.createdAt < end.getTime()).length;
      points.push({
        label: format(start, 'MMM'), // e.g. "Jan"
        count
      });
    }
  }

  return points;
}

export default function AnalyticsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  
  // Widget states
  const [patientPeriod, setPatientPeriod] = useState<PeriodKey>('week');
  const [feePeriod, setFeePeriod] = useState<PeriodKey>('week');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));

  // Excel download state
  const startOfMon = new Date();
  startOfMon.setDate(1);
  const [fromDate, setFromDate] = useState(startOfMon.toISOString().slice(0, 10));
  const [toDate, setToDate] = useState(new Date().toISOString().slice(0, 10));
  const [selectAll, setSelectAll] = useState(false);

  const load = async () => {
    const [p, f] = await Promise.all([getPatients(), getFollowUps()]);
    setPatients(p);
    setFollowUps(f);
  };

  useEffect(() => {
    load();
  }, []);

  // Compute patient growth points
  const patientGrowth = useMemo(() => {
    return getPatientGrowthData(patients, patientPeriod);
  }, [patients, patientPeriod]);

  const maxPatientCount = useMemo(() => {
    return Math.max(...patientGrowth.map(p => p.count), 1);
  }, [patientGrowth]);

  // Filter followups for Fee Breakdown based on feePeriod
  const filteredFeeFollowUps = useMemo(() => {
    const now = new Date();
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    if (feePeriod === 'week') {
      start.setDate(now.getDate() - 6);
    } else if (feePeriod === 'month') {
      start.setDate(now.getDate() - 29);
    } else {
      start.setDate(now.getDate() - 364);
    }

    return followUps.filter((fu) => {
      if (fu.status === 'Cancelled') return false;
      const date = new Date(`${fu.dueDate}T00:00:00`);
      return date >= start && date <= now;
    });
  }, [followUps, feePeriod]);

  // Compute fees breakdown (Doctor Fee vs Medicine Fee)
  const feeBreakdown = useMemo(() => {
    let docTotal = 0;
    let medTotal = 0;

    filteredFeeFollowUps.forEach((fu) => {
      docTotal += fu.doctorFee ?? 0;
      medTotal += fu.medicineFee ?? 0;
    });

    const grandTotal = docTotal + medTotal;
    const docPercent = grandTotal ? Math.round((docTotal / grandTotal) * 100) : 0;
    const medPercent = grandTotal ? Math.round((medTotal / grandTotal) * 100) : 0;

    return { docTotal, medTotal, grandTotal, docPercent, medPercent };
  }, [filteredFeeFollowUps]);

  // CSS conic-gradient style for Donut Chart
  const donutBackground = {
    background: feeBreakdown.grandTotal > 0
      ? `conic-gradient(#3b82f6 0% ${feeBreakdown.docPercent}%, #10b981 ${feeBreakdown.docPercent}% 100%)`
      : 'conic-gradient(#e2e8f0 0% 100%)'
  };

  // Compute calendar parameters
  const monthStart = startOfMonth(new Date());
  const monthEnd = endOfMonth(new Date());
  const monthDays = eachDayOfInterval({ start: monthStart, end: monthEnd });

  // Map to check if a day has any activity (registrations or appointments)
  const dayActivityMap = useMemo(() => {
    const activity = new Map<string, boolean>();
    
    followUps.forEach((fu) => {
      if (fu.status !== 'Cancelled') {
        activity.set(fu.dueDate, true);
      }
    });

    patients.forEach((p) => {
      const dateStr = new Date(p.createdAt).toISOString().slice(0, 10);
      activity.set(dateStr, true);
    });

    return activity;
  }, [followUps, patients]);

  // Compute daily metrics for selected day
  const dailyMetrics = useMemo(() => {
    const targetDayStart = new Date(`${selectedDate}T00:00:00`);
    const targetDayEnd = new Date(`${selectedDate}T23:59:59.999`);

    const newPatients = patients.filter((p) => {
      return p.createdAt >= targetDayStart.getTime() && p.createdAt <= targetDayEnd.getTime();
    }).length;

    const dailyAppointments = followUps.filter((fu) => {
      return fu.dueDate === selectedDate && fu.status !== 'Cancelled';
    });

    let docFees = 0;
    let medFees = 0;
    dailyAppointments.forEach((fu) => {
      docFees += fu.doctorFee ?? 0;
      medFees += fu.medicineFee ?? 0;
    });

    const totalRevenue = docFees + medFees;

    return { newPatients, docFees, medFees, totalRevenue, appointmentCount: dailyAppointments.length };
  }, [patients, followUps, selectedDate]);

  // CSV/Excel download handler
  const handleDownload = () => {
    let filteredRecords = followUps;
    if (!selectAll) {
      filteredRecords = followUps.filter((fu) => {
        return fu.dueDate >= fromDate && fu.dueDate <= toDate;
      });
    }

    const patientMap = new Map(patients.map((p) => [p.id, p]));

    const headers = [
      'Patient Name',
      'Phone Number',
      'Schedule Date',
      'Schedule Time',
      'Visit Count',
      'Doctor Fee (INR)',
      'Medicine Fee (INR)',
      'Total Fee (INR)',
      'Notes/Problem',
      'Status'
    ];

    const rows = filteredRecords.map((fu) => {
      const p = patientMap.get(fu.patientId);
      return [
        `"${(p?.name || 'Unknown').replace(/"/g, '""')}"`,
        `"${p?.phone || ''}"`,
        fu.dueDate,
        (fu as any).scheduleTime || '',
        fu.visitCount || '',
        fu.doctorFee || 0,
        fu.medicineFee || 0,
        fu.totalFee || 0,
        `"${(fu.problem || '').replace(/"/g, '""')}"`,
        fu.status
      ];
    });

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    
    const filename = selectAll 
      ? 'all_appointments.csv' 
      : `appointments_${fromDate}_to_${toDate}.csv`;
      
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-transparent">
      <AppNav title="Analytics" subtitle="Patient growth metrics, fees distribution, and data exports." />

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-8">
        
        {/* Row 1: Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          {/* Patient Growth Card */}
          <section className="card flex flex-col justify-between min-h-[360px]">
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
                <h2 className="text-base font-semibold text-slate-800 flex items-center gap-2">
                  <Users className="w-5 h-5 text-blue-600" /> Patient Registration Growth
                </h2>
                <div className="flex gap-1.5 bg-slate-100 p-1 rounded-xl">
                  {(['week', 'month', 'year'] as PeriodKey[]).map((p) => (
                    <button
                      key={p}
                      onClick={() => setPatientPeriod(p)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold uppercase transition-all ${
                        patientPeriod === p 
                          ? 'bg-white text-slate-800 shadow-sm' 
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-xs text-slate-500 mb-2">Shows the number of new patients registered in the clinic over the selected timeframe.</p>
            </div>

            <div className="relative h-48 flex items-end justify-between gap-1.5 pt-4">
              {patientGrowth.map((point, index) => {
                const heightPercent = (point.count / maxPatientCount) * 100;
                return (
                  <div key={index} className="flex-1 flex flex-col items-center group relative">
                    {/* Tooltip on hover */}
                    <div className="opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity bg-slate-800 text-white text-[10px] px-1.5 py-0.5 rounded absolute -top-8 font-medium shadow-lg z-10 whitespace-nowrap">
                      {point.count} new
                    </div>
                    {/* Bar */}
                    <div
                      style={{ height: `${Math.max(heightPercent, 4)}%` }}
                      className={`w-full rounded-t-md transition-all duration-500 ${
                        point.count > 0 
                          ? 'bg-gradient-to-t from-blue-600 to-indigo-500 shadow group-hover:from-blue-500 group-hover:to-indigo-400' 
                          : 'bg-slate-100'
                      }`}
                    />
                    {/* Label */}
                    <span className="text-[9px] text-slate-400 mt-2 font-medium truncate max-w-full text-center">
                      {point.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Fees Distribution Card */}
          <section className="card flex flex-col justify-between min-h-[360px]">
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
                <h2 className="text-base font-semibold text-slate-800 flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-emerald-600" /> Fees Income Breakdown
                </h2>
                <div className="flex gap-1.5 bg-slate-100 p-1 rounded-xl">
                  {(['week', 'month', 'year'] as PeriodKey[]).map((p) => (
                    <button
                      key={p}
                      onClick={() => setFeePeriod(p)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold uppercase transition-all ${
                        feePeriod === p 
                          ? 'bg-white text-slate-800 shadow-sm' 
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-xs text-slate-500 mb-6">Distribution share of revenue collected from Doctor Fees vs. Medicine Fees.</p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-around gap-6">
              {/* Donut Chart */}
              <div className="relative w-36 h-36 rounded-full flex items-center justify-center shadow-inner" style={donutBackground}>
                <div className="w-24 h-24 rounded-full bg-white flex flex-col items-center justify-center shadow-md">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Total</span>
                  <span className="text-base font-extrabold text-slate-800">₹{feeBreakdown.grandTotal.toLocaleString()}</span>
                </div>
              </div>

              {/* Legend with Metrics */}
              <div className="space-y-4 w-full sm:w-auto">
                <div className="flex items-center gap-3">
                  <div className="w-4 h-4 rounded bg-blue-500 flex-shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-slate-500">Doctor Fees</p>
                    <p className="text-lg font-bold text-slate-800">₹{feeBreakdown.docTotal.toLocaleString()} <span className="text-xs text-slate-400">({feeBreakdown.docPercent}%)</span></p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-4 h-4 rounded bg-emerald-500 flex-shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-slate-500">Medicine Fees</p>
                    <p className="text-lg font-bold text-slate-800">₹{feeBreakdown.medTotal.toLocaleString()} <span className="text-xs text-slate-400">({feeBreakdown.medPercent}%)</span></p>
                  </div>
                </div>
              </div>
            </div>
          </section>

        </div>

        {/* Row 2: Calendar & Excel Download */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          {/* Daily Insights Calendar Card */}
          <section className="card flex flex-col justify-between min-h-[380px]">
            <div>
              <h2 className="text-base font-semibold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-4 mb-4">
                <Calendar className="w-5 h-5 text-indigo-600" /> Daily Insights Calendar
              </h2>
              <p className="text-xs text-slate-500 mb-4">Select a day on the calendar to view patient registrations and fee collections for that date.</p>
            </div>

            <div className="flex flex-col md:flex-row gap-6 items-center">
              {/* Calendar Grid */}
              <div className="w-full max-w-[280px] space-y-2 flex-shrink-0">
                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400">
                  {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, idx) => (
                    <div key={idx} className="py-1">{day}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {monthDays.map((day) => {
                    const key = format(day, 'yyyy-MM-dd');
                    const hasActivity = dayActivityMap.get(key) ?? false;
                    const isSelected = key === selectedDate;
                    return (
                      <button
                        key={key}
                        onClick={() => setSelectedDate(key)}
                        className={`aspect-square rounded-xl border flex flex-col items-center justify-center relative text-xs font-semibold transition-all ${
                          isSelected 
                            ? 'bg-slate-900 text-white border-slate-900 shadow-md' 
                            : 'bg-white/70 border-slate-200 text-slate-700 hover:bg-white'
                        }`}
                      >
                        <span>{format(day, 'd')}</span>
                        {hasActivity && (
                          <span className={`w-1 h-1 rounded-full absolute bottom-1.5 ${isSelected ? 'bg-emerald-400' : 'bg-emerald-500'}`} />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Day Metrics Panel */}
              <div className="flex-1 w-full bg-slate-50 rounded-2xl p-5 border border-slate-100 flex flex-col justify-between">
                <div>
                  <p className="text-sm font-bold text-slate-800">{format(parseISO(selectedDate), 'dd MMMM yyyy')}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{dailyMetrics.appointmentCount} active appointment(s)</p>
                </div>
                
                <div className="grid grid-cols-2 gap-4 mt-4">
                  <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                    <p className="text-[10px] uppercase font-bold text-slate-400">New Patients</p>
                    <p className="text-base font-bold text-slate-800 mt-1">{dailyMetrics.newPatients}</p>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                    <p className="text-[10px] uppercase font-bold text-slate-400">Doctor Fees</p>
                    <p className="text-base font-bold text-blue-600 mt-1">₹{dailyMetrics.docFees.toLocaleString()}</p>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                    <p className="text-[10px] uppercase font-bold text-slate-400">Medicine Fees</p>
                    <p className="text-base font-bold text-emerald-600 mt-1">₹{dailyMetrics.medFees.toLocaleString()}</p>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm bg-gradient-to-br from-indigo-50 to-indigo-100/50">
                    <p className="text-[10px] uppercase font-bold text-indigo-500">Total Revenue</p>
                    <p className="text-base font-bold text-indigo-900 mt-1">₹{dailyMetrics.totalRevenue.toLocaleString()}</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Excel / CSV Download Card */}
          <section className="card flex flex-col justify-between min-h-[380px]">
            <div>
              <h2 className="text-base font-semibold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-4 mb-4">
                <Download className="w-5 h-5 text-indigo-600" /> Export Spreadsheet (CSV)
              </h2>
              <p className="text-xs text-slate-500 mb-6">Select a date range to export complete patient appointment records, including billing fees and doctor notes.</p>
            </div>

            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* From Date */}
                <div>
                  <label className="label flex items-center gap-1.5 mb-1.5">
                    <Calendar className="w-4 h-4 text-slate-400" /> From Date
                  </label>
                  <input
                    type="date"
                    className="input disabled:bg-slate-50 disabled:text-slate-400"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    disabled={selectAll}
                  />
                </div>

                {/* To Date */}
                <div>
                  <label className="label flex items-center gap-1.5 mb-1.5">
                    <Calendar className="w-4 h-4 text-slate-400" /> To Date
                  </label>
                  <input
                    type="date"
                    className="input disabled:bg-slate-50 disabled:text-slate-400"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    disabled={selectAll}
                  />
                </div>
              </div>

              {/* Select All Checkbox & Download Button */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-2">
                <label className="flex items-center gap-2 cursor-pointer select-none py-2">
                  <input
                    type="checkbox"
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                    checked={selectAll}
                    onChange={(e) => setSelectAll(e.target.checked)}
                  />
                  <span className="text-sm font-medium text-slate-700">Select All Data</span>
                </label>
                
                <button
                  onClick={handleDownload}
                  className="btn-primary justify-center shadow-md"
                >
                  <Download className="w-4 h-4 mr-2" /> Download Spreadsheet
                </button>
              </div>
            </div>
          </section>

        </div>

      </main>
    </div>
  );
}