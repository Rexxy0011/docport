# DocPort

DocPort is a full-stack medical appointment booking platform built for patients, doctors, and clinic administrators across three independently deployed applications (`frontend/`, `admin/`, and `backend/`).

## Live Demo Access

Recruiters and reviewers can explore both the **Admin** and **Doctor** portals safely with **zero credentials required**:

1. Open the **Admin & Doctor Portal** login page (`https://docport-admin.vercel.app/` or local `admin/` dev server).
2. Click **"Try Demo Admin (Read-Only)"** on the Admin login view, or switch to **Doctor Login** and click **"Try Demo Doctor (Read-Only)"**.
3. Explore all dashboards, appointment lists, doctor directories, earnings, and profiles freely.

> Demo sessions use a short-lived, server-enforced read-only JWT (`isDemo: true`). All read endpoints (`GET`) work normally, while mutating requests (`POST`/`PUT`/`PATCH`/`DELETE`), file uploads, payment calls, and password resets are blocked at the API layer with `403 DEMO_READ_ONLY`.
>
> To enable this in any deployment, set `ENABLE_DEMO_ADMIN=true` in the backend environment variables.

## Architecture & Stack

- **`backend/`** — Node.js, Express 5, MongoDB (Mongoose 8), JWT (role-scoped), bcrypt, Multer + Cloudinary, Paystack, Vitest + Supertest
- **`frontend/`** — React 19, Vite 7, React Router 7, Tailwind CSS 4, Axios (patient booking, profile, Paystack checkout, 6-digit OTP password reset)
- **`admin/`** — React 19, Vite 7, React Router 7, Tailwind CSS 4, Axios (Admin & Doctor portals)

## Local Setup

Each app is an independent Node project:

```bash
# Backend
cd backend
cp .env.example .env   # fill in your values (set ENABLE_DEMO_ADMIN=true for demo admin mode)
npm install
npm run server         # http://localhost:4000
npm test               # Vitest + Supertest integration tests

# Patient Frontend
cd frontend
cp .env.example .env
npm install
npm run dev

# Admin & Doctor Portal
cd admin
cp .env.example .env
npm install
npm run dev
```

Optional: populate clean demo records into an empty database manually with `cd backend && npm run seed:demo` (never overwrites existing data).
