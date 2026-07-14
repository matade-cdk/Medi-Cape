# ClinicPulse — Patient Follow-Up Dashboard

A lightweight web dashboard for Indian clinics to manage patient follow-ups and send WhatsApp reminders in one click — with zero API costs.

## What It Does

- **Patient management** — add patients with name + phone, assign to doctors
- **Follow-up scheduling** — schedule due dates, set recurring intervals (e.g. every 3 months)
- **One-click WhatsApp reminders** — generates a pre-filled `wa.me` deep link; receptionist clicks and taps Send in WhatsApp
- **"Couldn't Make It" workflow** — reschedule, keep waiting, or cancel with 7-day auto-resurface
- **Dashboard** — Today's Follow-Ups, Overdue, Waiting resurface, weekly chart

## Tech Stack

- **Next.js 14** (App Router) + TypeScript
- **TailwindCSS** for styling
- **Firebase Firestore** for data
- **Vercel** for hosting (free tier)

## Prerequisites

- Node.js 18+
- A Firebase project with Firestore enabled
- A Vercel account (for deploy)

## Setup

```bash
# 1. Clone and install
cd clinicpulse
npm install

# 2. Configure environment
cp .env.example .env.local
# Fill in your Firebase project credentials from Firebase Console

# 3. Run locally
npm run dev
# Open http://localhost:3000

# 4. First-time setup
# Go to /settings and enter your clinic name, phone, and add doctors
```

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start dev server on port 3000 |
| `npm run build` | Build for production |
| `npm run lint` | Run ESLint |
| `npm test` | Run unit tests |

## Firebase Setup

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com)
2. Enable **Firestore Database** (start in test mode for Phase 1)
3. Go to Project Settings → Web App → Copy the config values into `.env.local`

## Firestore Collections

| Collection | Purpose |
|---|---|
| `patients` | Patient records |
| `doctors` | Doctor profiles |
| `followups` | Follow-up records with status state machine |
| `settings/clinic` | Single-document clinic settings |

## Deploying to Vercel

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel --prod

# Add environment variables in Vercel Dashboard → Settings → Environment Variables
```

## Phase 2 Roadmap

- Firebase Authentication (multi-clinic login)
- Razorpay subscription billing
- WhatsApp Business API (auto-send tier at ₹2,999/month)

---

*Phase 1 MVP — Built for Indian clinics. ₹999/month.*
