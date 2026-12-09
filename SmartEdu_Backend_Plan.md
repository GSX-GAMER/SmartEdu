# SmartEdu --- Backend Architecture & Implementation Plan

> **Source:** Derived from [SmartEdu_Combined_Blueprint.md](./SmartEdu_Combined_Blueprint.md)  
> **Scope:** Backend API, business logic, security/verification engine, storage, notifications, and database coordination  
> **Target Audience:** Backend & Database team members (with API contracts for Frontend)  
> **Platform Goal:** Web-first (MVP), followed by Android & iOS using the same shared backend API  
> **Prepared:** 8 December 2026

---

## 1. Executive Summary & Architectural Strategy

SmartEdu's backend must serve Web, Android, and iOS clients through a single, secure, role-aware API while keeping hackathon complexity manageable for an intermediate 5-member team working on Windows laptops.

### Core Architectural Choices
- **Architecture Pattern:** **Modular Monolith** (single deployable backend organized into isolated domain modules: `auth`, `academics`, `attendance`, `timetable`, `calendar`, `assignments`, `study-hub`, `notifications`, `audit`). Avoids microservices overhead during the hackathon while preserving clean module boundaries for future scaling.
- **API Style:** **Versioned REST JSON API** (`/api/v1/...`) documented with **OpenAPI / Swagger**, plus optional **Server-Sent Events (SSE)** for real-time notifications and live QR/attendance teacher dashboards.
- **Server-Side Authority:** Every attendance decision, QR expiry check, deadline classification (`SUBMITTED` vs `LATE`), RBAC rule, and private calendar isolation rule is enforced strictly on the server—never trusted to client code.
- **Privacy-First Verification:** No raw face images or fingerprint templates are ever collected or stored centrally. Local biometric verification uses **Passkeys / WebAuthn** (cryptographic public-key assertions).
- **Clear Phasing:** Every module and endpoint in this plan is tagged as **MVP**, **Stretch (If Time Permits)**, or **Future Phase (Post-Hackathon)** to align with Section 10 & 11 of the blueprint.

---

## 2. Recommended Technology Stack (Working Proposal)

> *Status: Needs team confirmation (Blueprint Section 13, #13). Because the proposed frontend uses TypeScript (Next.js + React Native/Expo), a TypeScript backend minimizes context switching and enables shared validation schemas.*

| Layer | Recommended Choice | Why It Fits SmartEdu | Viable Alternative |
| :--- | :--- | :--- | :--- |
| **Runtime & Language** | **Node.js 22 LTS + TypeScript** | Shared language/types with Next.js & Expo; smooth setup on Windows | Python 3.12 + FastAPI |
| **Web Framework** | **Fastify** (or **Express 5**) | Lightweight, fast, built-in schema/OpenAPI support, low learning curve | NestJS (more opinionated/boilerplate) |
| **ORM & Migrations** | **Prisma** (or **Drizzle ORM**) | Type-safe queries, easy migrations, great DX for coordinating with DB teammate | SQLAlchemy + Alembic (if Python) |
| **Primary Database** | **PostgreSQL 16** | Strong relational integrity for enrolments/attendance/audit logs + `JSONB` for verification metadata; easy free hosting (Neon / Supabase / Docker) | MySQL 8 |
| **Ephemeral State / Rate Limit** | **Redis** *(optional in MVP)* | Fast QR nonce replay tracking & rate limiting; can fall back to PostgreSQL table in MVP to reduce infra overhead | PostgreSQL-only for MVP |
| **File / Object Storage** | **S3-Compatible Storage** (Cloudflare R2 / Supabase Storage / local MinIO) | Direct client uploads via presigned URLs so PDFs/images never bottleneck the API server | Local disk storage (dev-only) |
| **Validation & API Docs** | **Zod** + **Swagger/OpenAPI** | Runtime input validation + auto-generated API docs for Frontend Day 1 | Class-validator / OpenAPI |
| **Auth & Passkeys** | **JWT (Access + Refresh)** + **Argon2id** + **`@simplewebauthn/server`** | Stateless mobile/web compatibility + standards-compliant Passkey/WebAuthn verification | Lucia / Auth.js (web-heavy) |
| **Background Jobs** | **In-process event emitter** (MVP) -> **BullMQ / pg-boss** (Phase 6) | Zero extra infra for hackathon; clean upgrade path for scheduled reminders & email/push | Cron + worker service |

---

## 3. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Clients
        Web["Web App (Next.js - Phase 1)"]
        Mob["Android & iOS Apps (Expo - Phase 7)"]
    end

    subgraph Backend["SmartEdu Backend API (Modular Monolith - /api/v1)"]
        MW["Middleware: Auth JWT, RBAC, Rate Limit, Request Validation, Audit Context"]
        M1["Auth & Device Registry\n(JWT, Passkeys/WebAuthn, Recovery)"]
        M2["Academics & Admin\n(Depts, Courses, Enrolments)"]
        M3["SmartEdu Verify\n(QR Sessions, Nonces, Policy Engine)"]
        M4["Timetable & Calendars\n(Base Slots, Substitutions, Private Cal)"]
        M5["Assignments & Study Hub\n(Uploads, PYQs, Daily Class Notes)"]
        M6["Notifications & Audit\n(In-App, SSE/Push, Append-Only Logs)"]
    end

    subgraph Infra["Data & Infrastructure"]
        PG[("PostgreSQL\nCore Relational Data + Audit Logs")]
        RD[("Redis (Optional MVP)\nRate Limits & Nonce Cache")]
        S3[("Object Storage (R2 / S3)\nNotes, PYQs, Submissions, Whiteboard")]
        EXT["Push / Email Providers\n(VAPID, FCM/Expo, SMTP - Later)"]
    end

    Web --> MW
    Mob --> MW
    MW --> M1 & M2 & M3 & M4 & M5 & M6
    M1 & M2 & M3 & M4 & M5 & M6 --> PG
    M3 --> RD
    M5 --> S3
    Web -. "Presigned Upload/Download" .-> S3
    Mob -. "Presigned Upload/Download" .-> S3
    M6 --> EXT
```

---

## 4. Database Schema Plan (Backend + Database Coordination)

The Backend and Database workstreams should lock these core tables early in Phase 1. All timestamps must be stored in **UTC (`TIMESTAMPTZ`)**, and all primary keys should use **UUIDv7 / UUIDv4**.

### 4.1 Identity, Roles & Device Credentials
- **`users`**: `id`, `email` (unique), `roll_or_employee_id` (unique), `full_name`, `password_hash`, `role` (`STUDENT | TEACHER | ADMIN`), `department_id`, `is_active`, `created_at`, `updated_at`
- **`refresh_tokens`**: `id`, `user_id`, `token_hash`, `device_label`, `expires_at`, `revoked_at`, `created_at`
- **`webauthn_credentials`** *(Stretch / Agreed Policy: 1 primary device per student)*: `id`, `user_id`, `credential_id` (unique), `public_key`, `counter`, `transports`, `device_name`, `status` (`ACTIVE | REVOKED`), `registered_at`, `revoked_at`
  - **Key Constraint:** Partial unique index `UNIQUE (user_id) WHERE status = 'ACTIVE'` enforces the "one primary registered device per student" policy at the database level.
- **`device_recovery_requests`** *(Stretch / Phase 6)*: `id`, `user_id`, `reason`, `status` (`PENDING | APPROVED | REJECTED`), `reviewed_by`, `reviewed_at`, `created_at`

### 4.2 Academic Structure & Enrolments
- **`departments`**: `id`, `code` (unique), `name`
- **`courses`**: `id`, `department_id`, `code`, `name` (e.g., B.Tech CSE)
- **`semesters`**: `id`, `course_id`, `number`, `academic_year`, `is_current`
- **`class_groups`**: `id`, `semester_id`, `name` (e.g., "CSE-A")
- **`subjects`**: `id`, `department_id`, `semester_id`, `code`, `name`, `credits`
- **`course_offerings`**: `id`, `subject_id`, `class_group_id`, `teacher_id`, `academic_year` *(represents a specific teacher teaching a specific subject to a specific class group)*
- **`enrollments`**: `id`, `student_id`, `class_group_id`, `offering_id`, `enrolled_at`
  - **Key Constraint:** `UNIQUE (student_id, offering_id)`

### 4.3 SmartEdu Verify (Attendance)
- **`attendance_sessions`**: `id`, `offering_id`, `teacher_id`, `status` (`OPEN | CLOSED | CANCELLED`), `started_at`, `closed_at`, `qr_ttl_seconds` (default `30`), `late_after_minutes` (nullable), `policy_snapshot_json` (stores geofence/passkey requirements active when session started)
- **`attendance_challenges`**: `id`, `session_id`, `nonce` (unique), `issued_at`, `expires_at`
  - *(Note: Can be kept stateless via HMAC-signed tokens + a `used_nonces` table/Redis key per `(nonce, student_id)` to prevent replay while allowing multiple students in the same room to scan the same 30s classroom QR.)*
- **`attendance_records`**: `id`, `session_id`, `student_id`, `status` (`PRESENT | LATE | ABSENT | PENDING_REVIEW | CORRECTED | REJECTED | UNABLE_TO_VERIFY`), `marked_at`, `decision_reason`, `verification_method` (`QR_BASIC | QR_PASSKEY | MANUAL`), `signals_json` (optional GPS accuracy, IP subnet match, passkey verified bool), `risk_flags_json` (array of soft flags), `corrected_by`, `correction_reason`
  - **Key Constraint:** `UNIQUE (session_id, student_id)` — prevents duplicate attendance in the same session.
- **`attendance_disputes`** *(Stretch / Phase 6)*: `id`, `record_id`, `student_id`, `reason`, `status` (`OPEN | APPROVED | REJECTED`), `resolved_by`, `resolution_note`, `created_at`, `resolved_at`

### 4.4 Timetable & Dual Calendars
- **`timetable_slots`**: `id`, `offering_id`, `day_of_week` (`1..7`), `start_time`, `end_time`, `room`
- **`timetable_exceptions`**: `id`, `slot_id`, `effective_date`, `exception_type` (`SUBSTITUTION | ROOM_CHANGE | RESCHEDULED | CANCELLED`), `substitute_teacher_id` (nullable), `new_room`, `new_start_time`, `new_end_time`, `reason`, `updated_by`, `updated_at`
- **`institutional_events`**: `id`, `title`, `description`, `event_type` (`EXAM | HOLIDAY | EVENT | DEADLINE | ANNOUNCEMENT`), `starts_at`, `ends_at`, `scope_type` (`COLLEGE | DEPARTMENT | SEMESTER | CLASS_GROUP`), `scope_id` (nullable), `created_by`, `created_at`
- **`personal_events`** *(Stretch / Phase 6)*: `id`, `owner_user_id`, `title`, `notes`, `starts_at`, `ends_at`, `reminder_minutes_before`, `is_private` (default `true`), `created_at`, `updated_at`
  - **Privacy Rule:** Always queried with `WHERE owner_user_id = :authenticatedUserId`. No teacher/admin read path exists unless explicit sharing is built later.

### 4.5 Assignments & Submissions
- **`assignments`**: `id`, `offering_id`, `teacher_id`, `title`, `instructions`, `attachment_object_key`, `issued_at`, `due_at`, `allowed_mime_types` (array), `max_file_size_mb`, `allow_resubmission` (bool), `created_at`
- **`assignment_submissions`**: `id`, `assignment_id`, `student_id`, `file_object_key`, `original_filename`, `file_size_bytes`, `mime_type`, `status` (`SUBMITTED | LATE`), `submitted_at`, `reviewed_at`, `feedback`, `grade`
  - **Key Constraint:** `UNIQUE (assignment_id, student_id)` (updated in place if `allow_resubmission = true`, or versioned in Phase 6).

### 4.6 Study Hub & Daily Class Notes
- **`study_resources`**: `id`, `category` (`TEACHER_NOTE | PYQ | STUDENT_SHARED_NOTE | DAILY_CLASS_NOTE`), `title`, `description`, `subject_id`, `semester_id`, `class_group_id` (nullable), `academic_year` (for PYQs), `lecture_date` (for Daily Class Notes), `topic_tag`, `file_object_key`, `original_filename`, `mime_type`, `file_size_bytes`, `uploaded_by`, `moderation_status` (`APPROVED | PENDING | REJECTED | FLAGGED`), `created_at`
- **`resource_reports`** *(Stretch)*: `id`, `resource_id`, `reported_by`, `reason`, `status` (`OPEN | RESOLVED | DISMISSED`), `created_at`

### 4.7 Notifications & Audit Trail
- **`notifications`**: `id`, `user_id`, `type`, `title`, `body`, `metadata_json`, `read_at`, `created_at`
- **`notification_preferences`** *(Phase 6)*: `user_id`, `quiet_hours_start`, `quiet_hours_end`, `channels_json`
- **`push_subscriptions`** *(Phase 6)*: `id`, `user_id`, `platform` (`WEB | ANDROID | IOS`), `endpoint_or_token`, `keys_json`, `created_at`
- **`audit_logs`** *(Append-Only)*: `id`, `actor_id`, `actor_role`, `action`, `entity_type`, `entity_id`, `before_json`, `after_json`, `reason`, `ip_address`, `created_at`

---

## 5. Module-by-Module Backend Design

### 5.1 Authentication, RBAC & Course-Scoped Authorization `[MVP]`
1. **Authentication Flow:**
   - `POST /auth/login` verifies email/roll ID + password (`Argon2id`) and returns a short-lived **JWT access token** (15 min) + **refresh token** (7–30 days, stored hashed in `refresh_tokens`, rotated on refresh).
   - Web clients may store refresh tokens in `HttpOnly; Secure; SameSite=Lax` cookies; mobile clients use secure OS keychain + Bearer headers.
2. **Two-Layer Authorization Middleware:**
   - **Role Guard (`requireRole`):** Checks `STUDENT`, `TEACHER`, or `ADMIN`.
   - **Resource/Ownership Guard (`requireCourseAccess`):** Prevents horizontal privilege escalation (IDOR):
     - A teacher can only manage attendance, assignments, and grades for `course_offerings` where `teacher_id = req.user.id` (or an active substitution exists).
     - A student can only scan attendance, submit assignments, or view notes for offerings they are enrolled in.
     - Personal calendar events are strictly isolated to `owner_user_id = req.user.id`.

### 5.2 SmartEdu Verify --- Attendance Verification Engine `[MVP + Stretch]`

```mermaid
sequenceDiagram
    autonumber
    participant T as Teacher Client
    participant API as SmartEdu Backend
    participant S as Student Client

    T->>API: POST /attendance/sessions (offeringId)
    API->>API: Verify teacher owns offering, create OPEN session
    API-->>T: sessionId + initial signed QR token (TTL 30s)

    loop Every QR rotation interval (e.g., 25s before 30s expiry)
        T->>API: GET /attendance/sessions/:id/qr
        API->>API: Mint fresh nonce + HMAC-SHA256 signed QR payload
        API-->>T: qrPayload + expiresAt
    end

    S->>S: Scan QR displayed in classroom
    alt Passkey Mode Enabled (Stretch)
        S->>API: POST /attendance/verify/challenge (qrPayload)
        API-->>S: Fresh WebAuthn challenge bound to session + nonce
        S->>S: Local Biometric/PIN via OS Authenticator (Passkey)
        S->>API: POST /attendance/verify/submit (qrPayload + assertion + optional GPS)
    else Basic QR Mode (Hackathon MVP)
        S->>API: POST /attendance/verify/submit (qrPayload + optional GPS)
    end

    API->>API: Run Server Validation Pipeline (Signature, TTL, Enrolment, Dedup, Signals)
    API-->>S: Status: ACCEPTED | PENDING_REVIEW | UNABLE_TO_VERIFY | REJECTED + reason
    API-->>T: Live roster update (SSE / polling)
```

#### Server-Side QR Token Design
- Payload: `{ sid: sessionId, nonce: randomBytes(16), iat: epochSec, exp: epochSec + qrTtlSeconds }`.
- Signed with server secret (`HMAC-SHA256`) and encoded compactly (base64url) so the QR code remains low-density and fast to scan from the back of a classroom.
- **Configurable TTL:** Default **`30` seconds** (founder's original idea), configurable via environment variable (`ATTENDANCE_QR_TTL_SECONDS`) so the team can benchmark 15s/20s/30s. Include a small **3–5 second server grace window** after rotation to prevent false rejections caused by slow mobile networks.

#### Server-Side Validation Pipeline (Exact Order)
1. **Token Integrity:** Verify HMAC signature; reject malformed or tampered tokens (`REJECTED`).
2. **Session Active & Expiry:** Confirm `attendance_sessions.status === 'OPEN'` and `now <= token.exp + graceWindow` (`REJECTED: QR expired or session closed`).
3. **Enrolment Check:** Confirm student is enrolled in `session.offering_id` (`REJECTED: Not enrolled in this class`).
4. **Duplicate Check:** Confirm student does not already have a `PRESENT`, `LATE`, or `CORRECTED` record for `session_id` (return idempotent `ALREADY_MARKED` info).
5. **Passkey / Device Check *(Stretch)*:**
   - Verify student has an `ACTIVE` primary credential in `webauthn_credentials`.
   - Verify WebAuthn assertion via `@simplewebauthn/server` against the single-use challenge (`requireUserVerification: true`).
   - Reject replayed challenges and flag unexpected `signCount` regressions.
6. **Contextual Signals *(Optional / Non-Punitive)*:**
   - If GPS coordinates are provided and campus geofence is configured, compute Haversine distance factoring in reported GPS accuracy radius.
   - Compare observed request IP against configured institutional CIDR list.
   - **Fairness Rule (Blueprint Section 9):** Failed GPS or IP checks **never** auto-accuse cheating. Instead, record soft flags (`OUTSIDE_GEOFENCE`, `OFF_CAMPUS_IP`, `LOW_GPS_ACCURACY`) and—depending on session policy—either accept with a flag or set status to `PENDING_REVIEW` for teacher confirmation.
7. **Attendance Summary Service:**
   - Computes per-subject and overall `classesHeld`, `classesAttended` (`PRESENT` + `LATE` + approved `CORRECTED`), `classesMissed`, `percentage`, `isLowAttendance` (default `< 75%`, configurable), and `classesNeededToRecover` to reach the target percentage.
8. **Manual Corrections & Disputes:**
   - Teacher endpoint `PATCH /attendance/records/:recordId` requires a non-empty `reason` string, updates the record, and atomically writes an immutable entry to `audit_logs`.

### 5.3 Timetable, Substitutions & Dual Calendars `[MVP + Stretch]`
- **Effective Timetable Resolver:**
  - `GET /timetable?from=YYYY-MM-DD&to=YYYY-MM-DD` fetches the student's/teacher's base `timetable_slots` and merges any matching `timetable_exceptions` for each date.
  - Each returned class item includes a `changeInfo` object (`{ isModified, type, originalTeacher, substituteTeacher, originalRoom, newRoom, reason, updatedAt }`) so the UI clearly highlights **what changed and when**.
- **Substitution Workflow:**
  - Authorised Teacher/Admin submits `POST /timetable/exceptions`.
  - Backend validates permissions, saves the exception, writes an `audit_logs` entry, and dispatches `TIMETABLE_UPDATED` notifications to all students enrolled in that `offering_id` (and to the substitute teacher).
- **Institutional vs Personal Calendar:**
  - `GET /calendar/institutional` filters `institutional_events` by the user's college, department, semester, and class group.
  - `GET/POST/PATCH/DELETE /calendar/personal` *(Stretch)* strictly scopes all queries to `owner_user_id = req.user.id`. If the frontend requests a merged calendar view, each item carries `source: "INSTITUTIONAL" | "PERSONAL"` and `isPrivate: boolean`.

### 5.4 Assignments & Classwork `[MVP]`
- **Direct-to-Storage Upload Flow (Safe & Scalable):**
  1. Teacher creates assignment (`POST /assignments`) with `dueAt`, `allowedMimeTypes` (default: `application/pdf`, `image/png`, `image/jpeg`, `.docx`), `maxFileSizeMb` (default `15 MB`), and `allowResubmission`.
  2. Student requests upload permission (`POST /assignments/:id/submissions/presign`) with `{ filename, mimeType, fileSizeBytes }`.
  3. Backend validates enrolment, MIME allowlist, size limit, and resubmission policy, then returns a short-lived (5 min) presigned `PUT` URL with a server-generated storage key (`submissions/{assignmentId}/{studentId}/{uuid}.{ext}`).
  4. Student uploads file directly to S3/R2, then calls `POST /assignments/:id/submissions/confirm`.
  5. Backend verifies object existence in storage, stamps server UTC `submittedAt`, and classifies status as `SUBMITTED` (`submittedAt <= dueAt`) or `LATE` (`submittedAt > dueAt`).
- **Teacher Submission Matrix:**
  - `GET /assignments/:id/submissions` left-joins `enrollments` with `assignment_submissions` so the teacher immediately sees every student categorized as **Submitted**, **Late**, or **Pending**, plus summary counts.

### 5.5 Study Hub & Daily Class Notes (Whiteboard / Smartboard) `[MVP + Stretch]`
- Backed by a unified `study_resources` module with category-specific rules:
  - **`TEACHER_NOTE` `[MVP]`:** Uploaded by Teachers/Admins; auto-approved; filterable by semester, subject, topic, date.
  - **`PYQ` `[MVP]`:** Uploaded by Admins/Teachers; indexed by `academic_year`, `semester_id`, `subject_id`.
  - **`DAILY_CLASS_NOTE` `[Stretch / MVP-ready]`:** Uploaded by Teachers after class (whiteboard PDF/image) tagged with `subject_id`, `class_group_id`, and `lecture_date`. Enables the exact blueprint navigation: *Study -> Daily Class Notes -> Subject -> Date*.
    - *Future Smartboard Hook (Phase 6):* Reserve an adapter interface (`POST /integrations/smartboard/ingest`) behind an API key so college smartboard software can auto-push exports later without changing the core schema.
  - **`STUDENT_SHARED_NOTE` `[Stretch]`:** Uploaded by Students; supports configurable moderation (`moderation_status = 'PENDING'` by default, or `'APPROVED'` with `POST /study-hub/resources/:id/report` moderation queue).
- **Secure Downloads:** Files are stored in a **private** bucket; `GET /study-hub/resources/:id/download` verifies role/enrolment access and returns a short-lived (5 min) signed download URL with safe `Content-Disposition` headers.

### 5.6 Notifications & Reminders `[MVP Basic + Phase 6 Full]`
- **Event Dispatcher:** Internal domain events (`TIMETABLE_SUBSTITUTION`, `ASSIGNMENT_CREATED`, `SUBMISSION_CONFIRMED`, `LOW_ATTENDANCE_ALERT`, `ATTENDANCE_SESSION_OPENED`, `STUDY_RESOURCE_ADDED`, `EVENT_ANNOUNCED`) create records in `notifications`.
- **Hackathon MVP Delivery:** In-app notification center (`GET /notifications`, unread badge count, mark-as-read) + optional **SSE endpoint** (`GET /notifications/stream`) for instant live updates during the demo.
- **Post-Hackathon Delivery (Phase 6):** Background worker (`BullMQ` / `pg-boss`) for scheduled assignment deadline reminders (e.g., 24h & 2h before `due_at`), quiet hours enforcement, Web Push (VAPID), Email, and Expo/FCM native mobile push.

### 5.7 Future Course-Aware AI Study Assistant Readiness `[Phase 6]`
- Do **not** build the AI assistant in the hackathon MVP, but keep the backend cleanly prepared:
  - Every `study_resources` row already carries `subject_id`, `semester_id`, `moderation_status`, and `category`.
  - In Phase 6, add an async ingestion job that extracts text/chunks from `APPROVED` `TEACHER_NOTE`, `PYQ`, and `DAILY_CLASS_NOTE` files into `pgvector`, strictly filtering retrieval queries by the student's enrolled `subject_id`s and returning `(resource_id, page_number, snippet)` citations.

---

## 6. REST API Endpoint Contract (`/api/v1`)

> Share this contract with the Frontend team in Phase 0/1 so screens can be built against mocked or live endpoints in parallel.

### Auth & Devices
| Method | Endpoint | Roles | Priority | Description |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/auth/login` | Public | **MVP** | Authenticate with email/roll ID + password; issue tokens |
| `POST` | `/auth/refresh` | Authenticated | **MVP** | Rotate refresh token and issue new access token |
| `POST` | `/auth/logout` | Authenticated | **MVP** | Revoke active refresh token |
| `GET` | `/auth/me` | Authenticated | **MVP** | Current user profile, role, department, and active enrolments |
| `POST` | `/auth/passkeys/register/options` | Student | **Stretch** | Begin WebAuthn primary device registration |
| `POST` | `/auth/passkeys/register/verify` | Student | **Stretch** | Complete registration (enforces 1 active device/student) |
| `POST` | `/auth/device-recovery` | Student | **Phase 6** | Request lost-device revocation & re-enrollment |
| `PATCH` | `/admin/device-recovery/:id` | Admin | **Phase 6** | Approve/reject recovery, revoke old credential + audit log |

### Dashboards & Academics
| Method | Endpoint | Roles | Priority | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/dashboard/student` | Student | **MVP** | Aggregated today's classes, attendance %, upcoming deadlines, unread notifications |
| `GET` | `/dashboard/teacher` | Teacher | **MVP** | Assigned classes, today's sessions, pending assignment reviews |
| `GET` | `/academics/my-offerings` | Student, Teacher | **MVP** | Enrolled subjects (student) or assigned courses (teacher) |
| `GET` | `/academics/offerings/:id/roster` | Teacher, Admin | **MVP** | Student roster for a class/subject offering |
| `POST/PATCH` | `/admin/users`, `/admin/academics/*` | Admin | **Stretch/P6** | Manage accounts, departments, courses, subjects, enrolments |

### SmartEdu Verify (Attendance)
| Method | Endpoint | Roles | Priority | Description |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/attendance/sessions` | Teacher | **MVP** | Start an attendance session for an offering |
| `GET` | `/attendance/sessions/:id/qr` | Teacher | **MVP** | Fetch fresh short-lived signed QR token (30s default) |
| `POST` | `/attendance/sessions/:id/close` | Teacher | **MVP** | Close session & mark remaining unscanned students `ABSENT` |
| `GET` | `/attendance/sessions/:id/records` | Teacher, Admin | **MVP** | View live attendance status list & flagged attempts |
| `POST` | `/attendance/verify/challenge` | Student | **Stretch** | Get WebAuthn challenge bound to scanned QR token |
| `POST` | `/attendance/verify/submit` | Student | **MVP** | Submit scanned QR (+ optional passkey assertion & GPS) |
| `GET` | `/attendance/me/summary` | Student | **MVP** | Overall & subject-wise totals, %, low-attendance alerts |
| `GET` | `/attendance/me/subjects/:subjectId` | Student | **MVP** | Session-by-session history for one subject |
| `PATCH` | `/attendance/records/:recordId` | Teacher, Admin | **MVP/Stretch** | Authorised manual correction (requires `reason`, audited) |
| `POST` | `/attendance/disputes` | Student | **Phase 6** | Submit attendance dispute for teacher review |

### Timetable & Calendars
| Method | Endpoint | Roles | Priority | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/timetable` | Student, Teacher | **MVP** | Effective daily/weekly timetable with substitution diffs |
| `POST` | `/timetable/exceptions` | Teacher*, Admin | **Stretch** | Publish substitution, room change, or cancellation + notify |
| `GET` | `/calendar/institutional` | Authenticated | **MVP** | College/dept/class exams, holidays, events, deadlines |
| `POST` | `/calendar/institutional` | Admin, Teacher* | **MVP** | Create official event/announcement |
| `GET/POST/PATCH/DELETE` | `/calendar/personal` | Student | **Phase 6** | Private personal calendar (strict owner isolation) |

### Assignments & Submissions
| Method | Endpoint | Roles | Priority | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/assignments` | Student, Teacher | **MVP** | List assignments filterable by subject & status |
| `POST` | `/assignments` | Teacher | **MVP** | Publish assignment with due date & file rules |
| `GET` | `/assignments/:id` | Student, Teacher | **MVP** | Assignment details, instructions, and student's own status |
| `POST` | `/assignments/:id/submissions/presign` | Student | **MVP** | Validate file metadata & get presigned upload URL |
| `POST` | `/assignments/:id/submissions/confirm` | Student | **MVP** | Finalize submission (server marks `SUBMITTED` or `LATE`) |
| `GET` | `/assignments/:id/submissions` | Teacher | **MVP** | Full roster view split into `SUBMITTED`, `LATE`, `PENDING` |
| `PATCH` | `/assignments/submissions/:subId/review` | Teacher | **Stretch** | Add review feedback / grade |

### Study Hub & Daily Class Notes
| Method | Endpoint | Roles | Priority | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/study-hub/resources` | Authenticated | **MVP** | Search/filter Teacher Notes, PYQs, Shared Notes, Daily Class Notes |
| `POST` | `/study-hub/resources/presign` | Teacher, Admin, Student* | **MVP** | Validate role & file limits; get presigned upload URL |
| `POST` | `/study-hub/resources` | Teacher, Admin, Student* | **MVP** | Save resource metadata (category, subject, year/date, topic) |
| `GET` | `/study-hub/resources/:id/download` | Authenticated | **MVP** | Return short-lived signed download URL after access check |
| `POST` | `/study-hub/resources/:id/report` | Student, Teacher | **Stretch** | Report inappropriate/incorrect student-shared note |
| `PATCH` | `/study-hub/resources/:id/moderate` | Teacher, Admin | **Stretch** | Approve or reject pending/flagged student-shared notes |

### Notifications & Audit
| Method | Endpoint | Roles | Priority | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/notifications` | Authenticated | **MVP** | Paginated in-app notifications + unread count |
| `PATCH` | `/notifications/:id/read` | Authenticated | **MVP** | Mark notification as read |
| `GET` | `/notifications/stream` | Authenticated | **Stretch** | Server-Sent Events stream for real-time updates |
| `GET` | `/admin/audit-logs` | Admin | **Stretch/P6** | Filterable audit trail (attendance edits, substitutions, recoveries) |

---

## 7. Security, Privacy & Reliability Controls

| Area | Backend Control |
| :--- | :--- |
| **Biometric Privacy** | Zero raw biometric data ever touches the backend; only WebAuthn public keys & signed assertions are stored/verified. |
| **Replay & Brute-Force Protection** | Rate limit `/auth/login` (e.g., 10 req/min/IP) and `/attendance/verify/submit` (e.g., 15 req/min/user); enforce server-side QR expiry + unique `(session_id, student_id)`. |
| **File Upload Safety** | Strict MIME + extension allowlist (PDF, PNG, JPG, DOCX, PPTX), max file size enforcement (e.g., 15 MB), random UUID object keys, private storage buckets, and `Content-Disposition: attachment` where appropriate. |
| **Data Isolation** | Parameterized ORM queries everywhere; strict course-enrolment checks; zero admin/teacher access to `personal_events`. |
| **Auditability** | Append-only `audit_logs` on manual attendance corrections, timetable substitutions, credential revocations, and moderation actions. |
| **Error Format Consistency** | Uniform JSON error envelope `{ error: { code, message, details? } }` with clear HTTP status codes (`400`, `401`, `403`, `404`, `409`, `422`, `429`) so Frontend can render clean error states. |
| **Cross-Platform Readiness** | Strict CORS config for web origins, bearer-token support for mobile clients, standard ISO-8601 UTC dates in all responses. |

---

## 8. Suggested Backend Repository Layout

```text
backend/
├── prisma/
│   ├── schema.prisma          # Shared source of truth with Database teammate
│   ├── migrations/
│   └── seed.ts                # Deterministic hackathon demo data
├── src/
│   ├── config/                # Env validation (Zod), security & policy defaults
│   ├── common/
│   │   ├── middleware/        # authGuard, roleGuard, courseAccessGuard, rateLimiter
│   │   ├── errors/            # Typed AppError + global error handler
│   │   ├── storage/           # S3/R2 presigned URL client
│   │   └── audit/             # appendAuditLog() helper
│   ├── modules/
│   │   ├── auth/              # Login, refresh, WebAuthn passkeys, recovery
│   │   ├── academics/         # Offerings, enrolments, rosters, dashboards
│   │   ├── attendance/        # QR token signer, session lifecycle, verify engine
│   │   ├── timetable/         # Base slots, exceptions/substitutions, effective view
│   │   ├── calendar/          # Institutional & private personal calendars
│   │   ├── assignments/       # Assignments, presigned submissions, roster matrix
│   │   ├── study-hub/         # Notes, PYQs, shared notes, daily class notes
│   │   └── notifications/     # Event dispatcher, inbox API, SSE stream
│   ├── app.ts                 # Framework wiring, Swagger docs, healthcheck
│   └── server.ts              # Process entrypoint
├── tests/
│   ├── unit/                  # QR expiry, attendance % math, late submission logic
│   └── integration/           # Full API flows (attendance scan, assignment submit)
├── docker-compose.yml         # Local Postgres + MinIO (+ optional Redis) for Windows dev
└── .env.example
```

---

## 9. Phased Implementation Roadmap (Aligned with Blueprint Section 11)

### Phase 0: Alignment & Contracts (Day 0 / Pre-Build)
- Finalize stack (confirm Node.js + TypeScript + Fastify/Express + Prisma + PostgreSQL).
- Agree on the OpenAPI contract (Section 6) with Frontend and schema (Section 4) with Database.
- Lock hackathon defaults for open decisions (Section 10 below).

### Phase 1: Backend Foundation
- Set up repo, `docker-compose.yml` (Postgres + MinIO for Windows laptops), Prisma schema & initial migration.
- Implement `/health`, Auth (`login`, `refresh`, `me`), RBAC middleware, global error handler, and Swagger UI at `/docs`.
- Build `prisma/seed.ts` with safe mock data: 1 department, 2 semesters, 4–5 subjects, 2 teachers, 10 students, base timetable, sample events, and sample notes/PYQs.

### Phase 2: Academic Essentials (Timetable, Calendar & Notifications)
- Build student & teacher dashboard aggregation endpoints.
- Implement effective timetable resolver + institutional calendar endpoints.
- Implement in-app notifications inbox + internal event dispatcher.
- *(Stretch)* Add timetable substitution endpoint (`POST /timetable/exceptions`) triggering live notifications.

### Phase 3: SmartEdu Verify (Attendance MVP)
- Build teacher session start, rotating HMAC-signed 30s QR endpoint, and session close.
- Build student verification endpoint with full server-side validation (signature, expiry, enrolment, duplicate check).
- Build student attendance summary (overall %, subject-wise %, low-attendance alert) and teacher live roster view.
- Add audited manual attendance correction (`PATCH /attendance/records/:id`).
- *(Stretch)* Integrate `@simplewebauthn/server` passkey registration + verification challenge and optional GPS/IP contextual flags.

### Phase 4: Assignments & Study Hub
- Set up presigned S3/R2 (or MinIO) upload/download service with MIME & file-size validation.
- Build teacher assignment creation, student upload/confirm (`SUBMITTED`/`LATE`), and teacher submission status matrix.
- Build Study Hub listing/filtering/download for Teacher Notes and PYQs.
- *(Stretch)* Enable Daily Class Notes upload (by subject + lecture date) and Student Shared Notes with reporting/moderation.

### Phase 5: Integration, Testing & Demo Polish
- Write integration tests covering the core demo journeys (login -> QR session -> scan -> summary -> timetable -> assignment submit -> Study Hub download).
- Verify all error states (expired QR, wrong class, duplicate scan, late assignment, oversized file) return clean messages for the UI.
- Deploy backend + PostgreSQL + object storage to a reliable staging URL for live hackathon judging (e.g., Render / Railway / Fly.io + Neon / Supabase + Cloudflare R2).

### Phase 6–7: Post-Hackathon Hardening & Cross-Platform Expansion
- Complete Passkey recovery workflow, campus geofence/IP tuning, and attendance dispute flow.
- Add private personal calendar, scheduled reminder worker (`BullMQ`/`pg-boss`), quiet hours, and Web/FCM/Expo push notifications.
- Explore college smartboard export APIs for automatic Daily Class Notes capture.
- Add course-grounded AI Study Assistant (`pgvector` + permission-checked RAG with citations).
- Validate Android & iOS (Expo) clients against the exact same `/api/v1` API.

---

## 10. Open Decisions & Recommended Hackathon Defaults

To prevent the team from getting blocked on Blueprint Section 13's open questions, adopt these **reversible defaults** via config/env variables until formally changed:

| Blueprint Question | Recommended Hackathon Default | Configurable? |
| :--- | :--- | :--- |
| **Backend & DB stack (#13)** | Node.js + TypeScript + Fastify/Express + Prisma + PostgreSQL | Lock in Phase 0 |
| **QR lifetime (#3)** | **30 seconds** + 4s server grace window | Yes (`ATTENDANCE_QR_TTL_SECONDS`) |
| **Biometrics / Passkeys (#4)** | Basic QR in MVP core; WebAuthn Passkey in Stretch (never raw biometrics) | Feature flag (`REQUIRE_PASSKEY`) |
| **1 primary device/student (#5)** | Enforced via partial unique DB index when Passkeys are enabled | Yes |
| **Geofence & IP checks (#6)** | Optional soft contextual signals in Stretch; never hard-block in MVP | Feature flag (`ENABLE_GEO_SIGNALS`) |
| **Attendance statuses (#7)** | `PRESENT`, `LATE`, `ABSENT`, `PENDING_REVIEW`, `CORRECTED` | Enum in schema |
| **Timetable substitution permissions (#8)** | Admin + assigned Teacher for their own offering | Role/ownership guard |
| **File types & size limits (#9)** | PDF, PNG, JPG, DOCX, PPTX; max **15 MB** per file | Env config |
| **Student-shared notes moderation (#10)** | `PENDING` approval by default (or `APPROVED` + report queue for faster demo) | Feature flag |
| **Sample demo data (#14)** | 100% synthetic student/teacher names & open-license sample PDFs | `prisma/seed.ts` |
