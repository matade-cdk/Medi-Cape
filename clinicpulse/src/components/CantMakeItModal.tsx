'use client';

import { useState } from 'react';
import { X, Calendar, Phone, XCircle } from 'lucide-react';
import { FollowUpWithPatient } from '@/types';
import { rescheduleFollowUp, setFollowUpWaiting, cancelFollowUp } from '@/lib/db';
import { todayISO } from '@/lib/utils';

interface Props {
  followUp: FollowUpWithPatient;
  onClose: () => void;
  onDone: () => void;
}

type Step = 'choose' | 'reschedule' | 'confirm-cancel';

export function CantMakeItModal({ followUp, onClose, onDone }: Props) {
  const [step, setStep] = useState<Step>('choose');
  const [newDate, setNewDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleReschedule = async () => {
    if (!newDate) { setError('Please pick a new date.'); return; }
    setLoading(true);
    try {
      await rescheduleFollowUp(followUp.id, newDate);
      onDone();
    } catch {
      setError('Failed to reschedule. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  const handleWaiting = async () => {
    setLoading(true);
    try {
      await setFollowUpWaiting(followUp.id);
      onDone();
    } catch {
      setError('Failed to update. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    setLoading(true);
    try {
      await cancelFollowUp(followUp.id);
      onDone();
    } catch {
      setError('Failed to cancel. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in-up" style={{ animationDuration: '0.2s' }}>
      <div className="bg-white/95 backdrop-blur-md rounded-3xl shadow-2xl w-full max-w-md border border-white/50 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-gray-100">
          <h2 className="text-base font-semibold text-gray-900">Patient couldn&apos;t make it — what&apos;s next?</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          <p className="text-sm text-gray-500 mb-5">
            <strong>{followUp.patient.name}</strong> — {followUp.type || 'Follow-up'}
          </p>

          {error && <p className="text-sm text-red-600 mb-4">{error}</p>}

          {step === 'choose' && (
            <div className="space-y-3">
              {/* Option 1: Reschedule */}
              <button
                onClick={() => setStep('reschedule')}
                className="w-full flex items-center gap-4 p-4 border-2 border-gray-200 rounded-xl hover:border-emerald-500 hover:bg-emerald-50 transition-all text-left"
              >
                <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
                  <Calendar className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <p className="font-medium text-gray-900">Reschedule</p>
                  <p className="text-xs text-gray-500">Pick a new date for this follow-up</p>
                </div>
              </button>

              {/* Option 2: Will call back */}
              <button
                onClick={handleWaiting}
                disabled={loading}
                className="w-full flex items-center gap-4 p-4 border-2 border-gray-200 rounded-xl hover:border-indigo-500 hover:bg-indigo-50 transition-all text-left disabled:opacity-60"
              >
                <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0">
                  <Phone className="w-5 h-5 text-indigo-600" />
                </div>
                <div>
                  <p className="font-medium text-gray-900">Patient will call back</p>
                  <p className="text-xs text-gray-500">Keep pending, resurface in 7 days if no response</p>
                </div>
              </button>

              {/* Option 3: Cancel */}
              <button
                onClick={() => setStep('confirm-cancel')}
                className="w-full flex items-center gap-4 p-4 border-2 border-gray-200 rounded-xl hover:border-red-500 hover:bg-red-50 transition-all text-left"
              >
                <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                  <XCircle className="w-5 h-5 text-red-600" />
                </div>
                <div>
                  <p className="font-medium text-gray-900">Cancel Follow-Up</p>
                  <p className="text-xs text-gray-500">Mark as declined — patient will not be followed up</p>
                </div>
              </button>
            </div>
          )}

          {step === 'reschedule' && (
            <div className="space-y-4">
              <label className="label">New Follow-Up Date</label>
              <input
                type="date"
                min={todayISO()}
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="input"
              />
              <div className="flex gap-3">
                <button onClick={() => setStep('choose')} className="btn-secondary flex-1">Back</button>
                <button onClick={handleReschedule} disabled={loading} className="btn-primary flex-1">
                  {loading ? 'Saving…' : 'Confirm Reschedule'}
                </button>
              </div>
            </div>
          )}

          {step === 'confirm-cancel' && (
            <div className="space-y-4">
              <p className="text-sm text-gray-700">
                This will mark the follow-up as <strong>declined</strong>. The patient will be logged as having refused the follow-up. This cannot be easily undone.
              </p>
              <div className="flex gap-3">
                <button onClick={() => setStep('choose')} className="btn-secondary flex-1">Back</button>
                <button onClick={handleCancel} disabled={loading} className="btn-danger flex-1">
                  {loading ? 'Saving…' : 'Yes, Cancel Follow-Up'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
