import type { Metadata } from 'next';
import { Outfit } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';

const outfit = Outfit({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'ClinicPulse — Patient Follow-Up Dashboard',
  description: 'Manage patient follow-ups and send WhatsApp reminders in one click.',
  robots: 'noindex, nofollow',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${outfit.className} bg-slate-50 min-h-screen relative overflow-x-hidden`}>
        {/* Decorative background blobs */}
        <div className="absolute top-0 left-0 w-full h-[500px] bg-gradient-to-br from-emerald-100/50 via-teal-50/20 to-transparent -z-10 pointer-events-none blur-3xl" />
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-gradient-to-bl from-blue-100/40 via-transparent to-transparent -z-10 pointer-events-none blur-3xl rounded-full" />
        
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
