# SmartEdu Backend --- Frontend Integration Guide

This backend is ready to connect to **any frontend** (Next.js, React/Vite, React Native/Expo, or plain HTML/JS).

---

## 1. Run the Backend Locally

```powershell
cd backend
npm run dev
```

- **API Base URL:** `http://localhost:4000`
- **Interactive Swagger Docs:** `http://localhost:4000/docs`
- **OpenAPI JSON Spec:** `http://localhost:4000/docs.json`
- **Health Check:** `http://localhost:4000/health`

To reset and re-seed fresh demo data at any time:
```powershell
npm run db:reset
```

---

## 2. Demo Accounts (Ready to Login)

Password for all seeded demo accounts: **`SmartEdu@123`**

| Role | Email | Roll / Employee ID | What to Demo |
| :--- | :--- | :--- | :--- |
| **Student** | `student1@smartedu.edu` | `CSE2024001` | Student Dashboard, QR Scan, Low-Attendance Alert (CS503 at 50%), Timetable, Assignments, Study Hub |
| **Student** | `student2@smartedu.edu` | `CSE2024002` | Second student for live attendance roster & assignment demo |
| **Teacher** | `prof.sharma@smartedu.edu` | `TCH001` | Start 30s QR Session (CS501/CS502), Live Roster, Manual Correction, Publish Assignment |
| **Teacher** | `prof.mehta@smartedu.edu` | `TCH002` | Substitute teacher & CS503/CS504 classes |
| **Admin** | `admin@smartedu.edu` | `ADM001` | Admin Dashboard, Audit Logs, Institutional Calendar, Device Recovery Approval |

---

## 3. Fastest Way to Connect Your Frontend

Copy `backend/client-sdk/smartedu-api.ts` directly into your frontend project (for example `src/lib/smartedu-api.ts`). It has **zero dependencies** and works in Next.js, React, and Expo.

### Example Setup (Next.js / React)
```ts
import { createSmartEduClient } from './lib/smartedu-api';

export const api = createSmartEduClient({
  baseUrl: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000',
  getAccessToken: () => localStorage.getItem('smartedu_access_token'),
  onUnauthorized: () => {
    localStorage.removeItem('smartedu_access_token');
    window.location.href = '/login';
  },
});
```

### Example Usage in Your Screens
```ts
// 1. Login
const session = await api.auth.login('student1@smartedu.edu', 'SmartEdu@123');
localStorage.setItem('smartedu_access_token', session.accessToken);

// 2. Student Dashboard
const dashboard = await api.dashboard.student();

// 3. Teacher Starts QR Attendance (renders directly in <img src={qr.qrCodeDataUrl} />)
const { session: attSession, qr } = await api.attendance.startSession({
  offeringId: '...',
});

// Refresh rotating 30-second QR every 25 seconds:
// const refreshed = await api.attendance.refreshQr(attSession.id);

// 4. Student Scans QR Token
const scanResult = await api.attendance.scanQr({ qrToken: scannedString });

// 5. Student Uploads Assignment File
await api.assignments.submitFile(assignmentId, selectedFile);

// 6. Browse Study Hub (Teacher Notes, PYQs, Daily Class Notes, Shared Notes)
const pyqs = await api.studyHub.list({ category: 'PYQ', semester: 5 });
```

---

## 4. API Response Conventions

- **Success:** `{ "data": ... }`
- **Error:** `{ "error": { "code": "ERROR_CODE", "message": "Human readable message", "details": ... } }`
- **Auth Header:** `Authorization: Bearer <accessToken>`
- **CORS:** Any `http://localhost:*` or `http://127.0.0.1:*` origin is allowed automatically in development. For deployed frontends, add your domain to `CORS_ORIGINS` in `backend/.env`.

---

## 5. Upgrading to PostgreSQL Later

Right now the backend uses **SQLite (`prisma/dev.db`)** so you can run everything locally with zero setup. When your team deploys to production (e.g., Neon, Supabase, or Docker):
1. In `backend/prisma/schema.prisma`, change `provider = "sqlite"` to `provider = "postgresql"`.
2. Update `DATABASE_URL` in `backend/.env` to your PostgreSQL connection string.
3. Run `npm run db:push && npm run db:seed`.
