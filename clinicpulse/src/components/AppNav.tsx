'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useState, useEffect, useRef } from 'react';
import { BarChart3, CalendarPlus, LayoutDashboard, Settings, Bell, MessageCircle } from 'lucide-react';
import { getFollowUps, getPatients } from '@/lib/db';
import { format, parseISO } from 'date-fns';

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/appointments', label: 'Appointments', icon: CalendarPlus },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/settings', label: 'Settings', icon: Settings },
];

type AppNavProps = {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
};

export function AppNav({ title, subtitle, actions }: AppNavProps) {
  const pathname = usePathname();
  const [reminders, setReminders] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Fetch pending followups that are due exactly 2 days from now
    Promise.all([getFollowUps(), getPatients()]).then(([allFollowUps, allPatients]) => {
      const d = new Date();
      d.setDate(d.getDate() + 2);
      const targetDateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

      const patientMap = new Map(allPatients.map(p => [p.id, p]));

      const matches = allFollowUps
        .filter(fu => fu.dueDate === targetDateStr && fu.status === 'Pending')
        .map(fu => {
          const patient = patientMap.get(fu.patientId);
          return {
            ...fu,
            patient
          };
        })
        .filter(fu => fu.patient);

      setReminders(matches);
    });
  }, []);

  // Close notifications on clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <nav className="glass-panel mx-4 mt-4 px-4 py-4 sticky top-4 z-40">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-lg font-bold text-gray-900">{title}</h1>
          {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all border ${active
                    ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                    : 'bg-white/70 text-slate-700 border-slate-200 hover:bg-white hover:shadow-sm'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
          </div>

          {/* Notification Bell Button & Popover */}
          <div className="relative" ref={popoverRef}>
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className={`relative p-2 rounded-xl border transition-all ${
                showNotifications
                  ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                  : 'bg-white/70 text-slate-700 border-slate-200 hover:bg-white hover:shadow-sm'
              }`}
              aria-label="Notifications"
            >
              <Bell className="w-4.5 h-4.5" />
              {reminders.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-rose-500 text-white rounded-full flex items-center justify-center text-[10px] font-bold border-2 border-white animate-pulse">
                  {reminders.length}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 bg-white/95 backdrop-blur-md border border-slate-200/60 rounded-2xl shadow-xl py-3 w-80 z-50 animate-fade-in-up animate-stagger-1" style={{ animationDuration: '0.2s' }}>
                <div className="px-4 pb-2 border-b border-slate-100 flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Reminders (2 Days Prior)</h3>
                  <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">{reminders.length} pending</span>
                </div>

                <div className="max-h-64 overflow-y-auto mt-2 px-2 space-y-1">
                  {reminders.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-400">
                      🎉 No upcoming reminders due in 2 days.
                    </div>
                  ) : (
                    reminders.map((rem) => {
                      const formattedDate = format(parseISO(rem.dueDate), 'd MMMM yyyy');
                      const waText = `Hello ${rem.patient.name}, your follow up date is coming on ${formattedDate}.`;
                      const digitsOnly = rem.patient.phone.replace('+', '');
                      const waLink = `https://wa.me/${digitsOnly}?text=${encodeURIComponent(waText)}`;

                      return (
                        <div key={rem.id} className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 transition-colors">
                          <div className="min-w-0 pr-2">
                            <p className="text-xs font-bold text-slate-800 truncate">{rem.patient.name}</p>
                            <p className="text-[10px] text-slate-500 mt-0.5">Due: {formattedDate}</p>
                          </div>
                          <a
                            href={waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 bg-emerald-50 text-emerald-600 rounded-lg hover:bg-emerald-100 transition-colors flex items-center justify-center flex-shrink-0"
                            title="Send pre-reminder"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </nav>
  );
}