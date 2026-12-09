import assert from 'assert';
import http from 'http';
import { createApp } from '../src/app';
import { prisma } from '../src/common/db/prisma';

async function run() {
  const app = createApp();
  const server = http.createServer(app);

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  async function apiFetch(path: string, init: RequestInit = {}, token?: string) {
    const headers: Record<string, string> = {
      ...(init.headers as Record<string, string> | undefined),
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${path}`, { ...init, headers });
    const body = await res.json().catch(() => ({}));
    return { status: res.status, body };
  }

  try {
    console.log('1. Checking /health and /docs.json...');
    const health = await apiFetch('/health');
    assert.strictEqual(health.status, 200);
    const docs = await apiFetch('/docs.json');
    assert.strictEqual(docs.status, 200);
    assert.strictEqual(docs.body.openapi, '3.0.3');

    console.log('2. Testing role-based login (Student, Teacher, Admin)...');
    const loginStudent = await apiFetch('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'student1@smartedu.edu', password: 'SmartEdu@123' }),
    });
    assert.strictEqual(loginStudent.status, 200);
    const studentToken = loginStudent.body.data.accessToken as string;

    const loginTeacher = await apiFetch('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'prof.sharma@smartedu.edu', password: 'SmartEdu@123' }),
    });
    assert.strictEqual(loginTeacher.status, 200);
    const teacherToken = loginTeacher.body.data.accessToken as string;

    const loginAdmin = await apiFetch('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'admin@smartedu.edu', password: 'SmartEdu@123' }),
    });
    assert.strictEqual(loginAdmin.status, 200);
    const adminToken = loginAdmin.body.data.accessToken as string;

    console.log('3. Testing RBAC enforcement (Student blocked from Teacher dashboard)...');
    const forbiddenCheck = await apiFetch('/api/v1/dashboard/teacher', {}, studentToken);
    assert.strictEqual(forbiddenCheck.status, 403);

    console.log('4. Testing Student & Teacher Dashboards...');
    const studentDash = await apiFetch('/api/v1/dashboard/student', {}, studentToken);
    assert.strictEqual(studentDash.status, 200);
    assert(studentDash.body.data.lowAttendanceAlerts.length >= 1, 'Expected low attendance alert for CS503');

    const teacherDash = await apiFetch('/api/v1/dashboard/teacher', {}, teacherToken);
    assert.strictEqual(teacherDash.status, 200);
    const firstOfferingId = teacherDash.body.data.assignedOfferings[0].id as string;

    console.log('5. Testing SmartEdu Verify (Start QR -> Scan -> Duplicate -> Manual Correction -> Close)...');
    const startSession = await apiFetch(
      '/api/v1/attendance/sessions',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ offeringId: firstOfferingId }),
      },
      teacherToken,
    );
    assert.strictEqual(startSession.status, 201);
    const sessionId = startSession.body.data.session.id as string;
    const qrToken = startSession.body.data.qr.qrToken as string;
    assert(startSession.body.data.qr.qrCodeDataUrl.startsWith('data:image/png;base64,'));

    const scanRes = await apiFetch(
      '/api/v1/attendance/verify/submit',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qrToken }),
      },
      studentToken,
    );
    assert.strictEqual(scanRes.status, 201);
    assert.strictEqual(scanRes.body.data.outcome, 'ACCEPTED');
    const recordId = scanRes.body.data.recordId as string;

    // Duplicate scan returns idempotent alreadyMarked=true
    const dupRes = await apiFetch(
      '/api/v1/attendance/verify/submit',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qrToken }),
      },
      studentToken,
    );
    assert.strictEqual(dupRes.status, 200);
    assert.strictEqual(dupRes.body.data.alreadyMarked, true);

    // Tampered QR rejected
    const badQr = await apiFetch(
      '/api/v1/attendance/verify/submit',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qrToken: `${qrToken}tampered` }),
      },
      studentToken,
    );
    assert.strictEqual(badQr.status, 400);
    assert.strictEqual(badQr.body.data.outcome, 'REJECTED');

    // Manual correction writes audit log
    const correction = await apiFetch(
      `/api/v1/attendance/records/${recordId}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'CORRECTED', reason: 'Verified in person during lab check' }),
      },
      teacherToken,
    );
    assert.strictEqual(correction.status, 200);

    const closeRes = await apiFetch(
      `/api/v1/attendance/sessions/${sessionId}/close`,
      { method: 'POST' },
      teacherToken,
    );
    assert.strictEqual(closeRes.status, 200);
    assert.strictEqual(closeRes.body.data.status, 'CLOSED');

    console.log('6. Testing Timetable & Private Personal Calendar Isolation...');
    const tt = await apiFetch('/api/v1/timetable', {}, studentToken);
    assert.strictEqual(tt.status, 200);
    assert(Array.isArray(tt.body.data.classes));

    const studentCal = await apiFetch('/api/v1/calendar/personal', {}, studentToken);
    assert.strictEqual(studentCal.status, 200);
    assert(studentCal.body.data.length >= 1);

    const teacherCal = await apiFetch('/api/v1/calendar/personal', {}, teacherToken);
    assert.strictEqual(teacherCal.status, 200);
    assert.strictEqual(teacherCal.body.data.length, 0, 'Teacher must NOT see student private events');

    console.log('7. Testing Assignments & File Submission Upload...');
    const assignments = await apiFetch('/api/v1/assignments', {}, studentToken);
    assert.strictEqual(assignments.status, 200);
    const pendingAssignment = (assignments.body.data as Array<{ id: string; myStatus: string }>).find(
      (a) => a.myStatus === 'PENDING',
    );
    assert(pendingAssignment, 'Expected at least one PENDING assignment');
    const assignmentId = pendingAssignment.id;

    const formData = new FormData();
    formData.append(
      'file',
      new Blob(['My smoke test assignment submission'], { type: 'text/plain' }),
      'smoke-submission.txt',
    );
    const subRes = await fetch(`${baseUrl}/api/v1/assignments/${assignmentId}/submit`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: formData,
    });
    assert.strictEqual(subRes.status, 201);

    const teacherSubs = await apiFetch(
      `/api/v1/assignments/${assignmentId}/submissions`,
      {},
      teacherToken,
    );
    assert.strictEqual(teacherSubs.status, 200);
    assert(teacherSubs.body.data.counts.submitted >= 1);

    console.log('8. Testing Study Hub & Authenticated File Download...');
    const studyRes = await apiFetch('/api/v1/study-hub/resources', {}, studentToken);
    assert.strictEqual(studyRes.status, 200);
    assert(studyRes.body.data.length >= 4);
    const downloadUrl = studyRes.body.data[0].downloadUrl as string;
    const dlRes = await fetch(`${baseUrl}${downloadUrl}`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(dlRes.status, 200);

    console.log('9. Testing Active Session, 6-Digit Code, Profile Update, Forgot Password & Audit Logs...');
    const activeBefore = await apiFetch('/api/v1/attendance/me/active-session', {}, studentToken);
    assert.strictEqual(activeBefore.status, 200);

    // Start a fresh session and verify via 6-digit shortCode
    const codeSession = await apiFetch(
      '/api/v1/attendance/sessions',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ offeringId: firstOfferingId }),
      },
      teacherToken,
    );
    assert.strictEqual(codeSession.status, 201);
    const shortCode = codeSession.body.data.session.shortCode as string;
    assert(/^\d{6}$/.test(shortCode), 'Expected 6-digit shortCode on attendance session');

    const codeVerify = await apiFetch(
      '/api/v1/attendance/verify/submit',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionCode: shortCode }),
      },
      studentToken,
    );
    assert.strictEqual(codeVerify.status, 201);
    assert.strictEqual(codeVerify.body.data.outcome, 'ACCEPTED');

    const summary = await apiFetch('/api/v1/attendance/me/summary', {}, studentToken);
    assert.strictEqual(summary.status, 200);
    assert(Array.isArray(summary.body.data.recentLogs) && summary.body.data.recentLogs.length >= 1);

    const profilePatch = await apiFetch(
      '/api/v1/auth/me',
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName: 'Aarav Verma' }),
      },
      studentToken,
    );
    assert.strictEqual(profilePatch.status, 200);

    const forgot = await apiFetch('/api/v1/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student1@smartedu.edu' }),
    });
    assert.strictEqual(forgot.status, 200);

    const notif = await apiFetch('/api/v1/notifications', {}, studentToken);
    assert.strictEqual(notif.status, 200);
    assert(notif.body.data.notifications.length >= 1);

    const audit = await apiFetch('/api/v1/admin/audit-logs', {}, adminToken);
    assert.strictEqual(audit.status, 200);
    assert(audit.body.data.some((l: { action: string }) => l.action === 'ATTENDANCE_CORRECTED'));

    console.log('10. Testing WebAuthn Passkey Options, Geofencing & Campus IP Lock...');
    const netCtx = await apiFetch('/api/v1/attendance/network-context', {}, teacherToken);
    assert.strictEqual(netCtx.status, 200);
    assert(typeof netCtx.body.data.observedIp === 'string');

    const regOpts = await apiFetch(
      '/api/v1/auth/passkeys/register/options',
      { method: 'POST' },
      studentToken,
    );
    assert.strictEqual(regOpts.status, 200);
    assert(typeof regOpts.body.data.challenge === 'string');
    assert.strictEqual(regOpts.body.data.authenticatorSelection.userVerification, 'required');

    // Start a strict Geo + IP locked session (IP locked to 203.0.113.99 so localhost triggers OFF_CAMPUS_IP)
    const strictSession = await apiFetch(
      '/api/v1/attendance/sessions',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          offeringId: firstOfferingId,
          enableGeoSignals: true,
          campusLat: 28.6139,
          campusLng: 77.209,
          campusRadiusMeters: 200,
          enableIpLock: true,
          allowedIpRanges: ['203.0.113.99'],
        }),
      },
      teacherToken,
    );
    assert.strictEqual(strictSession.status, 201);
    const strictCode = strictSession.body.data.session.shortCode as string;
    const strictSessionId = strictSession.body.data.session.id as string;

    // Student submits from far-away GPS + non-matching IP -> fairly routed to PENDING_REVIEW with both flags
    const flaggedSubmit = await apiFetch(
      '/api/v1/attendance/verify/submit',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionCode: strictCode,
          location: { lat: 19.076, lng: 72.8777, accuracyMeters: 25 },
        }),
      },
      studentToken,
    );
    assert.strictEqual(flaggedSubmit.status, 201);
    assert.strictEqual(flaggedSubmit.body.data.outcome, 'PENDING_REVIEW');
    assert(flaggedSubmit.body.data.riskFlags.includes('OUTSIDE_GEOFENCE'));
    assert(flaggedSubmit.body.data.riskFlags.includes('OFF_CAMPUS_IP'));

    const strictRoster = await apiFetch(
      `/api/v1/attendance/sessions/${strictSessionId}/records`,
      {},
      teacherToken,
    );
    assert.strictEqual(strictRoster.status, 200);
    assert(strictRoster.body.data.counts.pendingReview >= 1);

    console.log('11. Testing Account Registration, Auto-Enrolment, Password Change, Disputes & Admin APIs...');
    const regOptsPublic = await apiFetch('/api/v1/auth/registration-options');
    assert.strictEqual(regOptsPublic.status, 200);
    assert(regOptsPublic.body.data.departments.length >= 1);
    assert(regOptsPublic.body.data.classGroups.length >= 1);

    const regStudent = await apiFetch('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Smoke New Student',
        email: 'newstudent.smoke@smartedu.edu',
        rollOrEmployeeId: 'CSE2024999',
        password: 'Password123',
        role: 'STUDENT',
      }),
    });
    assert.strictEqual(regStudent.status, 201);
    const newStudentToken = regStudent.body.data.accessToken as string;

    // Newly registered student should be auto-enrolled into semester offerings!
    const newStudentOfferings = await apiFetch('/api/v1/academics/offerings', {}, newStudentToken);
    assert.strictEqual(newStudentOfferings.status, 200);
    assert(newStudentOfferings.body.data.length >= 4, 'Expected auto-enrolled offerings for new student');

    // Change password works
    const pwdChange = await apiFetch(
      '/api/v1/auth/change-password',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: 'Password123', newPassword: 'NewPassword456' }),
      },
      newStudentToken,
    );
    assert.strictEqual(pwdChange.status, 200);

    // Admin lists users & creates a new offering
    const adminUsers = await apiFetch('/api/v1/admin/users', {}, adminToken);
    assert.strictEqual(adminUsers.status, 200);
    assert(adminUsers.body.data.some((u: { email: string }) => u.email === 'newstudent.smoke@smartedu.edu'));

    // Student disputes an ABSENT record from subject history
    const osSummary = summary.body.data.subjects.find(
      (s: { subjectCode: string }) => s.subjectCode === 'CS503',
    );
    assert(osSummary, 'Expected CS503 subject');
    const osHistory = await apiFetch(
      `/api/v1/attendance/me/subjects/${osSummary.subjectId}`,
      {},
      studentToken,
    );
    assert.strictEqual(osHistory.status, 200);
    const absentRec = (osHistory.body.data.history as Array<{ recordId: string | null; status: string }>).find(
      (h) => h.status === 'ABSENT' && h.recordId,
    );
    assert(absentRec?.recordId, 'Expected an ABSENT record to dispute');
    const disputeRes = await apiFetch(
      `/api/v1/attendance/records/${absentRec.recordId}/dispute`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Was present in row 2; phone camera failed to focus' }),
      },
      studentToken,
    );
    assert.strictEqual(disputeRes.status, 200);
    assert.strictEqual(disputeRes.body.data.status, 'PENDING_REVIEW');

    console.log('\nALL SMARTEDU BACKEND SMOKE TESTS PASSED!');
  } finally {
    server.close();
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error('Smoke test failed:', err);
  process.exit(1);
});
