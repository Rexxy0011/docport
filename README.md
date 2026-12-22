# DocPort

I built DocPort because booking a clinic visit shouldn't mean phone calls,
double-booked slots, or messy spreadsheets. I wanted one place where patients
can book and pay, doctors can manage their schedule, and admins can run the
clinic.

Live app: https://docport-eta.vercel.app  
Admin & Doctor portal: https://docport-admin.vercel.app (click **Try Demo Admin (Read-Only)** or **Try Demo Doctor (Read-Only)** on the login page — no credentials needed)

<!-- Add screenshot or demo gif here -->

## What it does
- browse doctors by specialty and pick an available 30-minute time slot
- atomic slot locking so two patients can never double-book the same time
- pay online with Paystack (server-verified) or choose pay-at-visit cash
- automatic 15-minute checkout hold expiry for abandoned online payments
- patient accounts with profile photo uploads and 6-digit OTP password reset
- dedicated doctor portal to track earnings, complete or cancel visits, and update availability
- dedicated admin dashboard to onboard doctors, monitor all bookings, and toggle doctor availability
- 1-click read-only Demo Admin and Demo Doctor modes enforced at the API layer (`403 DEMO_READ_ONLY`)

## Stack
React, Vite, Tailwind, Node, Express, MongoDB, Paystack, Cloudinary, Vitest

## Running it locally
```bash
# 1. Backend
cd backend && npm install
cp .env.example .env
npm run server

# 2. Patient frontend
cd frontend && npm install
cp .env.example .env
npm run dev

# 3. Admin & Doctor portal
cd admin && npm install
cp .env.example .env
npm run dev
```

You will need your own keys in `.env` (set `ENABLE_DEMO_ADMIN=true` in
`backend/.env` to enable the 1-click read-only demo modes). Check
`.env.example` in each folder for the full list.

Run backend integration tests with `cd backend && npm test`.

Built by Rex
