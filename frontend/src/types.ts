export type UserRole = 'STUDENT' | 'TEACHER' | 'ADMIN';
export type ThemeMode = 'dark' | 'light';

export type ScreenId =
  | 'login'
  | 'signup'
  | 'forgot-password'
  | 'biometric'
  | 'home'
  | 'attendance'
  | 'qr-scanner'
  | 'calendar'
  | 'timetable'
  | 'study-hub'
  | 'assignments'
  | 'notifications'
  | 'profile'
  | 'digital-id'
  | 'academic-details'
  | 'teacher-dashboard'
  | 'teacher-attendance'
  | 'teacher-assignments'
  | 'teacher-study'
  | 'teacher-timetable'
  | 'admin-dashboard';

export type BiometricMethod = 'face' | 'fingerprint';

export interface StudentProfile {
  name: string;
  firstName: string;
  email: string;
  studentId: string;
  biometricRef: string;
  program: string;
  shortProgram: string;
  semester: string;
  section: string;
  advisor: string;
  validThru: string;
  cgpa: string;
  creditsEarned: number;
  creditsTotal: number;
  standing: string;
  avatarUrl: string;
  libraryBooksBorrowed: number;
  libraryBooksLimit: number;
}

export interface SubjectAttendance {
  id: string;
  code: string;
  name: string;
  professor: string;
  attended: number;
  total: number;
  barTone: 'accent' | 'primary' | 'warning';
  guidance?: string;
}

export interface AttendanceLogItem {
  id: string;
  subject: string;
  dateTimeMeta: string;
  status: 'Present' | 'Absent' | 'Late' | 'Pending Review';
}

export interface ActiveDeviceInfo {
  id: string;
  credentialId?: string;
  deviceName: string;
  status: string;
  registeredAt: string;
}

export interface ActiveAttendanceSession {
  sessionId: string;
  offeringId: string;
  subjectCode: string;
  subjectName: string;
  teacherName: string;
  room: string;
  startedAt: string;
  alreadyMarked: boolean;
  myRecordStatus: string | null;
  myMarkedAt: string | null;
  demoSessionCode?: string;
  policy?: {
    requirePrimaryDevice: boolean;
    enableGeoSignals: boolean;
    enableIpLock: boolean;
    campusRadiusMeters: number;
  };
  networkStatus?: {
    observedIp: string;
    ipAllowed: boolean;
  };
}

export interface AttendanceVerifyResult {
  ok: boolean;
  outcome: 'ACCEPTED' | 'PENDING_REVIEW' | 'UNABLE_TO_VERIFY' | 'REJECTED';
  status?: string;
  reason: string;
  riskFlags?: string[];
  alreadyMarked?: boolean;
}

export interface TeacherOffering {
  id: string;
  academicYear: string;
  subject: {
    id: string;
    code: string;
    name: string;
    credits: number;
    semester?: { number: number };
  };
  classGroup: {
    id: string;
    name: string;
  };
  _count?: {
    enrollments: number;
    attendanceSessions: number;
    assignments: number;
  };
}

export interface CalendarAgendaItem {
  id: string;
  title: string;
  time: string;
  meta: string;
  tone: 'primary' | 'accent' | 'warning' | 'error' | 'success';
  source?: 'INSTITUTIONAL' | 'PERSONAL';
}

export interface CalendarDayEntry {
  label: string;
  dotTone?: 'primary' | 'accent' | 'warning' | 'error' | 'success';
  items: CalendarAgendaItem[];
}

export interface TimetableLecture {
  id: string;
  name: string;
  subjectCode?: string;
  teacherName?: string;
  room?: string;
  meta: string;
  time: string;
  dur: string;
  upNext?: boolean;
  isModified?: boolean;
  modificationNote?: string;
  isCancelled?: boolean;
}

export interface DaySchedule {
  key: 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';
  shortLabel: string;
  dayNumber: number;
  isoDate?: string;
  title: string;
  count: string;
  items: TimetableLecture[];
}

export interface StudyMaterial {
  id: string;
  subject: string;
  resourceType?: 'TEACHER_NOTE' | 'PYQ' | 'STUDENT_SHARED_NOTE' | 'DAILY_CLASS_NOTE';
  category: string;
  title: string;
  meta: string;
  fileName: string;
  downloadUrl?: string;
  icon: 'file-text' | 'layers' | 'database';
  tone: 'accent' | 'primary';
  summary: string;
  topics: string[];
}

export interface AssignmentItem {
  id: string;
  title: string;
  courseCode: string;
  professor: string;
  details: string;
  dueText: string;
  constraintText: string;
  status: 'pending' | 'submitted' | 'graded';
  badgeText: string;
  badgeTone: 'warning' | 'primary' | 'accent' | 'success';
  scoreText?: string;
  submittedFileName?: string;
  isUrgent?: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  timeAgo: string;
  unread: boolean;
  category: 'academic' | 'campus';
  tone: 'warning' | 'success' | 'primary' | 'accent';
  icon: 'alert-triangle' | 'check-circle-2' | 'calendar-clock' | 'book-marked';
  targetScreen: ScreenId;
}

export interface UserPreferences {
  faceIdLogin: boolean;
  fingerprintLogin: boolean;
  classReminders: boolean;
  attendanceAlerts: boolean;
  assignmentDeadlines: boolean;
}

export interface EnrolledCourse {
  code: string;
  name: string;
  credits: number;
  grade: string;
  tone: 'success' | 'accent';
}

export interface PastSemesterRecord {
  label: string;
  sgpa: string;
  highlighted?: boolean;
}
