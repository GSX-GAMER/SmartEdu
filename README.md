# SmartEdu — Smart College Education Platform

<p align="center">
  <strong>One campus. One platform. Smarter education.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite%20%2B%20Tailwind%20v4-1769E8?style=flat-square" alt="Frontend Stack" />
  <img src="https://img.shields.io/badge/Backend-Node.js%20%2B%20Express%20%2B%20TypeScript-20BCEB?style=flat-square" alt="Backend Stack" />
  <img src="https://img.shields.io/badge/Database-Prisma%20ORM%20(SQLite%20%2F%20PostgreSQL)-26C289?style=flat-square" alt="Database" />
  <img src="https://img.shields.io/badge/Security-WebAuthn%20Passkeys%20%2B%20HMAC%20QR%20%2B%20RBAC-6366F1?style=flat-square" alt="Security" />
</p>

---

## Overview

**SmartEdu** is a unified smart-college academic ecosystem connecting **Students**, **Teachers**, and **College Administrators** through a single web-first platform (with an API designed for future Android and iOS clients).

It brings together privacy-preserving QR + biometric attendance (**SmartEdu Verify**), live timetable substitutions, dual institutional & private personal calendars, assignment distribution and grading, a centralized **Study Hub** (Teacher Notes, PYQs, Daily Whiteboard Captures, and Student-Shared Notes), real-time notifications, and an immutable administrative audit trail.

---

## Key Features

### Student Portal
- **SmartEdu Verify (Attendance Check-In):** Live camera QR scanner (`jsQR`), 6-digit fallback code support, device-local **Face ID / Fingerprint / Windows Hello** WebAuthn passkeys, optional browser GPS geofence evidence, and campus IP context.
- **Attendance Dashboard & Fairness:** Subject-wise and overall attendance percentages, `< 75%` low-attendance warnings with recovery class counts, session-by-session history drill-down, and an audited **Dispute Absence** workflow.
- **Weekly Timetable & Dual Calendar:** Live Mon–Sat schedule highlighting faculty substitutions and room changes, official college events (exams, holidays, deadlines), and a **strictly private personal calendar** (owner-isolated).
- **Assignments Tracker:** Live Pending / Submitted / Graded filters, direct file uploads with server-side `SUBMITTED` vs `LATE` timestamp classification, and teacher grades/feedback.
- **Study Hub:** Searchable library filtered by category (**Teacher Notes**, **PYQs**, **Daily Class Notes**, **Student Shared Notes**) and subject, authenticated file downloads, student note sharing, and content reporting.
- **Profile & Appearance:** Full **Dark Mode & Light Mode** toggle, WebAuthn primary-device enrollment, lost-device recovery requests, profile editing, password updates, and Digital Student ID.

### Teacher / Faculty Portal
- **Live Rotating QR Sessions:** Start class sessions with **15s / 30s / 60s** HMAC-SHA256 rotating QR codes + 6-digit fallback codes, plus per-session policy toggles for **Biometric Passkeys**, **Classroom GPS Geofencing**, and **Campus IP Lock**.
- **Live Roster & Audited Reviews:** Auto-refreshing check-in roster displaying transparent GPS distance, IP match status, and soft risk flags (`OUTSIDE_GEOFENCE`, `OFF_CAMPUS_IP`, `STUDENT_DISPUTE`) with audited manual corrections and past-session inspection.
- **Coursework & Grading:** Create class offerings (auto-enrolling semester students), publish assignments, view `Submitted / Late / Pending` rosters, download student files, and save grades.
- **Notes, Whiteboard & Substitutions:** Upload Teacher Notes, PYQs, and dated classroom whiteboard captures, moderate flagged student notes, and publish timetable substitutions that immediately notify affected students.

### College Administrator Portal
- **Institutional Dashboard:** Live counts across students, teachers, subjects, active QR sessions, and pending device recoveries.
- **Account & Calendar Management:** Create or activate/deactivate Student, Teacher, and Admin accounts; publish college-wide exams, holidays, and announcements.
- **Approvals & Moderation:** Approve/reject lost-device passkey recovery requests (revoking old credentials atomically) and moderate flagged Study Hub uploads.
- **Immutable Audit Trail:** Full chronological log of attendance edits, disputes, substitutions, passkey registrations, recoveries, password changes, and account events.

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend (React 19 + TypeScript + Vite + Tailwind v4)"]
        S["Student Portal"]
        T["Teacher Portal"]
        A["Admin Portal"]
    end

    subgraph API["Backend API (Node.js + Express + TypeScript · /api/v1)"]
        AUTH["Auth, RBAC & WebAuthn Passkeys"]
        ATT["SmartEdu Verify (HMAC QR, Geo-Fence, IP Lock)"]
        SCHED["Timetable, Substitutions & Dual Calendars"]
        STUDY["Assignments, Study Hub & Moderation"]
        ADMIN["Admin Console, Notifications & Audit Trail"]
    end

    subgraph Data["Persistence & Storage"]
        DB[("Prisma ORM\nSQLite (Local) / PostgreSQL (Prod)")]
        FS[("File Storage\nLocal Uploads / S3-R2 Ready")]
    end

    S & T & A --> AUTH & ATT & SCHED & STUDY & ADMIN
    AUTH & ATT & SCHED & STUDY & ADMIN --> DB
    STUDY --> FS
```

---

## Security & Privacy Principles

- **Zero Raw Biometrics Collected:** Face ID, Touch ID, Fingerprint, and Windows Hello verification run strictly on-device via **WebAuthn / Passkeys** (`@simplewebauthn/server` & `@simplewebauthn/browser`). SmartEdu stores only the authenticator's public key and signature counter.
- **Server-Side Authority:** QR expiration (`30s` default + `4s` grace window), HMAC signatures, enrolment checks, duplicate prevention, assignment late-status checks, and private calendar ownership are enforced exclusively by the backend.
- **Fairness-First Geo & IP Signals:** Geofence and campus IP mismatches emit transparent soft flags and route records to **`PENDING_REVIEW`** for teacher verification—never auto-accusing students of misconduct due to indoor GPS drift or shared networks.
- **Audited Accountability:** Every manual attendance change, dispute, substitution, and device recovery writes an immutable record to `AuditLog`.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, `@simplewebauthn/browser`, `jsQR` |
| **Backend** | Node.js (LTS), Express, TypeScript, Zod, JWT + bcryptjs, `@simplewebauthn/server`, Multer, QRCode, Swagger UI |
| **Database** | Prisma ORM 6 (SQLite out-of-the-box locally; PostgreSQL-ready via `docker-compose.yml`) |
| **Docs & Testing** | OpenAPI 3.0 (`/docs`), 11-suite automated end-to-end API smoke test (`backend/tests/smoke.ts`) |

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js 20+** and **npm 10+**

### 1. Clone the Repository
```bash
git clone https://github.com/GSX-GAMER/SmartEdu.git
cd SmartEdu
```

### 2. Setup Backend
```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma db push
npm run db:seed
```

### 3. Setup Frontend
```bash
cd ../frontend
cp .env.example .env
npm install
```

### 4. Run Both Servers
**Windows PowerShell (one-click launcher):**
```powershell
.\start-smartedu.ps1
```

**Or manually in two terminals:**
```bash
# Terminal 1 (Backend -> http://localhost:4000)
cd backend && npm run dev

# Terminal 2 (Frontend -> http://localhost:3000)
cd frontend && npm run dev
```

- **Web App:** `http://localhost:3000`
- **Interactive Swagger API Docs:** `http://localhost:4000/docs`
- **API Health Check:** `http://localhost:4000/health`

---

## Demo Accounts

All seeded demo accounts use the password **`SmartEdu@123`** (or click **Create an Account** on the login page to register a new user):

| Role | Email | Roll / Employee ID | Highlights |
| :--- | :--- | :--- | :--- |
| **Student** | `student1@smartedu.edu` | `CSE2024001` | Active QR session (`482910`), low-attendance alert (`CS503` at 50%), assignments & Study Hub |
| **Student** | `student2@smartedu.edu` | `CSE2024002` | Secondary student for live teacher roster & grading demos |
| **Teacher** | `prof.sharma@smartedu.edu` | `TCH001` | Rotating QR sessions, Geo/IP policy toggles, live roster, assignment grading & substitutions |
| **Admin** | `admin@smartedu.edu` | `ADM001` | Campus overview, user management, official events, passkey recovery approvals & audit logs |

---

## Testing & Verification

```bash
# Backend TypeScript build + 11-suite end-to-end API smoke test
cd backend
npm run build
npm run test:smoke

# Frontend TypeScript check + production build
cd ../frontend
npm run lint
npm run build
```

---

## Project Structure

```text
SmartEdu/
├── .github/                      # Community docs, PR & issue templates, security policy
├── backend/
│   ├── prisma/                   # schema.prisma & deterministic seed.ts
│   ├── src/
│   │   ├── common/               # Auth/RBAC middleware, storage, audit logger, error handler
│   │   ├── config/               # Zod-validated environment configuration
│   │   ├── docs/                 # OpenAPI 3.0 specification (/docs)
│   │   └── modules/              # auth, academics, attendance, timetable, calendar,
│   │                             # assignments, study-hub, notifications, dashboard, admin
│   ├── client-sdk/               # Zero-dependency TypeScript API client SDK
│   ├── tests/smoke.ts            # 11-suite automated integration test runner
│   └── docker-compose.yml        # Optional PostgreSQL + MinIO stack for production
├── frontend/
│   ├── src/
│   │   ├── components/           # Role-aware AppShell, BrandLogo, AvatarImage
│   │   ├── context/              # Live AppContext (Auth, Theme, WebAuthn, API sync)
│   │   ├── lib/                  # Authenticated API client & token refresh handler
│   │   └── screens/              # Student, Teacher, Admin, Auth & Biometric screens
│   └── vite.config.ts            # Vite dev server with /api -> localhost:4000 proxy
├── SmartEdu_Combined_Blueprint.md
├── SmartEdu_Backend_Plan.md
└── start-smartedu.ps1
```

---

## Deployment Notes (Production)

- **Backend (Render / Railway / Fly.io):** Set root directory to `backend`, switch `provider = "postgresql"` in `backend/prisma/schema.prisma`, connect a managed PostgreSQL database (Neon / Supabase), and configure strong secrets + `CORS_ORIGINS` + `WEBAUTHN_RP_ID` + `WEBAUTHN_ORIGINS`.
- **Frontend (Vercel / Netlify):** Set root directory to `frontend`, build command `npm run build`, output directory `dist`, and set `VITE_API_URL` to your deployed backend URL.

---

## Documentation & Governance

- [Product Blueprint](./SmartEdu_Combined_Blueprint.md)
- [Backend Architecture Plan](./SmartEdu_Backend_Plan.md)
- [Frontend Integration Guide](./backend/FRONTEND_INTEGRATION.md)
- [Contributing Guidelines](./.github/CONTRIBUTING.md)
- [Security & Privacy Policy](./.github/SECURITY.md)
