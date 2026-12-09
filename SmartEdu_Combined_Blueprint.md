# SmartEdu --- Combined Product Blueprint

**Smart Education • Smarter Campus**

> **Purpose:** Team-shareable blueprint combining the founder's original
> SmartEdu idea with the expanded SmartEdu Project Blueprint.\
> **Project stage:** College hackathon prototype / planning.\
> **Team:** 5 members; workstreams are Frontend, Backend and Database.\
> **Prepared:** 8 December 2026.

------------------------------------------------------------------------

## 1. Executive summary

**SmartEdu** is a unified smart-college platform for students, teachers
and college administrators. It brings attendance, timetable updates,
academic calendars, assignments, notes, previous-year question papers,
classroom learning records, notifications and student-shared study
material into one connected system.

The founder's original idea focuses on: - Reducing proxy attendance
through verification and short-lived QR attendance. - Giving students
one reliable place to check classes, faculty substitutions, exams,
holidays and events. - Making assignment distribution, submission and
tracking easier. - Organising teacher notes, previous-year papers and
student-created notes in one Study area. - Saving classroom
whiteboard/smartboard content so students who miss a class can catch up2
later.

The expanded blueprint adds a more careful security and privacy
architecture for attendance, role-based dashboards, personal calendars,
reminders, audit trails, recovery processes and a future course-aware AI
study assistant.

**Product promise: One campus. One platform. Smarter education.**

## 2. Vision and product principles

### Vision

Create a dependable digital academic ecosystem where students manage
college learning and schedules, teachers manage classroom workflows, and
administrators maintain accurate institutional information.

### Goals

1.  Make attendance more reliable and harder to misuse casually.
2.  Give students timely academic updates.
3.  Centralise learning resources and coursework.
4.  Reduce repetitive manual work for teachers.
5.  Protect student information through role-based access.
6.  Build a foundation that can grow beyond a hackathon prototype.

### Principles

-   Simple, student-friendly and accessible UI.
-   Role-based access for students, teachers and administrators.
-   Attendance decisions and business rules validated by the backend,
    not trusted to frontend code alone.
-   Privacy-first handling of face, fingerprint, location and device
    data.
-   Clear explanations, correction routes and supervised alternatives
    when verification fails.
-   Modular architecture so features can be built independently.

## 3. Users and roles

### Student

Students can: - Sign in and view a personalised dashboard. - Complete
attendance verification and scan a teacher-generated QR code. - View
subject-wise and overall attendance, including low-attendance alerts. -
See upcoming classes, timetable changes and faculty substitutions. -
Receive notifications about important changes. - View college events,
exams, holidays and deadlines. - Maintain a private personal calendar,
if enabled. - View and submit assignments. - Access teacher-uploaded
notes and study material. - Browse semester-wise and subject-wise
previous-year questions. - Upload and share their own notes, subject to
moderation. - Access saved classroom notes/whiteboard content. - Use a
course-aware AI study assistant in a future phase.

### Teacher

Teachers can: - View assigned courses, classes and student rosters. -
Start and close attendance sessions and display a temporary QR
challenge. - Review attendance results and flagged cases. - Make
authorised attendance corrections with a reason recorded in an audit
trail. - Publish assignments with instructions and due dates. - Review
submissions and see who has submitted. - Upload notes, PDFs and course
materials. - Upload or publish daily classroom whiteboard/smartboard
notes. - Submit timetable changes or faculty substitution information,
subject to permissions. - Publish course announcements where enabled.

### College administrator

Proposed capabilities requiring institutional confirmation: - Manage
student and teacher accounts. - Manage departments, courses, semesters,
subjects and class groups. - Maintain official timetable and academic
calendar. - Manage events, holidays, examinations and announcements. -
Configure attendance rules and verification policies. - Review
attendance reports and audit history. - Manage device
replacement/recovery approvals and permissions.

## 4. Main product modules

### 4.1 Smart attendance --- SmartEdu Verify

**Original concept** 1. Teacher selects a class and subject. 2. Teacher
generates a QR code for the active class. 3. QR code is valid for a
short period --- the original idea suggested **30 seconds**. 4. Student
opens SmartEdu and completes identity/user verification. 5. Student
scans the QR code using the in-app scanner. 6. System validates the
attempt and records attendance. 7. Student can view attendance records
and percentage.

The original concept mentioned both face verification and fingerprint
verification before scanning. This is retained as the initial idea, but
the recommended implementation is privacy-preserving device verification
rather than collecting raw biometric data centrally.

**Expanded SmartEdu Verify design** - Student account and course
enrolment. - Short-lived, server-validated QR challenge. - One enrolled
primary device credential per student (marked agreed in the detailed
blueprint). - Passkey/WebAuthn challenge signed by the enrolled
authenticator, with local user verification such as fingerprint, face
unlock or device PIN. - Optional permission-based location/geofence
evidence. - Server-observed network/IP context, compared with
institution-approved network settings. - Duplicate, replay, timing and
unusual-activity checks. - Human review for uncertain or disputed cases.

**Proposed attendance flow** 1. An authorised teacher starts an
attendance session for a class and subject. 2. Backend creates a fresh,
short-lived QR challenge tied to that session. 3. QR code is displayed
in the classroom. 4. Student signs in and scans the QR code. 5. App
requests the enrolled authenticator/passkey to verify the user locally
and sign a fresh challenge. 6. If permitted and configured, app submits
location evidence and server records network context. 7. Backend checks
session status, expiry, token validity, nonce reuse, enrolment,
duplicate submissions and policy rules. 8. Backend returns **Accepted**,
**Pending Review**, **Unable to Verify** or **Rejected**, with an
appropriate reason. 9. Student and teacher see the relevant status.
Corrections and exceptions are controlled and audited.

**QR timing note** - Original founder idea: **30 seconds**. - The
blueprint mentions **10--20 seconds** only as an example, not an agreed
setting. - Final QR lifetime and rotation behaviour must be tested. The
server must enforce expiry; a frontend countdown alone is not security.

**Attendance dashboard** - Classes held per subject. - Classes attended
and missed. - Subject-wise and overall attendance percentage. - Present,
late, absent, pending-review or corrected status where policy supports
it. - Low-attendance warnings and clear guidance about improving
attendance.

**Limits and fairness:** No single signal proves that the enrolled
student is physically present. A QR can be relayed live; a phone can be
lent; GPS can be inaccurate or manipulated; campus IP addresses can be
shared. A failed GPS or network check should not automatically mean
cheating. Technical failures need retry or supervised alternatives, and
disputed cases need a fair review route.

### 4.2 Calendar, timetable and live schedule updates

**Institutional calendar** - Examination dates. - Holidays. - College
events and functions. - Important academic dates, deadlines and
announcements.

Official events are maintained by authorised staff and can target the
whole college, a department, semester or class.

**Private personal calendar** The expanded blueprint proposes a separate
personal calendar: - Students can add study plans, reminders and
personal events. - Personal events are private by default. - Teachers
and administrators should not see private events unless the student
explicitly shares them.

If both calendars appear together, each event should clearly show
whether it is an official college event or a private personal event.

**Timetable** Display day/date, class time, subject, faculty, room and
class group/semester.

**Faculty substitution example** - A scheduled teacher is absent. - An
authorised teacher/admin updates the timetable with the replacement
faculty or revised class details. - The central timetable updates. -
Affected students receive an in-app notification (and push notification
where supported). - The change shows what changed and when.

### 4.3 Assignments and classwork

Teachers can create assignments with a title, subject, instructions,
attachments, issue date and submission deadline; specify accepted
formats; view submissions and pending students; and review submitted
work.

Students can view assignments by subject, see instructions and due
dates, upload work, check submission status/time and receive deadline
reminders. Replacing a submission depends on teacher rules.

Teacher view should distinguish **Submitted**, **Pending** and **Late**.

### 4.4 Study Hub --- all learning resources in one place

The original idea groups assignments, notes, previous-year questions and
student-shared notes into one main **Study** section.

**A. Teacher Notes** - Teachers upload PDFs, documents, images or
approved resources. - Materials are organised by subject, semester and
date/topic. - Students can open or download them.

**B. Previous-Year Questions (PYQs)** - Organised by academic year,
semester and subject. - Admin/teacher permissions control uploads and
updates.

**C. Student Shared Notes** - Students upload notes they created. -
Notes are tagged by subject, semester and topic. - Other students browse
approved notes. - Reporting/moderation may be needed for incorrect,
duplicate or inappropriate uploads.

**D. Assignments and Classwork** - Assignment details, due dates,
uploads and submission tracking are accessible from Study. - Dashboard
can show upcoming deadlines as shortcuts while the full library stays
inside Study.

**Suggested Study Hub navigation:** Assignments · Teacher Notes ·
Previous-Year Questions · Student Shared Notes · Daily Class Notes.

### 4.5 Smartboard / classroom whiteboard notes

**Original concept:** SmartEdu will be available on the college
classroom smartboard. Teacher writing/teaching content on the digital
whiteboard should be saved and linked to class, subject and date.
Students who miss a class can open **Study → Daily Class Notes → Subject
→ Date**.

**Practical stages** - **Hackathon prototype:** Teacher exports or
uploads a whiteboard PDF/image after class, selects class, subject and
lecture date, and publishes it in Daily Class Notes. - **Future
integration:** Connect directly with college smartboard
software/hardware and save content automatically or through a
teacher-controlled action.

Automatic capture depends on the actual smartboard brand, software and
export/API support. It should not be assumed to work with every
smartboard.

### 4.6 Notifications and reminders

Potential notifications: - Timetable or faculty substitution. - Upcoming
class or room change. - Attendance session opening, where appropriate. -
Low attendance warning. - New assignment and approaching deadline. - New
teacher notes or PYQs. - Exam, holiday or college event announcement. -
Submission confirmation.

The expanded blueprint proposes configurable reminders, quiet hours and
notification preferences. Channels may include in-app, web push, email
and later native mobile push. Final channels need selection.

### 4.7 Future course-aware AI Study Assistant

A future assistant could answer from approved course materials, explain
difficult topics, summarise notes, generate practice questions, help
exam revision and show which document/section supports an answer. It
should say when course material is insufficient.

"Local AI model" needs clarification: on-device, institution-hosted or
private hosted inference. Build this after core content, permissions and
academic workflows are reliable.

## 5. Proposed application navigation

### Student app

**Primary navigation:** Home · Attendance · Calendar · Study · Profile

**Dashboard shortcuts:** Scan Attendance · Today's Timetable ·
Attendance Summary · Upcoming Exams/Events · Recent Notifications ·
Upcoming Assignments

**Study section:** Assignments · Teacher Notes · Previous-Year Questions
· Student Shared Notes · Daily Class Notes

### Teacher portal

Dashboard · My Classes · Attendance · Assignments · Notes & Materials ·
Daily Class Notes · Timetable · Notifications · Profile

### Admin portal

Dashboard · Students & Teachers · Departments & Courses · Subjects &
Semesters · Timetable · Academic Calendar · Announcements · Attendance
Policies & Reports · Audit / Administration

These are proposed navigation structures and can be refined during UI/UX
design.

## 6. Platform strategy and technical direction

The team's overall platform goal is **Web + Android + iOS**.

The detailed blueprint records a **web-first development sequence**,
followed by Android and iOS once the web app is functional. This is a
practical way to validate the product and backend before adding native
app complexity. The final delivery expectation remains cross-platform;
the team should confirm the release sequence.

**Suggested architecture** - Web client. - Android client (later
phase). - iOS client (later phase). - Shared backend API and business
logic. - Central relational database. - Secure file/object storage for
notes, assignments and PYQs. - Authentication and role-based
authorisation. - Notification service. - Audit/event records. -
Attendance verification service.

**Technology status:** No final stack is confirmed in the detailed
blueprint. Firebase services were examples only.

A possible direction discussed in team planning: - Mobile: React
Native + Expo + TypeScript. - Web: Next.js + React + TypeScript. -
Backend/database: to be finalised by backend and database members. -
Design: Google Stitch + Figma. - Collaboration/version control: GitHub.

Treat this as a working proposal, not a final technical decision.

## 7. UI/UX design direction

The frontend design owner creates a consistent, implementable design
system and screen flows.

**Visual direction** - Futuristic, modern, professional and minimal. -
Both Dark Mode and Light Mode. - Student app first. - Consistent
spacing, typography, cards, icons and navigation. - Accessible contrast
and readable text. - Reusable components and responsive layouts.

**Proposed design tokens**

  Token          Dark mode                 Light mode
  -------------- ------------------------- ------------------------
  Background     `#0B1630`                 `#F4F7FC`
  Card surface   `#142544`                 `#FFFFFF`
  Primary        `#1769E8`                 `#1769E8`
  Accent         `#20BCEB`                 `#20BCEB`
  Text           White / muted blue-grey   Dark navy / muted grey

Typography: Inter (proposed). Spacing: 8px base system (proposed). Card
radius: approximately 12--16px (proposed).

**Student app screen inventory** 1. Splash screen. 2. Login / account
access. 3. Student dashboard. 4. QR scanner. 5. Verification /
attendance result. 6. Attendance overview. 7. Subject-wise attendance
detail. 8. Institutional calendar. 9. Personal calendar. 10.
Daily/weekly timetable. 11. Timetable change detail. 12. Study Hub. 13.
Assignment list and detail. 14. Assignment upload/submission status. 15.
Teacher Notes library and viewer. 16. Previous-Year Questions library
and viewer. 17. Student Shared Notes library. 18. Upload Shared Notes.
19. Daily Class Notes by subject/date. 20. Notifications. 21. Profile
and account settings. 22. Device/passkey status and replacement request.
23. Theme settings (Dark/Light).

**Design workflow** 1. Generate initial UI concepts in Google Stitch. 2.
Refine layouts and components in Figma. 3. Build a reusable design
system. 4. Create Dark and Light variants with matching layouts. 5. Link
screens in an interactive prototype. 6. Prepare measurements, assets,
colours and component specs for developers.

## 8. Team structure and responsibilities

**Team size:** 5 members. **Experience:** Intermediate. **Development
device:** Windows laptop.

The team has divided work into three broad areas:

### Frontend

-   Student app UI/UX and screen implementation.
-   Teacher/admin web interfaces.
-   Navigation and responsive layouts.
-   Connecting screens to backend APIs.
-   Loading, empty, error and success states.
-   Accessibility and frontend testing.

**Current user's design responsibility:** Use Google Stitch and Figma to
design the SmartEdu Student App in both Dark and Light Mode, then
progress to teacher/admin interfaces.

### Backend

-   Authentication and role-based access.
-   API design and implementation.
-   Attendance session and QR challenge logic.
-   Passkey/WebAuthn verification integration, if adopted.
-   Timetable, calendar, assignment and notification services.
-   Server-side validation, audit events and business rules.

### Database

-   Data model and schema.
-   Users, roles, courses, subjects and enrolments.
-   Attendance sessions and records.
-   Timetable and calendar events.
-   Assignments, submissions and learning resources.
-   Permissions, indexes, backups and retention design.

Because the team has five members but three workstreams, individual
ownership and cross-support should be assigned explicitly. Database
design must be coordinated with backend API requirements and frontend
screen data needs.

## 9. Security, privacy and responsible attendance design

### Recommended biometric approach

The original idea mentions face and fingerprint verification. The
expanded blueprint recommends avoiding central collection of raw face
images or fingerprint templates.

A privacy-preserving approach: - Phone performs local user verification
using its supported authenticator. - Device may use fingerprint, face
unlock or device PIN. - SmartEdu receives a cryptographic verification
result/signature, not the biometric itself. - SmartEdu stores the
authenticator's public key and required credential metadata. - Server
validates a fresh challenge and signature.

A passkey proves control of an enrolled authenticator and successful
local user verification; it does not prove beyond doubt which human is
holding the phone. A device PIN may be used instead of fingerprint/face
depending on platform.

### Location and network signals

-   Location permission may provide coordinates and an accuracy
    estimate.
-   Server can observe public network/IP context.
-   Browser generally cannot reliably provide Wi-Fi SSID.
-   Many students may share a campus public IP.
-   GPS can be inaccurate indoors or manipulated.
-   Geofence and network context are supporting evidence, not absolute
    proof.

### QR security

-   QR tokens must be short-lived and validated by the server.
-   Use a unique nonce or one-time challenge to reduce replay.
-   Enforce expiry, session status, enrolment and duplicate checks on
    the backend.
-   A short expiry cannot completely prevent live QR relay.

### Fairness and recovery

-   Failed GPS, Wi-Fi or biometric prompt is not automatic proof of
    cheating.
-   Provide retry and supervised attendance alternatives.
-   Allow students to dispute or correct attendance.
-   Manual changes require authorised access, a reason and an audit
    record.
-   Lost-device recovery should verify identity independently, revoke
    the old credential and register the replacement with an audit trail.

### Data protection

Collect only required data; restrict access by role/course; define
retention and deletion periods; protect private calendars and student
records; review institutional policy and applicable privacy/legal
requirements before a real pilot.

## 10. Hackathon MVP --- what to build first

The full vision is large. The hackathon prototype should demonstrate a
small number of end-to-end journeys reliably.

### Recommended MVP

1.  Role-based login (student and teacher; admin if time permits).
2.  Student dashboard.
3.  Teacher dashboard.
4.  Teacher starts an attendance session and displays a time-limited QR.
5.  Student scans QR and backend validates the session and records demo
    attendance.
6.  Student attendance summary.
7.  Timetable and institutional calendar.
8.  Teacher publishes an assignment.
9.  Student uploads a submission.
10. Teacher sees submission status.
11. Study Hub with sample teacher notes and PYQs.

### If time permits

-   Passkey/device verification demonstration.
-   Live timetable update and notification.
-   Student-shared notes.
-   Daily class notes upload.
-   Light/Dark theme switch.

### Future phases

-   Full SmartEdu Verify risk engine and campus tuning.
-   Smartboard hardware integration.
-   Personal calendar and advanced reminder preferences.
-   Course-aware AI assistant.
-   Native Android and iOS releases if not included in the initial demo.

## 11. Suggested development roadmap

  -----------------------------------------------------------------------
  Phase                   Focus                   Expected result
  ----------------------- ----------------------- -----------------------
  0                       Requirements and design Confirm scope, roles,
                                                  policies, user flows
                                                  and UI system

  1                       Foundation              Repository,
                                                  authentication,
                                                  database/API
                                                  foundation, dashboards

  2                       Academic essentials     Timetable,
                                                  institutional calendar
                                                  and notifications

  3                       Attendance MVP          QR session, scanning,
                                                  server validation and
                                                  attendance view

  4                       Study Hub               Assignments,
                                                  submissions, notes and
                                                  PYQs

  5                       Integration and demo    End-to-end testing,
                                                  polish, sample data and
                                                  presentation

  6                       Hardening and expansion Privacy/security
                                                  review, smartboard,
                                                  advanced verification
                                                  and AI

  7                       Cross-platform rollout  Complete web
                                                  validation, then
                                                  Android and iOS clients
  -----------------------------------------------------------------------

The web-first sequence is retained as the detailed blueprint's
recommendation. The team's overall platform goal is Web + Android + iOS.

## 12. Key risks and mitigations

  -----------------------------------------------------------------------
  Risk                                Mitigation
  ----------------------------------- -----------------------------------
  Proxy attendance or QR relay        Short-lived one-time challenges,
                                      multiple signals, risk review;
                                      acknowledge live relay limits

  False attendance rejection          Retry, supervised fallback, appeal
                                      and correction process

  Biometric privacy exposure          Prefer local device verification;
                                      do not centrally store raw
                                      biometrics

  GPS/network inaccuracy              Treat as contextual evidence only

  Lost phone                          Audited recovery and old credential
                                      revocation

  Incorrect timetable updates         Authorised editing, timestamps and
                                      change notifications

  Students cannot find resources      Consistent Study Hub categories and
                                      search/filtering

  Smartboard incompatibility          Start with manual PDF/image upload;
                                      integrate hardware later

  AI gives unsupported answers        Course-grounded retrieval, source
                                      references and permission checks

  Hackathon scope too large           Focus on a small number of working
                                      end-to-end MVP journeys
  -----------------------------------------------------------------------

## 13. Open decisions for the team

1.  Is the first hackathon deliverable a web app, mobile app or
    responsive web prototype?
2.  Confirm web-first sequence before Android/iOS, while retaining all
    three as the platform goal.
3.  What QR lifetime should be used in the demo: original 30 seconds or
    another tested duration?
4.  Will face/fingerprint be represented by device-local
    biometric/passkey verification rather than central biometric
    collection?
5.  Is one primary registered device per student a firm policy for the
    prototype?
6.  Will location/geofence and IP checks be implemented in the hackathon
    or kept for later?
7.  Which attendance statuses and correction rules should be
    demonstrated?
8.  Who can update the timetable and approve faculty substitutions?
9.  Which file types and file-size limits are allowed for assignments
    and notes?
10. Will student-shared notes require teacher/admin moderation?
11. What smartboard brand/software does the college use, and can it
    export content?
12. What exactly is meant by "local AI model"?
13. Which backend/database stack will the team select?
14. What sample data can safely be used for the demo?

## 14. Product success criteria

A successful prototype should demonstrate that: - A student can sign in
and access the correct dashboard. - A teacher can start an attendance
session and display a QR challenge. - A student can scan the QR and
receive a server-validated attendance result. - The student can view
attendance totals and percentage. - Students can see their timetable and
important academic dates. - Authorised staff can publish a schedule
update. - A teacher can publish an assignment. - A student can submit
work. - A teacher can see who has submitted. - Students can find sample
notes and PYQs in Study Hub. - Dark and Light Mode designs are
consistent and usable. - The team can explain privacy limitations and
the future roadmap honestly.

## 15. Status legend --- agreed, original, proposed and unresolved

To prevent the team from confusing ideas with final decisions, use these
labels:

-   **Agreed in the detailed blueprint:** Web app before native apps;
    Android and iOS later; one primary registered device per student.
-   **Original founder idea:** 30-second QR; face and fingerprint
    verification; attendance percentage and low-attendance alert;
    timetable and faculty substitution updates; calendar; assignments;
    notes; PYQs; student-shared notes; smartboard/whiteboard lesson
    saving.
-   **Proposed expansion:** Passkeys/WebAuthn; local device
    verification; geofence/IP as contextual signals; personal calendar;
    audit trail; controlled recovery; AI study assistant; role-based
    admin features.
-   **Needs team confirmation:** Final QR lifetime; biometric
    implementation; exact platform release order; stack;
    location/network enforcement; smartboard integration; AI deployment
    model; institutional rules.

This blueprint combines the founder's original product idea with the
expanded architecture while preserving the distinction between original
requirements, recommendations and decisions still awaiting team
approval.

## 16. Closing statement

**SmartEdu is more than an attendance app.** It is a proposed
smart-college ecosystem that connects classroom activity, academic
schedules, attendance, assignments and learning resources in one place.

The first priority is to build a clean, usable and working prototype.
Advanced verification, automatic smartboard integration and AI can be
added in later stages after the core workflows are proven.

**SMARTEDU --- One campus. One platform. Smarter education.**
