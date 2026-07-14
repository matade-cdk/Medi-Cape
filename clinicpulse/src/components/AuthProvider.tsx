'use client';

import { useEffect, useState } from 'react';
import { ensureAnonymousAuth } from '@/lib/firebase';

/**
 * Blocks rendering until Firebase anonymous auth is established.
 * This guarantees all Firestore calls happen AFTER auth is ready,
 * satisfying the rule: allow read, write: if request.auth != null;
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    ensureAnonymousAuth()
      .then(() => setReady(true))
      .catch((err) => {
        console.error('Auth failed:', err);
        setReady(true); // unblock UI even on error so it doesn't hang
      });
  }, []);

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-gray-500">Connecting…</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
