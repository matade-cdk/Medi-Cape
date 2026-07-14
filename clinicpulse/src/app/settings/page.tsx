'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { AppNav } from '@/components/AppNav';
import { getClinicSettings, saveClinicSettings, getDoctors, addDoctor, deleteDoctor } from '@/lib/db';
import { ClinicSettings, Doctor } from '@/types';
import { DEFAULT_MESSAGE_TEMPLATE, renderTemplatePreview } from '@/lib/utils';
import { auth } from '@/lib/firebase';
import { 
  onAuthStateChanged, 
  EmailAuthProvider, 
  linkWithCredential, 
  updatePassword, 
  sendPasswordResetEmail, 
  signOut,
  User 
} from 'firebase/auth';

export default function SettingsPage() {
  const [settings, setSettings] = useState<ClinicSettings>({
    clinicName: '', address: '', phone: '', messageTemplate: DEFAULT_MESSAGE_TEMPLATE,
  });
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [newDoctorName, setNewDoctorName] = useState('');
  const [newDoctorSpec, setNewDoctorSpec] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');

  // Auth States
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const load = async () => {
    const [s, d] = await Promise.all([getClinicSettings(), getDoctors()]);
    setSettings(s); setDoctors(d);
  };

  useEffect(() => {
    load();
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });
    return () => unsubscribe();
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    await saveClinicSettings(settings);
    setSaving(false);
    showToast('Settings saved ✓');
  };

  const handleAddDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDoctorName.trim()) return;
    await addDoctor({ name: newDoctorName.trim(), specialization: newDoctorSpec.trim() });
    setNewDoctorName(''); setNewDoctorSpec('');
    await load();
  };

  const handleDeleteDoctor = async (id: string) => {
    if (!confirm('Unassign this doctor from all patients and delete?')) return;
    await deleteDoctor(id); await load();
  };

  // Auth Handlers
  const handleLinkAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) return;
    setAuthLoading(true);
    setAuthError('');
    try {
      const credential = EmailAuthProvider.credential(email.trim(), password);
      if (auth.currentUser) {
        await linkWithCredential(auth.currentUser, credential);
        showToast('Login credentials set successfully! ✓');
        setEmail('');
        setPassword('');
      } else {
        setAuthError('No active session found. Please reload.');
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Failed to save credentials.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword.trim()) return;
    setAuthLoading(true);
    setAuthError('');
    try {
      if (auth.currentUser) {
        await updatePassword(auth.currentUser, newPassword);
        showToast('Password changed successfully! ✓');
        setNewPassword('');
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Failed to update password. You may need to sign in again.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!currentUser?.email) return;
    setAuthLoading(true);
    setAuthError('');
    try {
      await sendPasswordResetEmail(auth, currentUser.email);
      showToast('Password reset link sent to your email! ✓');
    } catch (err: any) {
      setAuthError(err?.message || 'Failed to send reset link.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    if (!confirm('Are you sure you want to log out?')) return;
    setAuthLoading(true);
    try {
      await signOut(auth);
      showToast('Logged out successfully.');
    } catch (err: any) {
      setAuthError(err?.message || 'Failed to log out.');
    } finally {
      setAuthLoading(false);
    }
  };

  const preview = renderTemplatePreview(settings.messageTemplate || DEFAULT_MESSAGE_TEMPLATE);

  return (
    <div className="min-h-screen bg-transparent">
      <AppNav title="Settings" subtitle="Clinic setup, doctor access, and security." />

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-8">

        {/* Clinic Info */}
        <section className="card">
          <h2 className="text-base font-semibold text-gray-800 mb-4">Clinic Info</h2>
          <form onSubmit={handleSaveSettings} className="space-y-4">
            <div><label className="label">Clinic Name</label><input className="input" value={settings.clinicName} onChange={(e) => setSettings({ ...settings, clinicName: e.target.value })} /></div>
            <div><label className="label">Address</label><input className="input" value={settings.address} onChange={(e) => setSettings({ ...settings, address: e.target.value })} /></div>
            <div><label className="label">Phone (shown in reminders)</label><input className="input" value={settings.phone} onChange={(e) => setSettings({ ...settings, phone: e.target.value })} placeholder="+919876543210" /></div>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save Clinic Info'}</button>
          </form>
        </section>

        {/* Message Template */}
        <section className="card">
          <h2 className="text-base font-semibold text-gray-800 mb-2">WhatsApp Message Template</h2>
          <p className="text-xs text-gray-500 mb-3">Available placeholders: <code className="bg-gray-100 px-1 rounded">{'{patientName}'}</code> <code className="bg-gray-100 px-1 rounded">{'{clinicName}'}</code> <code className="bg-gray-100 px-1 rounded">{'{clinicPhone}'}</code> <code className="bg-gray-100 px-1 rounded">{'{doctorName}'}</code></p>
          <textarea
            rows={4}
            className="input mb-3 font-mono text-sm"
            value={settings.messageTemplate}
            onChange={(e) => setSettings({ ...settings, messageTemplate: e.target.value })}
          />
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 mb-4">
            <p className="text-xs font-medium text-gray-500 mb-1">Preview (sample data):</p>
            <p className="text-sm text-gray-800 whitespace-pre-wrap">{preview}</p>
          </div>
          <button onClick={handleSaveSettings} disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save Template'}</button>
        </section>

        {/* Doctors */}
        <section className="card">
          <h2 className="text-base font-semibold text-gray-800 mb-4">Doctors</h2>
          <div className="space-y-2 mb-4">
            {doctors.map((d) => (
              <div key={d.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                <div className="flex-1"><p className="font-medium text-sm text-gray-900">{d.name}</p><p className="text-xs text-gray-500">{d.specialization}</p></div>
                <button onClick={() => handleDeleteDoctor(d.id)} className="text-red-500 hover:text-red-700 transition-colors"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
            {doctors.length === 0 && <p className="text-sm text-gray-400">No doctors added yet.</p>}
          </div>
          <form onSubmit={handleAddDoctor} className="flex gap-2">
            <input className="input" value={newDoctorName} onChange={(e) => setNewDoctorName(e.target.value)} placeholder="Dr. Name *" required />
            <input className="input" value={newDoctorSpec} onChange={(e) => setNewDoctorSpec(e.target.value)} placeholder="Specialization" />
            <button type="submit" className="btn-primary flex-shrink-0"><Plus className="w-4 h-4" /></button>
          </form>
        </section>

        {/* Login Credentials / Access */}
        <section className="card space-y-4">
          <h2 className="text-base font-semibold text-gray-800 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" /> Security & Credentials
          </h2>
          
          {authError && <p className="text-xs text-red-600 bg-red-50 p-3 rounded-xl border border-red-100">{authError}</p>}

          {!currentUser?.email ? (
            /* Set Credentials (Anonymous -> Link Account) */
            <form onSubmit={handleLinkAccount} className="space-y-4">
              <p className="text-xs text-slate-500">
                You are currently accessing the clinic using a temporary session. Enter an email and password to secure your account.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Doctor Email</label>
                  <input
                    required
                    type="email"
                    className="input"
                    placeholder="doctor@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label">New Password</label>
                  <input
                    required
                    type="password"
                    minLength={6}
                    className="input"
                    placeholder="••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={authLoading}
                className="btn-primary"
              >
                {authLoading ? 'Securing Account…' : 'Secure Account with Credentials'}
              </button>
            </form>
          ) : (
            /* Manage Registered Credentials */
            <div className="space-y-6">
              <div>
                <p className="text-xs text-slate-400">Signed in as doctor:</p>
                <p className="text-sm font-semibold text-slate-800">{currentUser.email}</p>
              </div>

              <div className="border-t border-slate-100 pt-4 grid grid-cols-1 md:grid-cols-2 gap-6 items-end">
                {/* Change Password Form */}
                <form onSubmit={handleChangePassword} className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-800">Change Password</h3>
                  <div className="flex gap-2">
                    <input
                      required
                      type="password"
                      minLength={6}
                      className="input"
                      placeholder="Enter new password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="btn-primary flex-shrink-0"
                    >
                      Update
                    </button>
                  </div>
                </form>

                {/* Reset & Logout Buttons */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    disabled={authLoading}
                    className="btn-secondary flex-1 justify-center"
                  >
                    Forgot Password Reset
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={authLoading}
                    className="btn-secondary text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 flex-1 justify-center"
                  >
                    Log Out
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      {toast && <div className="fixed bottom-6 right-6 bg-emerald-600 text-white px-4 py-3 rounded-lg shadow-lg text-sm font-medium z-50">{toast}</div>}
    </div>
  );
}
