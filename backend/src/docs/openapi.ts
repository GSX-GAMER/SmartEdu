export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'SmartEdu Backend API',
    version: '1.0.0',
    description:
      'Unified REST API for SmartEdu (Web, Android, iOS). Use POST /api/v1/auth/login to obtain a Bearer access token, then click Authorize above.',
  },
  servers: [{ url: 'http://localhost:4000', description: 'Local Development Server' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  tags: [
    { name: 'Health' },
    { name: 'Auth & Devices' },
    { name: 'Dashboards & Academics' },
    { name: 'SmartEdu Verify (Attendance)' },
    { name: 'Timetable & Calendars' },
    { name: 'Assignments' },
    { name: 'Study Hub' },
    { name: 'Notifications & Audit' },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        security: [],
        summary: 'Server health check',
        responses: { '200': { description: 'Healthy' } },
      },
    },
    '/api/v1/auth/login': {
      post: {
        tags: ['Auth & Devices'],
        security: [],
        summary: 'Sign in with email or Roll/Employee ID',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['identifier', 'password'],
                properties: {
                  identifier: { type: 'string', example: 'student1@smartedu.edu' },
                  password: { type: 'string', example: 'SmartEdu@123' },
                  deviceLabel: { type: 'string', example: 'Chrome on Windows' },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'Access token, refresh token, and user profile' } },
      },
    },
    '/api/v1/auth/refresh': {
      post: {
        tags: ['Auth & Devices'],
        security: [],
        summary: 'Rotate refresh token and get new access token',
        responses: { '200': { description: 'New token pair' } },
      },
    },
    '/api/v1/auth/logout': {
      post: {
        tags: ['Auth & Devices'],
        security: [],
        summary: 'Revoke refresh token',
        responses: { '200': { description: 'Logged out' } },
      },
    },
    '/api/v1/auth/me': {
      get: {
        tags: ['Auth & Devices'],
        summary: 'Get authenticated user profile and primary device status',
        responses: { '200': { description: 'User profile' } },
      },
    },
    '/api/v1/auth/device': {
      get: {
        tags: ['Auth & Devices'],
        summary: 'Get registered primary device and recovery requests',
        responses: { '200': { description: 'Device status' } },
      },
    },
    '/api/v1/auth/device/register': {
      post: {
        tags: ['Auth & Devices'],
        summary: 'Register one primary device credential (Student)',
        responses: { '201': { description: 'Device registered' } },
      },
    },
    '/api/v1/auth/device/recovery': {
      post: {
        tags: ['Auth & Devices'],
        summary: 'Request lost-device recovery (Student)',
        responses: { '201': { description: 'Recovery request submitted' } },
      },
    },
    '/api/v1/dashboard/student': {
      get: {
        tags: ['Dashboards & Academics'],
        summary: 'Student dashboard summary',
        responses: { '200': { description: 'Aggregated student dashboard data' } },
      },
    },
    '/api/v1/dashboard/teacher': {
      get: {
        tags: ['Dashboards & Academics'],
        summary: 'Teacher dashboard summary',
        responses: { '200': { description: 'Aggregated teacher dashboard data' } },
      },
    },
    '/api/v1/dashboard/admin': {
      get: {
        tags: ['Dashboards & Academics'],
        summary: 'Admin dashboard summary',
        responses: { '200': { description: 'System overview and recent audit logs' } },
      },
    },
    '/api/v1/academics/offerings': {
      get: {
        tags: ['Dashboards & Academics'],
        summary: 'List enrolled or assigned course offerings',
        responses: { '200': { description: 'Course offerings' } },
      },
    },
    '/api/v1/academics/subjects': {
      get: {
        tags: ['Dashboards & Academics'],
        summary: 'List subjects for Study Hub & filters',
        responses: { '200': { description: 'Subjects list' } },
      },
    },
    '/api/v1/attendance/sessions': {
      post: {
        tags: ['SmartEdu Verify (Attendance)'],
        summary: 'Start attendance session and generate 30s signed QR (Teacher)',
        responses: { '201': { description: 'Session + initial QR payload and Data URL' } },
      },
      get: {
        tags: ['SmartEdu Verify (Attendance)'],
        summary: 'List teacher attendance sessions',
        responses: { '200': { description: 'Sessions list' } },
      },
    },
    '/api/v1/attendance/sessions/{id}/qr': {
      get: {
        tags: ['SmartEdu Verify (Attendance)'],
        summary: 'Refresh rotating short-lived QR code (Teacher)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Fresh signed QR token and Data URL' } },
      },
    },
    '/api/v1/attendance/sessions/{id}/close': {
      post: {
        tags: ['SmartEdu Verify (Attendance)'],
        summary: 'Close session and mark remaining students ABSENT (Teacher)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Session closed' } },
      },
    },
    '/api/v1/attendance/sessions/{id}/records': {
      get: {
        tags: ['SmartEdu Verify (Attendance)'],
        summary: 'Get live attendance roster and counts for session (Teacher)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Attendance roster' } },
      },
    },
    '/api/v1/attendance/verify/submit': {
      post: {
        tags: ['SmartEdu Verify (Attendance)'],
        summary: 'Submit scanned QR token for server-side verification (Student)',
        responses: { '201': { description: 'ACCEPTED, PENDING_REVIEW, UNABLE_TO_VERIFY, or REJECTED' } },
      },
    },
    '/api/v1/attendance/me/summary': {
      get: {
        tags: ['SmartEdu Verify (Attendance)'],
        summary: 'Student overall and subject-wise attendance percentages + alerts',
        responses: { '200': { description: 'Attendance summary' } },
      },
    },
    '/api/v1/attendance/me/subjects/{subjectId}': {
      get: {
        tags: ['SmartEdu Verify (Attendance)'],
        summary: 'Subject-wise session attendance history (Student)',
        parameters: [{ name: 'subjectId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Subject attendance history' } },
      },
    },
    '/api/v1/attendance/records/{recordId}': {
      patch: {
        tags: ['SmartEdu Verify (Attendance)'],
        summary: 'Audited manual attendance correction (Teacher/Admin)',
        parameters: [{ name: 'recordId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Updated record' } },
      },
    },
    '/api/v1/timetable': {
      get: {
        tags: ['Timetable & Calendars'],
        summary: 'Get effective timetable with substitutions & room changes',
        parameters: [
          { name: 'date', in: 'query', schema: { type: 'string', example: '2026-12-08' } },
          { name: 'from', in: 'query', schema: { type: 'string' } },
          { name: 'to', in: 'query', schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Effective classes list' } },
      },
    },
    '/api/v1/timetable/exceptions': {
      post: {
        tags: ['Timetable & Calendars'],
        summary: 'Publish faculty substitution, room change, or cancellation (Teacher/Admin)',
        responses: { '201': { description: 'Exception created & students notified' } },
      },
    },
    '/api/v1/calendar/institutional': {
      get: {
        tags: ['Timetable & Calendars'],
        summary: 'Get official college exams, holidays, events, and deadlines',
        responses: { '200': { description: 'Institutional events' } },
      },
      post: {
        tags: ['Timetable & Calendars'],
        summary: 'Create official institutional event (Admin/Teacher)',
        responses: { '201': { description: 'Event created' } },
      },
    },
    '/api/v1/calendar/personal': {
      get: {
        tags: ['Timetable & Calendars'],
        summary: 'Get private personal calendar events (owner only)',
        responses: { '200': { description: 'Personal events' } },
      },
      post: {
        tags: ['Timetable & Calendars'],
        summary: 'Create private personal calendar event',
        responses: { '201': { description: 'Personal event created' } },
      },
    },
    '/api/v1/assignments': {
      get: {
        tags: ['Assignments'],
        summary: 'List assignments with status/stats',
        responses: { '200': { description: 'Assignments list' } },
      },
      post: {
        tags: ['Assignments'],
        summary: 'Publish new assignment (Teacher)',
        responses: { '201': { description: 'Assignment created' } },
      },
    },
    '/api/v1/assignments/{id}/submit': {
      post: {
        tags: ['Assignments'],
        summary: 'Upload assignment submission file (Student, multipart/form-data field "file")',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '201': { description: 'Submission recorded as SUBMITTED or LATE' } },
      },
    },
    '/api/v1/assignments/{id}/submissions': {
      get: {
        tags: ['Assignments'],
        summary: 'View Submitted, Late, and Pending students (Teacher)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Submission roster' } },
      },
    },
    '/api/v1/study-hub/resources': {
      get: {
        tags: ['Study Hub'],
        summary: 'Browse & filter Teacher Notes, PYQs, Shared Notes, Daily Class Notes',
        responses: { '200': { description: 'Study resources list' } },
      },
      post: {
        tags: ['Study Hub'],
        summary: 'Upload study material (multipart/form-data field "file")',
        responses: { '201': { description: 'Resource uploaded' } },
      },
    },
    '/api/v1/study-hub/resources/{id}/download': {
      get: {
        tags: ['Study Hub'],
        summary: 'Download a study resource file',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'File stream' } },
      },
    },
    '/api/v1/notifications': {
      get: {
        tags: ['Notifications & Audit'],
        summary: 'Get in-app notifications and unread count',
        responses: { '200': { description: 'Notifications list' } },
      },
    },
    '/api/v1/admin/audit-logs': {
      get: {
        tags: ['Notifications & Audit'],
        summary: 'View immutable audit trail (Admin)',
        responses: { '200': { description: 'Audit logs' } },
      },
    },
  },
};
