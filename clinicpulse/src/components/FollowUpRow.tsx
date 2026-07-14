'use client';

import { useState } from 'react';
import { MessageCircle, CheckCircle2, MoreHorizontal, UserX, Edit, Trash2 } from 'lucide-react';
import { FollowUpWithPatient } from '@/types';
import { format } from 'date-fns';

interface Props {
  followUp: FollowUpWithPatient;
  onSendReminder: () => void;
  onMarkSent: () => void;
  onCantMakeIt: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  isOverdue?: boolean;
}

export function FollowUpRow({ followUp, onSendReminder, onMarkSent, onCantMakeIt, onEdit, onDelete, isOverdue }: Props) {
  const [sendClicked, setSendClicked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  const fu = followUp;
  const status = isOverdue ? 'Overdue' : fu.status;
  const totalFee = fu.totalFee ?? ((fu.doctorFee ?? 0) + (fu.medicineFee ?? 0));

  const badgeClass: Record<string, string> = {
    Pending: 'badge-pending',
    Sent: 'badge-sent',
    Waiting: 'badge-waiting',
    Overdue: 'badge-overdue',
    Cancelled: 'badge-cancelled',
    Rescheduled: 'badge-rescheduled',
  };

  const handleSend = () => {
    onSendReminder();
    setSendClicked(true);
  };

  const handleMarkSent = async () => {
    setLoading(true);
    await onMarkSent();
    setLoading(false);
    setSendClicked(false);
  };

  return (
    <div className="card flex flex-col sm:flex-row sm:items-center gap-4 relative overflow-hidden group">
      {/* Subtle background highlight for overdue items */}
      {isOverdue && <div className="absolute left-0 top-0 bottom-0 w-1 bg-red-500" />}

      {/* Patient Info */}
      <div className="flex-1 min-w-0 pl-1">
        <p className="font-semibold text-slate-800 truncate text-base">{fu.patient.name}</p>
        <p className="text-sm text-slate-500 mt-0.5 flex items-center gap-1.5">
          <span className="bg-slate-100 px-1.5 py-0.5 rounded text-xs font-medium">{fu.doctor ? fu.doctor.name : 'Unassigned'}</span> 
          <span className="text-slate-300">•</span>
          <span>{fu.type || 'Follow-up'}</span>
          <span className="text-slate-300">•</span>
          <span>Due: {format(new Date(fu.dueDate + 'T00:00:00'), 'dd MMM yyyy')}</span>
        </p>
        {(fu.problem || fu.visitCount || totalFee) && (
          <p className="text-xs text-slate-500 mt-2 flex flex-wrap items-center gap-2">
            {fu.visitCount ? <span className="bg-slate-100 px-2 py-1 rounded-full">Visit #{fu.visitCount}</span> : null}
            {fu.problem ? <span className="bg-slate-100 px-2 py-1 rounded-full max-w-full truncate">{fu.problem}</span> : null}
            {totalFee ? <span className="bg-emerald-50 text-emerald-700 px-2 py-1 rounded-full">₹{totalFee.toLocaleString()}</span> : null}
          </p>
        )}
      </div>

      {/* Status Badge */}
      <span className={badgeClass[status] ?? 'badge'}>{status}</span>

      {/* Actions */}
      <div className="flex items-center gap-2 flex-shrink-0">
        {!sendClicked ? (
          <button
            onClick={handleSend}
            className="inline-flex items-center gap-1.5 bg-gradient-to-r from-[#25D366] to-[#1DA851] text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all"
          >
            <MessageCircle className="w-4 h-4" />
            Send Reminder
          </button>
        ) : (
          <button
            onClick={handleMarkSent}
            disabled={loading}
            className="inline-flex items-center gap-1.5 bg-gradient-to-r from-slate-800 to-slate-700 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all disabled:opacity-60 disabled:transform-none"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            {loading ? 'Saving…' : 'Mark as Sent'}
          </button>
        )}

        {/* ⋯ menu */}
        <div className="relative">
          <button
            onClick={() => setShowMenu((v) => !v)}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
            aria-label="More options"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>
          {showMenu && (
            <div className="absolute right-0 top-10 bg-white/95 backdrop-blur-md border border-slate-200/60 rounded-2xl shadow-xl py-1.5 w-48 z-20 animate-fade-in-up" style={{ animationDuration: '0.2s' }}>
              {onEdit && (
                <button
                  onClick={() => { setShowMenu(false); onEdit(); }}
                  className="flex items-center gap-2 w-full px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <Edit className="w-4 h-4 text-slate-500" />
                  Edit Appointment
                </button>
              )}
              {onDelete && (
                <button
                  onClick={() => {
                    setShowMenu(false);
                    if (window.confirm('Are you sure you want to delete this appointment?')) {
                      onDelete();
                    }
                  }}
                  className="flex items-center gap-2 w-full px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
                >
                  <Trash2 className="w-4 h-4 text-red-500" />
                  Delete Appointment
                </button>
              )}
              <div className="border-t border-slate-100 my-1" />
              <button
                onClick={() => { setShowMenu(false); onCantMakeIt(); }}
                className="flex items-center gap-2 w-full px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-600 transition-colors"
              >
                <UserX className="w-4 h-4 text-rose-500" />
                Couldn&apos;t Make It
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
