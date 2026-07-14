'use client';

import { FollowUpWithPatient } from '@/types';
import { subDays, format } from 'date-fns';

interface Props { followUps: FollowUpWithPatient[]; }

export function WeeklyChart({ followUps }: Props) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = subDays(new Date(), 6 - i);
    const dayStart = new Date(d).setHours(0, 0, 0, 0);
    const dayEnd = dayStart + 86400000;
    const dayStr = format(new Date(dayStart), 'yyyy-MM-dd');
    const label = format(new Date(dayStart), 'EEE');
    const sent = followUps.filter((fu) => fu.sentAt && fu.sentAt >= dayStart && fu.sentAt < dayEnd).length;
    const noshow = followUps.filter((fu) => fu.outcome === 'NoShow' && fu.dueDate === dayStr).length;
    return { label, sent, noshow };
  });

  const maxVal = Math.max(...days.map((d) => d.sent + d.noshow), 1);

  return (
    <div>
      <div className="flex items-end gap-3 h-32">
        {days.map((d, i) => {
          const sentH = (d.sent / maxVal) * 100;
          const noshowH = (d.noshow / maxVal) * 100;
          return (
            <div key={i} className="flex-1 flex flex-col items-center gap-1 group">
              <div className="w-full flex flex-col justify-end gap-0.5 relative" style={{ height: '100px' }}>
                {/* Tooltip on hover */}
                <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] py-1 px-2 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-10">
                  {d.sent} Sent, {d.noshow} No-show
                </div>
                
                {d.noshow > 0 && (
                  <div
                    className="w-full bg-gradient-to-t from-red-500 to-rose-400 rounded-md transition-all duration-700 ease-out shadow-sm"
                    style={{ height: `${noshowH}px` }}
                  />
                )}
                {d.sent > 0 && (
                  <div
                    className="w-full bg-gradient-to-t from-emerald-500 to-teal-400 rounded-md transition-all duration-700 ease-out shadow-sm delay-75"
                    style={{ height: `${sentH}px` }}
                  />
                )}
                {d.sent === 0 && d.noshow === 0 && (
                  <div className="w-full bg-slate-100 rounded-md transition-all duration-500" style={{ height: '6px' }} />
                )}
              </div>
              <span className="text-xs text-slate-500 font-medium">{d.label}</span>
            </div>
          );
        })}
      </div>
      {/* Legend */}
      <div className="flex items-center justify-center gap-6 mt-4 pt-4 border-t border-slate-100/50">
        <span className="flex items-center gap-2 text-xs font-medium text-slate-600">
          <span className="w-3 h-3 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-400 shadow-sm" /> Sent
        </span>
        <span className="flex items-center gap-2 text-xs font-medium text-slate-600">
          <span className="w-3 h-3 rounded-full bg-gradient-to-tr from-red-500 to-rose-400 shadow-sm" /> No-show
        </span>
      </div>
    </div>
  );
}
