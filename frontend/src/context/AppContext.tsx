import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
} from '@simplewebauthn/browser';
import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';
import {
  ActiveAttendanceSession,
  ActiveDeviceInfo,
  AssignmentItem,
  AttendanceLogItem,
  AttendanceVerifyResult,
  BiometricMethod,
  CalendarAgendaItem,
  CalendarDayEntry,
  DaySchedule,
  EnrolledCourse,
  NotificationItem,
  ScreenId,
  StudentProfile,
  StudyMaterial,
  SubjectAttendance,
  TeacherOffering,
  ThemeMode,
  TimetableLecture,
  UserPreferences,
  UserRole,
} from '../types';
import {
  ENROLLED_COURSES,
  INITIAL_ASSIGNMENTS,
  INITIAL_ATTENDANCE_LOGS,
  INITIAL_CALENDAR_EVENTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PREFERENCES,
  INITIAL_STUDENT,
  INITIAL_STUDY_MATERIALS,
  INITIAL_SUBJECTS,
  WEEKLY_SCHEDULES,
} from '../data/initialData';
import {
  apiRequest,
  clearStoredTokens,
  downloadAuthenticatedFile,
  getStoredAccessToken,
  getStoredRefreshToken,
  setStoredTokens,
  SmartEduApiError,
} from '../lib/smarteduApi';

interface PersistedState {
  screen: ScreenId;
  userRole: UserRole;
  theme: ThemeMode;
  biometricMethod: BiometricMethod;
  selectedCalendarDay: number;
  qrVerified: boolean;
  student: StudentProfile;
  subjects: SubjectAttendance[];
  attendanceLogs: AttendanceLogItem[];
  calendarEvents: Record<number, CalendarDayEntry>;
  weeklySchedules: DaySchedule[];
  studyMaterials: StudyMaterial[];
  enrolledCourses: EnrolledCourse[];
  assignments: AssignmentItem[];
  notifications: NotificationItem[];
  preferences: UserPreferences;
}

const STORAGE_KEY = 'smartedu_portal_state_v3';
const TODAY_DAY_NUM = new Date().getDate();

const DEFAULT_STATE: PersistedState = {
  screen: 'login',
  userRole: 'STUDENT',
  theme: 'dark',
  biometricMethod: 'face',
  selectedCalendarDay: TODAY_DAY_NUM,
  qrVerified: false,
  student: {
    ...INITIAL_STUDENT,
    email: 'student1@smartedu.edu',
  },
  subjects: INITIAL_SUBJECTS,
  attendanceLogs: INITIAL_ATTENDANCE_LOGS,
  calendarEvents: INITIAL_CALENDAR_EVENTS,
  weeklySchedules: WEEKLY_SCHEDULES,
  studyMaterials: INITIAL_STUDY_MATERIALS,
  enrolledCourses: ENROLLED_COURSES,
  assignments: INITIAL_ASSIGNMENTS,
  notifications: INITIAL_NOTIFICATIONS,
  preferences: INITIAL_PREFERENCES,
};

const SCREEN_HASH_MAP: Record<ScreenId, string> = {
  login: 'login',
  signup: 'signup',
  'forgot-password': 'forgot-password',
  biometric: 'biometric-verification',
  home: 'home',
  attendance: 'attendance',
  'qr-scanner': 'qr-scanner',
  calendar: 'calendar',
  timetable: 'timetable',
  'study-hub': 'study-hub',
  assignments: 'assignments',
  notifications: 'notifications',
  profile: 'profile',
  'digital-id': 'digital-id',
  'academic-details': 'academic-details',
  'teacher-dashboard': 'teacher-dashboard',
  'teacher-attendance': 'teacher-attendance',
  'teacher-assignments': 'teacher-assignments',
  'teacher-study': 'teacher-study',
  'teacher-timetable': 'teacher-timetable',
  'admin-dashboard': 'admin-dashboard',
};

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function parseScreenFromHash(): ScreenId | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  const entry = Object.entries(SCREEN_HASH_MAP).find(([, hash]) => hash === raw);
  return entry ? (entry[0] as ScreenId) : null;
}

function loadInitialState(): PersistedState {
  if (typeof window === 'undefined') return DEFAULT_STATE;
  const hashScreen = parseScreenFromHash();
  const hasToken = Boolean(getStoredAccessToken());

  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<PersistedState>;
      const role = parsed.userRole ?? 'STUDENT';
      const fallbackHome: ScreenId =
        role === 'ADMIN' ? 'admin-dashboard' : role === 'TEACHER' ? 'teacher-dashboard' : 'home';
      return {
        ...DEFAULT_STATE,
        ...parsed,
        screen: hasToken
          ? (hashScreen ?? parsed.screen ?? fallbackHome)
          : hashScreen === 'signup' || hashScreen === 'forgot-password' || hashScreen === 'biometric'
            ? hashScreen
            : 'login',
      };
    }
  } catch {
    // ignore corrupted storage
  }
  return {
    ...DEFAULT_STATE,
    screen: hasToken ? (hashScreen ?? 'home') : 'login',
  };
}

function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  if (Number.isNaN(h)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${mStr ?? '00'} ${suffix}`;
}

function durationMinutes(start: string, end: string): string {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  if ([sh, sm, eh, em].some(Number.isNaN)) return '60 min';
  const diff = eh * 60 + em - (sh * 60 + sm);
  return `${diff > 0 ? diff : 60} min`;
}

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'Yesterday';
  return `${days}d ago`;
}

function formatShortDateTime(isoDate: string): string {
  const dt = new Date(isoDate);
  const month = dt.toLocaleString('en-US', { month: 'short' });
  const day = dt.getDate();
  const time = dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  return `${month} ${day} · ${time}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getMondayOfCurrentWeek(): Date {
  const now = new Date();
  const day = now.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
}

function isBackendUnavailable(err: unknown): boolean {
  if (err instanceof SmartEduApiError) {
    return err.code === 'BACKEND_UNREACHABLE' || err.status >= 502;
  }
  return true; // Network / TypeError: Failed to fetch
}

function toIsoLocalDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface AppContextValue extends PersistedState {
  isAuthenticated: boolean;
  isSyncing: boolean;
  backendConnected: boolean;
  activeSession: ActiveAttendanceSession | null;
  activeDevice: ActiveDeviceInfo | null;
  teacherOfferings: TeacherOffering[];
  subjectsList: Array<{ id: string; code: string; name: string; semester?: { number: number } }>;
  toastMessage: string | null;
  showToast: (message: string) => void;
  navigate: (screen: ScreenId, options?: { biometricMethod?: BiometricMethod; calendarDay?: number }) => void;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  setSelectedCalendarDay: (day: number) => void;
  setBiometricMethod: (method: BiometricMethod) => void;
  login: (identifier: string, password: string) => Promise<boolean>;
  registerAccount: (input: {
    fullName: string;
    email: string;
    rollOrEmployeeId: string;
    password: string;
    role: UserRole;
    departmentId?: string;
    classGroupId?: string;
  }) => Promise<boolean>;
  loginDemoStudent: () => Promise<boolean>;
  loginDemoTeacher: () => Promise<boolean>;
  loginDemoAdmin: () => Promise<boolean>;
  logout: () => Promise<void>;
  refreshFromBackend: () => Promise<void>;
  markQrAttendance: (
    codeOrToken?: string,
    extra?: {
      location?: { lat: number; lng: number; accuracyMeters?: number };
      usePasskey?: boolean;
    },
  ) => Promise<AttendanceVerifyResult>;
  disputeAttendanceRecord: (recordId: string, reason: string) => Promise<boolean>;
  addCalendarReminder: (day: number, item: Omit<CalendarAgendaItem, 'id'>) => Promise<void>;
  deleteCalendarReminder: (eventId: string) => Promise<void>;
  submitAssignment: (assignmentId: string, file: File) => Promise<boolean>;
  downloadStudyMaterial: (material: StudyMaterial) => Promise<void>;
  uploadStudyResource: (formData: FormData) => Promise<boolean>;
  reportStudyResource: (resourceId: string, reason: string) => Promise<boolean>;
  markAllNotificationsRead: () => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  togglePreference: (key: keyof UserPreferences, label: string) => void;
  updateStudentProfile: (updates: Partial<Pick<StudentProfile, 'name' | 'email' | 'section'>>) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<boolean>;
  requestPasswordReset: (email: string) => Promise<boolean>;
  enrollBiometricPasskey: (deviceLabel?: string) => Promise<boolean>;
  loginWithBiometricPasskey: (identifier: string, method: BiometricMethod) => Promise<boolean>;
  requestDeviceRecovery: (reason: string) => Promise<boolean>;
  overallAttendance: {
    attended: number;
    total: number;
    missed: number;
    percentage: number;
  };
  unreadNotificationCount: number;
  pendingAssignmentCount: number;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => Boolean(getStoredAccessToken()));
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [backendConnected, setBackendConnected] = useState<boolean>(false);
  const [activeSession, setActiveSession] = useState<ActiveAttendanceSession | null>(null);
  const [activeDevice, setActiveDevice] = useState<ActiveDeviceInfo | null>(null);
  const [teacherOfferings, setTeacherOfferings] = useState<TeacherOffering[]>([]);
  const [subjectsList, setSubjectsList] = useState<
    Array<{ id: string; code: string; name: string; semester?: { number: number } }>
  >([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Sync Dark/Light theme to DOM root
  useEffect(() => {
    document.documentElement.dataset.theme = state.theme;
  }, [state.theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    const onHashChange = () => {
      const hashScreen = parseScreenFromHash();
      if (hashScreen) {
        setState((prev) => (prev.screen === hashScreen ? prev : { ...prev, screen: hashScreen }));
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  }, []);

  const navigate = useCallback(
    (screen: ScreenId, options?: { biometricMethod?: BiometricMethod; calendarDay?: number }) => {
      setState((prev) => ({
        ...prev,
        screen,
        biometricMethod: options?.biometricMethod ?? prev.biometricMethod,
        selectedCalendarDay: options?.calendarDay ?? prev.selectedCalendarDay,
      }));
      const targetHash = `#${SCREEN_HASH_MAP[screen]}`;
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, '', targetHash);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [],
  );

  const toggleTheme = useCallback(() => {
    setState((prev) => {
      const next: ThemeMode = prev.theme === 'dark' ? 'light' : 'dark';
      showToast(`Switched to ${next === 'dark' ? 'Dark' : 'Light'} Mode`);
      return { ...prev, theme: next };
    });
  }, [showToast]);

  const setTheme = useCallback((theme: ThemeMode) => {
    setState((prev) => ({ ...prev, theme }));
  }, []);

  const refreshFromBackend = useCallback(async () => {
    if (!getStoredAccessToken()) return;
    setIsSyncing(true);

    try {
      const monday = getMondayOfCurrentWeek();
      const saturday = new Date(monday);
      saturday.setDate(monday.getDate() + 5);
      const fromIso = toIsoLocalDate(monday);
      const toIso = toIsoLocalDate(saturday);

      const meData = await apiRequest<{
        id: string;
        email: string;
        rollOrEmployeeId: string;
        fullName: string;
        role: UserRole;
        department?: { code: string; name: string } | null;
        classGroup?: {
          name: string;
          semester?: { number: number; academicYear: string; course?: { name: string } };
        } | null;
        preferences?: Partial<UserPreferences>;
        activeDevice?: ActiveDeviceInfo | null;
      }>('/api/v1/auth/me');

      setActiveDevice(meData.activeDevice ?? null);

      const [
        attendanceData,
        activeSessionData,
        timetableData,
        instEvents,
        personalEvents,
        assignmentsData,
        studyData,
        notificationsData,
        offeringsData,
        allSubjectsData,
      ] = await Promise.all([
        meData.role === 'STUDENT'
          ? apiRequest<{
              thresholdPercentage: number;
              subjects: Array<{
                subjectId: string;
                subjectCode: string;
                subjectName: string;
                teacherName: string;
                classesHeld: number;
                classesAttended: number;
                percentage: number;
                isLowAttendance: boolean;
                guidance: string;
              }>;
              recentLogs?: Array<{
                id: string;
                subjectName: string;
                room: string;
                status: string;
                verificationMethod: string;
                markedAt: string;
              }>;
            }>('/api/v1/attendance/me/summary').catch(() => null)
          : Promise.resolve(null),
        meData.role === 'STUDENT'
          ? apiRequest<{
              sessionId: string;
              offeringId: string;
              startedAt: string;
              room: string;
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
              subject: { code: string; name: string };
              teacher: { fullName: string };
            } | null>('/api/v1/attendance/me/active-session').catch(() => null)
          : Promise.resolve(null),
        apiRequest<{
          classes: Array<{
            slotId: string;
            date: string;
            dayOfWeek: number;
            startTime: string;
            endTime: string;
            room: string;
            isCancelled: boolean;
            subject: { code: string; name: string };
            teacher: { fullName: string };
            changeInfo?: { isModified: boolean; exceptionType?: string; reason?: string };
          }>;
        }>(`/api/v1/timetable?from=${fromIso}&to=${toIso}`).catch(() => null),
        apiRequest<
          Array<{
            id: string;
            title: string;
            description: string | null;
            eventType: string;
            startsAt: string;
          }>
        >('/api/v1/calendar/institutional').catch(() => []),
        apiRequest<
          Array<{
            id: string;
            title: string;
            notes: string | null;
            startsAt: string;
          }>
        >('/api/v1/calendar/personal').catch(() => []),
        apiRequest<
          Array<{
            id: string;
            title: string;
            instructions: string;
            dueAt: string;
            maxFileSizeMb: number;
            subject: { code: string; name: string };
            teacher: { fullName: string };
            myStatus?: string;
            mySubmission?: {
              status: string;
              submittedAt: string;
              originalFilename: string;
              fileSizeBytes?: number;
              grade?: string | null;
            } | null;
          }>
        >('/api/v1/assignments').catch(() => []),
        apiRequest<
          Array<{
            id: string;
            category: 'TEACHER_NOTE' | 'PYQ' | 'STUDENT_SHARED_NOTE' | 'DAILY_CLASS_NOTE';
            title: string;
            description: string | null;
            originalFilename: string;
            fileSizeBytes: number;
            downloadUrl: string;
            topicTag: string | null;
            lectureDate: string | null;
            academicYear: string | null;
            createdAt: string;
            subject: { code: string; name: string };
          }>
        >('/api/v1/study-hub/resources').catch(() => []),
        apiRequest<{
          unreadCount: number;
          notifications: Array<{
            id: string;
            type: string;
            title: string;
            body: string;
            isRead: boolean;
            createdAt: string;
          }>;
        }>('/api/v1/notifications').catch(() => null),
        apiRequest<TeacherOffering[]>('/api/v1/academics/offerings').catch(() => []),
        apiRequest<
          Array<{ id: string; code: string; name: string; semester?: { number: number } }>
        >('/api/v1/academics/subjects').catch(() => []),
      ]);

      setTeacherOfferings(offeringsData);
      setSubjectsList(allSubjectsData);

      const firstName = meData.fullName.split(' ')[0] || meData.fullName;
      const semNum = meData.classGroup?.semester?.number ?? 5;
      const programName =
        meData.role === 'ADMIN'
          ? 'College Administration'
          : meData.role === 'TEACHER'
            ? `Faculty · ${meData.department?.name ?? 'Computer Science'}`
            : meData.classGroup?.semester?.course?.name ?? 'B.Tech Computer Science';
      const sectionName =
        meData.role === 'ADMIN'
          ? 'Campus Admin'
          : meData.role === 'TEACHER'
            ? meData.department?.code ?? 'CSE'
            : meData.classGroup?.name ?? 'CSE-A';

      const mappedStudent: StudentProfile = {
        ...INITIAL_STUDENT,
        name: meData.fullName,
        firstName,
        email: meData.email,
        studentId: meData.rollOrEmployeeId,
        biometricRef: meData.rollOrEmployeeId,
        program: programName,
        shortProgram:
          meData.role === 'ADMIN'
            ? 'Administrator'
            : meData.role === 'TEACHER'
              ? `Faculty (${meData.department?.code ?? 'CSE'})`
              : meData.department
                ? `B.Tech ${meData.department.code}`
                : 'B.Tech CSE',
        semester:
          meData.role === 'ADMIN'
            ? 'Admin Portal'
            : meData.role === 'TEACHER'
              ? 'Faculty Portal'
              : `Sem ${semNum}`,
        section: sectionName,
      };

      const mappedSubjects: SubjectAttendance[] = attendanceData
        ? attendanceData.subjects.map((s) => ({
            id: s.subjectId,
            code: s.subjectCode,
            name: s.subjectName,
            professor: s.teacherName,
            attended: s.classesAttended,
            total: s.classesHeld,
            barTone: s.percentage < 75 ? 'warning' : s.percentage < 85 ? 'primary' : 'accent',
            guidance: s.guidance,
          }))
        : INITIAL_SUBJECTS;

      const mappedLogs: AttendanceLogItem[] =
        attendanceData?.recentLogs?.map((log) => ({
          id: log.id,
          subject: log.subjectName,
          dateTimeMeta: `${formatShortDateTime(log.markedAt)} · ${
            log.verificationMethod === 'QR_PASSKEY'
              ? 'QR + Biometric'
              : log.verificationMethod === 'MANUAL'
                ? log.room
                : 'QR Verify'
          }`,
          status:
            log.status === 'ABSENT'
              ? 'Absent'
              : log.status === 'LATE'
                ? 'Late'
                : log.status === 'PENDING_REVIEW'
                  ? 'Pending Review'
                  : 'Present',
        })) ?? [];

      if (activeSessionData) {
        setActiveSession({
          sessionId: activeSessionData.sessionId,
          offeringId: activeSessionData.offeringId,
          subjectCode: activeSessionData.subject.code,
          subjectName: activeSessionData.subject.name,
          teacherName: activeSessionData.teacher.fullName,
          room: activeSessionData.room,
          startedAt: activeSessionData.startedAt,
          alreadyMarked: activeSessionData.alreadyMarked,
          myRecordStatus: activeSessionData.myRecordStatus,
          myMarkedAt: activeSessionData.myMarkedAt,
          demoSessionCode: activeSessionData.demoSessionCode,
          policy: activeSessionData.policy,
          networkStatus: activeSessionData.networkStatus,
        });
      } else {
        setActiveSession(null);
      }

      const dayKeys: Array<DaySchedule['key']> = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
      const shortLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const fullDayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const todayIso = toIsoLocalDate(new Date());

      const mappedSchedules: DaySchedule[] = dayKeys.map((key, idx) => {
        const d = new Date(monday);
        d.setDate(monday.getDate() + idx);
        const iso = toIsoLocalDate(d);
        const monthShort = d.toLocaleString('en-US', { month: 'short' });
        const dayClasses = (timetableData?.classes ?? []).filter((c) => c.date === iso);

        const items: TimetableLecture[] = dayClasses.map((c, cIdx) => ({
          id: `${c.slotId}-${c.date}`,
          name: c.subject.name,
          subjectCode: c.subject.code,
          teacherName: c.teacher.fullName,
          room: c.room,
          meta: `${c.subject.code} · ${c.teacher.fullName} · Room ${c.room}${
            c.changeInfo?.isModified ? ` · ${c.changeInfo.exceptionType}` : ''
          }`,
          time:
            iso === todayIso && cIdx === 0
              ? `${formatTime12h(c.startTime)} – ${formatTime12h(c.endTime)}`
              : formatTime12h(c.startTime),
          dur: durationMinutes(c.startTime, c.endTime),
          upNext: iso === todayIso && cIdx === 0 && !c.isCancelled,
          isModified: Boolean(c.changeInfo?.isModified),
          modificationNote: c.changeInfo?.reason,
          isCancelled: c.isCancelled,
        }));

        return {
          key,
          shortLabel: shortLabels[idx],
          dayNumber: d.getDate(),
          isoDate: iso,
          title: `${fullDayNames[idx]}, ${monthShort} ${d.getDate()}`,
          count: `${items.length} ${items.length === 1 ? 'Lecture' : 'Lectures'}`,
          items,
        };
      });

      const now = new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();
      const mergedCalendar: Record<number, CalendarDayEntry> = {};

      const pushCalEvent = (dt: Date, item: CalendarAgendaItem) => {
        if (dt.getMonth() !== currentMonth || dt.getFullYear() !== currentYear) return;
        const dayNum = dt.getDate();
        const weekday = WEEKDAY_NAMES[dt.getDay()];
        const monthShort = dt.toLocaleString('en-US', { month: 'short' });
        const existing = mergedCalendar[dayNum] ?? {
          label: `${weekday}, ${monthShort} ${dayNum}`,
          dotTone: item.tone,
          items: [],
        };
        existing.items.push(item);
        mergedCalendar[dayNum] = existing;
      };

      for (const ev of instEvents) {
        const dt = new Date(ev.startsAt);
        const tone: CalendarAgendaItem['tone'] =
          ev.eventType === 'EXAM'
            ? 'error'
            : ev.eventType === 'HOLIDAY'
              ? 'success'
              : ev.eventType === 'DEADLINE'
                ? 'warning'
                : 'primary';
        pushCalEvent(dt, {
          id: ev.id,
          title: ev.title,
          time:
            ev.eventType === 'HOLIDAY'
              ? 'All Day'
              : dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
          meta: ev.description || `Official College ${ev.eventType}`,
          tone,
          source: 'INSTITUTIONAL',
        });
      }

      for (const pev of personalEvents) {
        const dt = new Date(pev.startsAt);
        pushCalEvent(dt, {
          id: pev.id,
          title: pev.title,
          time: dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
          meta: pev.notes ? `${pev.notes} · Private` : 'Personal Study Reminder · Private',
          tone: 'accent',
          source: 'PERSONAL',
        });
      }

      const mappedAssignments: AssignmentItem[] = assignmentsData.map((a) => {
        const sub = a.mySubmission;
        const dueDate = new Date(a.dueAt);
        const hoursUntilDue = (dueDate.getTime() - Date.now()) / 3600000;
        const isGraded = Boolean(sub?.grade);
        const isSubmitted = Boolean(sub) && !isGraded;
        const status: AssignmentItem['status'] = isGraded
          ? 'graded'
          : isSubmitted
            ? 'submitted'
            : 'pending';

        const dueLabel = `${dueDate.toLocaleString('en-US', { month: 'short' })} ${dueDate.getDate()}, ${dueDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;

        return {
          id: a.id,
          title: a.title,
          courseCode: a.subject.code,
          professor: a.teacher.fullName,
          details: sub ? sub.originalFilename : a.instructions,
          dueText: isGraded
            ? 'Graded'
            : isSubmitted && sub
              ? `Turned in ${formatShortDateTime(sub.submittedAt)}`
              : dueLabel,
          constraintText: `PDF, DOC, TXT, IMG · Max ${a.maxFileSizeMb} MB`,
          status,
          badgeText: isGraded
            ? 'Graded'
            : sub?.status === 'LATE'
              ? 'Submitted Late'
              : isSubmitted
                ? 'Submitted'
                : hoursUntilDue <= 96
                  ? 'Due Soon'
                  : 'Pending',
          badgeTone: isGraded
            ? 'success'
            : sub?.status === 'LATE'
              ? 'warning'
              : isSubmitted
                ? 'accent'
                : hoursUntilDue <= 96
                  ? 'warning'
                  : 'primary',
          scoreText: sub?.grade ?? undefined,
          submittedFileName: sub?.originalFilename,
          isUrgent: status === 'pending' && hoursUntilDue <= 96,
        };
      });

      const categoryLabelMap: Record<string, string> = {
        TEACHER_NOTE: 'Teacher Notes',
        PYQ: 'Previous-Year Paper',
        DAILY_CLASS_NOTE: 'Daily Class Notes',
        STUDENT_SHARED_NOTE: 'Student Shared Notes',
      };

      const mappedMaterials: StudyMaterial[] = studyData.map((r) => ({
        id: r.id,
        subject: r.subject.code,
        resourceType: r.category,
        category: `${r.subject.code} · ${categoryLabelMap[r.category] ?? r.category}`,
        title: r.title,
        meta: `${formatBytes(r.fileSizeBytes)} · ${
          r.lectureDate
            ? `Lecture ${r.lectureDate}`
            : r.academicYear
              ? `AY ${r.academicYear}`
              : formatShortDateTime(r.createdAt)
        }`,
        fileName: r.originalFilename,
        downloadUrl: r.downloadUrl,
        icon:
          r.category === 'PYQ'
            ? 'layers'
            : r.category === 'DAILY_CLASS_NOTE'
              ? 'database'
              : 'file-text',
        tone: r.category === 'PYQ' || r.category === 'DAILY_CLASS_NOTE' ? 'primary' : 'accent',
        summary: r.description || `Study material for ${r.subject.name}.`,
        topics: [
          r.subject.name,
          ...(r.topicTag ? [r.topicTag] : []),
          ...(r.lectureDate ? [`Captured on ${r.lectureDate}`] : []),
        ],
      }));

      const mappedNotifications: NotificationItem[] =
        notificationsData?.notifications.map((n) => {
          const isAttendance =
            n.type === 'LOW_ATTENDANCE_ALERT' || n.type === 'ATTENDANCE_CORRECTION';
          const isAssignment =
            n.type === 'ASSIGNMENT_CREATED' || n.type === 'SUBMISSION_CONFIRMED';
          const isTimetable = n.type === 'TIMETABLE_SUBSTITUTION';

          return {
            id: n.id,
            title: n.title,
            body: n.body,
            timeAgo: formatRelativeTime(n.createdAt),
            unread: !n.isRead,
            category: n.type === 'EVENT_ANNOUNCED' ? 'campus' : 'academic',
            tone: isAttendance
              ? 'warning'
              : isAssignment
                ? 'success'
                : isTimetable
                  ? 'primary'
                  : 'accent',
            icon: isAttendance
              ? 'alert-triangle'
              : isAssignment
                ? 'check-circle-2'
                : isTimetable
                  ? 'calendar-clock'
                  : 'book-marked',
            targetScreen: isAttendance
              ? 'attendance'
              : isAssignment
                ? 'assignments'
                : isTimetable
                  ? 'timetable'
                  : 'calendar',
          };
        }) ?? [];

      const mappedCourses: EnrolledCourse[] =
        offeringsData.length > 0
          ? offeringsData.map((o, idx) => ({
              code: o.subject.code,
              name: o.subject.name,
              credits: o.subject.credits,
              grade: 'In Progress',
              tone: idx % 2 === 0 ? 'accent' : 'success',
            }))
          : ENROLLED_COURSES;

      setBackendConnected(true);
      setIsAuthenticated(true);
      setState((prev) => ({
        ...prev,
        userRole: meData.role,
        student: mappedStudent,
        subjects: mappedSubjects,
        attendanceLogs: mappedLogs,
        qrVerified: Boolean(activeSessionData?.alreadyMarked),
        weeklySchedules: mappedSchedules,
        calendarEvents: mergedCalendar,
        assignments: mappedAssignments,
        studyMaterials: mappedMaterials,
        notifications: mappedNotifications,
        enrolledCourses: mappedCourses,
        preferences: meData.preferences
          ? { ...prev.preferences, ...meData.preferences }
          : prev.preferences,
      }));
    } catch (err) {
      if (err instanceof SmartEduApiError && err.status === 401) {
        clearStoredTokens();
        setIsAuthenticated(false);
        setState((prev) => ({ ...prev, screen: 'login' }));
      } else {
        setBackendConnected(false);
      }
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    if (getStoredAccessToken()) {
      void refreshFromBackend();
    }
  }, [refreshFromBackend]);

  const login = useCallback(
    async (identifier: string, password: string): Promise<boolean> => {
      try {
        const res = await apiRequest<{
          accessToken: string;
          refreshToken: string;
          user: { fullName: string; role: UserRole };
        }>('/api/v1/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            identifier: identifier.trim(),
            password,
            deviceLabel: 'SmartEdu Web App',
          }),
        });

        setStoredTokens(res.accessToken, res.refreshToken);
        setIsAuthenticated(true);
        setBackendConnected(true);
        await refreshFromBackend();
        const landing: ScreenId =
          res.user.role === 'ADMIN'
            ? 'admin-dashboard'
            : res.user.role === 'TEACHER'
              ? 'teacher-dashboard'
              : 'home';
        navigate(landing);
        showToast(`Signed in as ${res.user.fullName}`);
        return true;
      } catch (err) {
        if (isBackendUnavailable(err)) {
          const lower = identifier.trim().toLowerCase();
          const role: UserRole =
            lower.includes('admin') || lower.startsWith('adm')
              ? 'ADMIN'
              : lower.includes('prof') || lower.includes('teacher') || lower.startsWith('tch')
                ? 'TEACHER'
                : 'STUDENT';
          const name =
            role === 'ADMIN'
              ? 'Dr. Kavita Rao'
              : role === 'TEACHER'
                ? 'Dr. Priya Sharma'
                : 'Aarav Verma';
          setIsAuthenticated(true);
          setBackendConnected(false);
          setActiveSession({
            sessionId: 'demo-session',
            offeringId: 'demo-offering',
            subjectCode: 'CS501',
            subjectName: 'Data Structures & Algorithms',
            teacherName: 'Dr. Priya Sharma',
            room: 'CS-101',
            startedAt: new Date().toISOString(),
            alreadyMarked: false,
            myRecordStatus: null,
            myMarkedAt: null,
            demoSessionCode: '482910',
            policy: {
              requirePrimaryDevice: false,
              enableGeoSignals: false,
              enableIpLock: false,
              campusRadiusMeters: 500,
            },
            networkStatus: { observedIp: 'Campus Demo', ipAllowed: true },
          });
          setState((prev) => ({
            ...prev,
            userRole: role,
            student: {
              ...prev.student,
              name,
              firstName: name.split(' ')[0],
              email: lower.includes('@') ? lower : prev.student.email,
              studentId:
                role === 'ADMIN' ? 'ADM001' : role === 'TEACHER' ? 'TCH001' : 'CSE2024001',
            },
          }));
          const landing: ScreenId =
            role === 'ADMIN'
              ? 'admin-dashboard'
              : role === 'TEACHER'
                ? 'teacher-dashboard'
                : 'home';
          navigate(landing);
          showToast(`Signed in as ${name} (GitHub Pages Demo Mode)`);
          return true;
        }
        const msg =
          err instanceof SmartEduApiError
            ? err.message
            : 'Cannot reach SmartEdu backend (is it running on port 4000?)';
        showToast(msg);
        return false;
      }
    },
    [navigate, refreshFromBackend, showToast],
  );

  const registerAccount = useCallback(
    async (input: {
      fullName: string;
      email: string;
      rollOrEmployeeId: string;
      password: string;
      role: UserRole;
      departmentId?: string;
      classGroupId?: string;
    }): Promise<boolean> => {
      try {
        const res = await apiRequest<{
          accessToken: string;
          refreshToken: string;
          user: { fullName: string; role: UserRole };
        }>('/api/v1/auth/register', {
          method: 'POST',
          body: JSON.stringify(input),
        });

        setStoredTokens(res.accessToken, res.refreshToken);
        setIsAuthenticated(true);
        setBackendConnected(true);
        await refreshFromBackend();
        const landing: ScreenId =
          res.user.role === 'ADMIN'
            ? 'admin-dashboard'
            : res.user.role === 'TEACHER'
              ? 'teacher-dashboard'
              : 'home';
        navigate(landing);
        showToast(`Account created! Welcome, ${res.user.fullName}`);
        return true;
      } catch (err) {
        if (isBackendUnavailable(err)) {
          setIsAuthenticated(true);
          setBackendConnected(false);
          setState((prev) => ({
            ...prev,
            userRole: input.role,
            student: {
              ...prev.student,
              name: input.fullName,
              firstName: input.fullName.split(' ')[0] || input.fullName,
              email: input.email,
              studentId: input.rollOrEmployeeId.toUpperCase(),
            },
          }));
          const landing: ScreenId =
            input.role === 'ADMIN'
              ? 'admin-dashboard'
              : input.role === 'TEACHER'
                ? 'teacher-dashboard'
                : 'home';
          navigate(landing);
          showToast(`Account created for ${input.fullName} (Demo Mode)`);
          return true;
        }
        const msg =
          err instanceof SmartEduApiError
            ? err.message
            : 'Could not create account — check your details';
        showToast(msg);
        return false;
      }
    },
    [navigate, refreshFromBackend, showToast],
  );

  const loginDemoStudent = useCallback(async (): Promise<boolean> => {
    return login('student1@smartedu.edu', 'SmartEdu@123');
  }, [login]);

  const loginDemoTeacher = useCallback(async (): Promise<boolean> => {
    return login('prof.sharma@smartedu.edu', 'SmartEdu@123');
  }, [login]);

  const loginDemoAdmin = useCallback(async (): Promise<boolean> => {
    return login('admin@smartedu.edu', 'SmartEdu@123');
  }, [login]);

  const logout = useCallback(async () => {
    const refreshToken = getStoredRefreshToken();
    if (refreshToken) {
      await apiRequest('/api/v1/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
        skipAuthRetry: true,
      }).catch(() => undefined);
    }
    clearStoredTokens();
    setIsAuthenticated(false);
    setActiveSession(null);
    setActiveDevice(null);
    setTeacherOfferings([]);
    setState((prev) => ({ ...prev, userRole: 'STUDENT' }));
    navigate('login');
    showToast('Signed out of SMARTEDU');
  }, [navigate, showToast]);

  const setSelectedCalendarDay = useCallback((day: number) => {
    setState((prev) => ({ ...prev, selectedCalendarDay: day }));
  }, []);

  const setBiometricMethod = useCallback((method: BiometricMethod) => {
    setState((prev) => ({ ...prev, biometricMethod: method }));
  }, []);

  const markQrAttendance = useCallback(
    async (
      codeOrToken?: string,
      extra?: {
        location?: { lat: number; lng: number; accuracyMeters?: number };
        usePasskey?: boolean;
      },
    ): Promise<AttendanceVerifyResult> => {
      const candidate = (codeOrToken ?? activeSession?.demoSessionCode ?? '').trim();
      if (!candidate) {
        const reason = 'No active QR session found. Scan a classroom QR or enter the 6-digit code.';
        showToast(reason);
        return { ok: false, outcome: 'REJECTED', reason };
      }

      let webauthnResponse: unknown = undefined;
      let localUserVerified = false;

      const shouldPromptPasskey =
        Boolean(extra?.usePasskey || activeSession?.policy?.requirePrimaryDevice) &&
        Boolean(activeDevice) &&
        browserSupportsWebAuthn();

      if (shouldPromptPasskey) {
        try {
          const challengeData = await apiRequest<{
            deviceName: string;
            options: PublicKeyCredentialRequestOptionsJSON;
          }>('/api/v1/attendance/verify/challenge', { method: 'POST' });

          webauthnResponse = await startAuthentication({ optionsJSON: challengeData.options });
          localUserVerified = true;
        } catch (err) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Biometric passkey prompt cancelled or unavailable';
          showToast(`Biometric note: ${msg}`);
        }
      }

      const payload: Record<string, unknown> = /^\d{6}$/.test(candidate)
        ? { sessionCode: candidate, localUserVerified }
        : { qrToken: candidate, localUserVerified };

      if (extra?.location) {
        payload.location = extra.location;
      }
      if (webauthnResponse) {
        payload.webauthnResponse = webauthnResponse;
      }
      if (activeDevice?.credentialId) {
        payload.credentialId = activeDevice.credentialId;
      }

      try {
        const res = await apiRequest<{
          outcome: 'ACCEPTED' | 'PENDING_REVIEW' | 'UNABLE_TO_VERIFY' | 'REJECTED';
          status?: string;
          reason: string;
          riskFlags?: string[];
          alreadyMarked?: boolean;
          subject?: { code: string; name: string };
        }>('/api/v1/attendance/verify/submit', {
          method: 'POST',
          body: JSON.stringify(payload),
        });

        setState((prev) => ({ ...prev, qrVerified: res.outcome === 'ACCEPTED' || res.outcome === 'PENDING_REVIEW' }));
        await refreshFromBackend();
        showToast(
          res.outcome === 'PENDING_REVIEW'
            ? `Recorded for teacher review (${(res.riskFlags ?? []).join(', ')})`
            : res.subject
              ? `Attendance verified for ${res.subject.code}`
              : res.reason,
        );
        return {
          ok: res.outcome === 'ACCEPTED' || res.outcome === 'PENDING_REVIEW',
          outcome: res.outcome,
          status: res.status,
          reason: res.reason,
          riskFlags: res.riskFlags,
          alreadyMarked: res.alreadyMarked,
        };
      } catch (err) {
        if (isBackendUnavailable(err)) {
          setState((prev) => ({
            ...prev,
            qrVerified: true,
            subjects: prev.subjects.map((s, idx) =>
              idx === 0 ? { ...s, attended: s.attended + 1, total: s.total + 1 } : s,
            ),
            attendanceLogs: [
              {
                id: `demo-log-${Date.now()}`,
                subject: activeSession?.subjectName ?? 'Data Structures & Algorithms',
                dateTimeMeta: `${formatShortDateTime(new Date().toISOString())} · QR Verify`,
                status: 'Present',
              },
              ...prev.attendanceLogs,
            ],
          }));
          showToast('Attendance verified (Demo Mode)');
          return { ok: true, outcome: 'ACCEPTED', status: 'PRESENT', reason: 'Verified in Demo Mode' };
        }
        const reason =
          err instanceof SmartEduApiError ? err.message : 'Attendance verification failed';
        showToast(reason);
        return { ok: false, outcome: 'REJECTED', reason };
      }
    },
    [activeDevice, activeSession, refreshFromBackend, showToast],
  );

  const disputeAttendanceRecord = useCallback(
    async (recordId: string, reason: string): Promise<boolean> => {
      try {
        await apiRequest(`/api/v1/attendance/records/${recordId}/dispute`, {
          method: 'POST',
          body: JSON.stringify({ reason }),
        });
        await refreshFromBackend();
        showToast('Dispute submitted — your teacher has been notified');
        return true;
      } catch (err) {
        showToast(err instanceof SmartEduApiError ? err.message : 'Could not submit dispute');
        return false;
      }
    },
    [refreshFromBackend, showToast],
  );

  const addCalendarReminder = useCallback(
    async (day: number, item: Omit<CalendarAgendaItem, 'id'>) => {
      const now = new Date();
      let hours = 17;
      let minutes = 0;
      const match = item.time.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
      if (match) {
        hours = Number(match[1]);
        minutes = Number(match[2]);
        const meridiem = match[3]?.toUpperCase();
        if (meridiem === 'PM' && hours < 12) hours += 12;
        if (meridiem === 'AM' && hours === 12) hours = 0;
      }
      const eventDate = new Date(now.getFullYear(), now.getMonth(), day, hours, minutes, 0);

      try {
        await apiRequest('/api/v1/calendar/personal', {
          method: 'POST',
          body: JSON.stringify({
            title: item.title,
            notes: item.meta,
            startsAt: eventDate.toISOString(),
            reminderMinutesBefore: 30,
          }),
        });
        await refreshFromBackend();
        showToast('Private reminder saved to your calendar');
      } catch (err) {
        if (isBackendUnavailable(err)) {
          const weekday = WEEKDAY_NAMES[eventDate.getDay()];
          const monthShort = eventDate.toLocaleString('en-US', { month: 'short' });
          setState((prev) => {
            const existing = prev.calendarEvents[day] ?? {
              label: `${weekday}, ${monthShort} ${day}`,
              dotTone: 'accent' as const,
              items: [],
            };
            return {
              ...prev,
              calendarEvents: {
                ...prev.calendarEvents,
                [day]: {
                  ...existing,
                  items: [
                    ...existing.items,
                    { ...item, id: `local-cal-${Date.now()}`, source: 'PERSONAL' },
                  ],
                },
              },
            };
          });
          showToast('Private reminder saved (Demo Mode)');
          return;
        }
        const msg = err instanceof SmartEduApiError ? err.message : 'Failed to save reminder';
        showToast(msg);
      }
    },
    [refreshFromBackend, showToast],
  );

  const deleteCalendarReminder = useCallback(
    async (eventId: string) => {
      try {
        await apiRequest(`/api/v1/calendar/personal/${eventId}`, { method: 'DELETE' });
        await refreshFromBackend();
        showToast('Personal reminder deleted');
      } catch (err) {
        if (isBackendUnavailable(err)) {
          setState((prev) => {
            const nextEvents: Record<number, CalendarDayEntry> = {};
            for (const [k, entry] of Object.entries(prev.calendarEvents)) {
              const filtered = entry.items.filter((i) => i.id !== eventId);
              if (filtered.length > 0) {
                nextEvents[Number(k)] = { ...entry, items: filtered };
              }
            }
            return { ...prev, calendarEvents: nextEvents };
          });
          showToast('Personal reminder deleted');
          return;
        }
        showToast(err instanceof SmartEduApiError ? err.message : 'Could not delete reminder');
      }
    },
    [refreshFromBackend, showToast],
  );

  const submitAssignment = useCallback(
    async (assignmentId: string, file: File): Promise<boolean> => {
      try {
        const formData = new FormData();
        formData.append('file', file);

        await apiRequest(`/api/v1/assignments/${assignmentId}/submit`, {
          method: 'POST',
          body: formData,
          isFormData: true,
        });

        await refreshFromBackend();
        showToast(`Submitted ${file.name}`);
        return true;
      } catch (err) {
        if (isBackendUnavailable(err)) {
          setState((prev) => ({
            ...prev,
            assignments: prev.assignments.map((a) =>
              a.id === assignmentId
                ? {
                    ...a,
                    status: 'submitted',
                    badgeText: 'Submitted',
                    badgeTone: 'accent',
                    details: file.name,
                    submittedFileName: file.name,
                    dueText: 'Turned in just now',
                    isUrgent: false,
                  }
                : a,
            ),
          }));
          showToast(`Submitted ${file.name} (Demo Mode)`);
          return true;
        }
        const msg = err instanceof SmartEduApiError ? err.message : 'File upload failed';
        showToast(msg);
        return false;
      }
    },
    [refreshFromBackend, showToast],
  );

  const downloadStudyMaterial = useCallback(
    async (material: StudyMaterial) => {
      if (!material.downloadUrl) {
        showToast(`Saved ${material.fileName}`);
        return;
      }
      try {
        await downloadAuthenticatedFile(material.downloadUrl, material.fileName);
        showToast(`Downloaded ${material.fileName}`);
      } catch (err) {
        const msg = err instanceof SmartEduApiError ? err.message : 'Download failed';
        showToast(msg);
      }
    },
    [showToast],
  );

  const uploadStudyResource = useCallback(
    async (formData: FormData): Promise<boolean> => {
      try {
        await apiRequest('/api/v1/study-hub/resources', {
          method: 'POST',
          body: formData,
          isFormData: true,
        });
        await refreshFromBackend();
        showToast('Study material published to Study Hub');
        return true;
      } catch (err) {
        const msg = err instanceof SmartEduApiError ? err.message : 'Upload failed';
        showToast(msg);
        return false;
      }
    },
    [refreshFromBackend, showToast],
  );

  const reportStudyResource = useCallback(
    async (resourceId: string, reason: string): Promise<boolean> => {
      try {
        await apiRequest(`/api/v1/study-hub/resources/${resourceId}/report`, {
          method: 'POST',
          body: JSON.stringify({ reason }),
        });
        await refreshFromBackend();
        showToast('Report submitted for moderation review');
        return true;
      } catch (err) {
        const msg = err instanceof SmartEduApiError ? err.message : 'Could not submit report';
        showToast(msg);
        return false;
      }
    },
    [refreshFromBackend, showToast],
  );

  const markAllNotificationsRead = useCallback(async () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, unread: false })),
    }));
    try {
      await apiRequest('/api/v1/notifications/read-all', { method: 'PATCH' });
      showToast('All notifications marked as read');
    } catch {
      showToast('Could not sync read status');
    }
  }, [showToast]);

  const markNotificationRead = useCallback(async (notificationId: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === notificationId ? { ...n, unread: false } : n,
      ),
    }));
    await apiRequest(`/api/v1/notifications/${notificationId}/read`, { method: 'PATCH' }).catch(
      () => undefined,
    );
  }, []);

  const togglePreference = useCallback(
    (key: keyof UserPreferences, label: string) => {
      setState((prev) => {
        const nextVal = !prev.preferences[key];
        const nextPrefs = {
          ...prev.preferences,
          [key]: nextVal,
        };
        showToast(`${label} turned ${nextVal ? 'on' : 'off'}`);
        void apiRequest('/api/v1/auth/me', {
          method: 'PATCH',
          body: JSON.stringify({ preferences: { [key]: nextVal } }),
        }).catch(() => undefined);
        return {
          ...prev,
          preferences: nextPrefs,
        };
      });
    },
    [showToast],
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<boolean> => {
      try {
        await apiRequest('/api/v1/auth/change-password', {
          method: 'POST',
          body: JSON.stringify({ currentPassword, newPassword }),
        });
        showToast('Password updated securely');
        return true;
      } catch (err) {
        showToast(err instanceof SmartEduApiError ? err.message : 'Password update failed');
        return false;
      }
    },
    [showToast],
  );

  const updateStudentProfile = useCallback(
    async (updates: Partial<Pick<StudentProfile, 'name' | 'email' | 'section'>>) => {
      try {
        await apiRequest('/api/v1/auth/me', {
          method: 'PATCH',
          body: JSON.stringify({
            ...(updates.name ? { fullName: updates.name } : {}),
            ...(updates.email ? { email: updates.email } : {}),
          }),
        });
        await refreshFromBackend();
        showToast('Profile details saved');
      } catch (err) {
        const msg = err instanceof SmartEduApiError ? err.message : 'Failed to update profile';
        showToast(msg);
      }
    },
    [refreshFromBackend, showToast],
  );

  const requestPasswordReset = useCallback(
    async (email: string): Promise<boolean> => {
      try {
        await apiRequest('/api/v1/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim() }),
        });
        showToast('Password reset link sent');
        return true;
      } catch (err) {
        const msg = err instanceof SmartEduApiError ? err.message : 'Reset request failed';
        showToast(msg);
        return false;
      }
    },
    [showToast],
  );

  // Real WebAuthn Face ID / Fingerprint / Windows Hello enrollment
  const enrollBiometricPasskey = useCallback(
    async (deviceLabel = 'Primary Biometric Device'): Promise<boolean> => {
      if (!browserSupportsWebAuthn()) {
        showToast('This browser does not support WebAuthn Passkeys.');
        return false;
      }

      try {
        const optionsJSON = await apiRequest<PublicKeyCredentialCreationOptionsJSON>(
          '/api/v1/auth/passkeys/register/options',
          { method: 'POST' },
        );

        const attResp = await startRegistration({ optionsJSON });

        const saved = await apiRequest<ActiveDeviceInfo>('/api/v1/auth/passkeys/register/verify', {
          method: 'POST',
          body: JSON.stringify({
            response: attResp,
            deviceName: deviceLabel,
          }),
        });

        setActiveDevice(saved);
        showToast(`Biometric passkey enrolled: ${saved.deviceName}`);
        return true;
      } catch (err) {
        const msg =
          err instanceof SmartEduApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Biometric enrollment cancelled or unavailable on this device';
        showToast(msg);
        return false;
      }
    },
    [showToast],
  );

  // Real WebAuthn Face ID / Fingerprint sign-in (with graceful fallback explanation)
  const loginWithBiometricPasskey = useCallback(
    async (identifier: string, method: BiometricMethod): Promise<boolean> => {
      // If user is already logged in (e.g. came from Profile -> "Verify Now"), enroll or verify
      if (getStoredAccessToken()) {
        if (!activeDevice) {
          const enrolled = await enrollBiometricPasskey(
            method === 'face' ? 'Face ID / Windows Hello' : 'Fingerprint Authenticator',
          );
          if (enrolled) navigate(state.userRole === 'TEACHER' ? 'teacher-dashboard' : 'home');
          return enrolled;
        }
        try {
          const challenge = await apiRequest<{
            options: PublicKeyCredentialRequestOptionsJSON;
          }>('/api/v1/attendance/verify/challenge', { method: 'POST' });
          await startAuthentication({ optionsJSON: challenge.options });
          showToast(`${method === 'face' ? 'Face ID' : 'Fingerprint'} verified`);
          navigate(state.userRole === 'TEACHER' ? 'teacher-dashboard' : 'home');
          return true;
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : 'Biometric prompt cancelled',
          );
          return false;
        }
      }

      // Sign-in via registered WebAuthn passkey
      if (!browserSupportsWebAuthn()) {
        showToast('WebAuthn biometrics not supported in this browser. Sign in with password.');
        return false;
      }

      try {
        const authChallenge = await apiRequest<{
          userId: string;
          fullName: string;
          options: PublicKeyCredentialRequestOptionsJSON;
        }>('/api/v1/auth/passkeys/authenticate/options', {
          method: 'POST',
          body: JSON.stringify({ identifier: identifier.trim() }),
        });

        const assertion = await startAuthentication({ optionsJSON: authChallenge.options });

        const res = await apiRequest<{
          accessToken: string;
          refreshToken: string;
          user: { fullName: string; role: UserRole };
        }>('/api/v1/auth/passkeys/authenticate/verify', {
          method: 'POST',
          body: JSON.stringify({
            userId: authChallenge.userId,
            response: assertion,
            deviceLabel: method === 'face' ? 'Face ID Passkey' : 'Fingerprint Passkey',
          }),
        });

        setStoredTokens(res.accessToken, res.refreshToken);
        setIsAuthenticated(true);
        setBackendConnected(true);
        await refreshFromBackend();
        navigate(res.user.role === 'TEACHER' ? 'teacher-dashboard' : 'home');
        showToast(`Biometric sign-in successful: ${res.user.fullName}`);
        return true;
      } catch (err) {
        const msg =
          err instanceof SmartEduApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Biometric authentication unavailable';
        showToast(msg);
        return false;
      }
    },
    [activeDevice, enrollBiometricPasskey, navigate, refreshFromBackend, showToast, state.userRole],
  );

  const requestDeviceRecovery = useCallback(
    async (reason: string): Promise<boolean> => {
      try {
        await apiRequest('/api/v1/auth/device/recovery', {
          method: 'POST',
          body: JSON.stringify({ reason }),
        });
        showToast('Lost-device recovery request submitted for Admin approval');
        return true;
      } catch (err) {
        const msg = err instanceof SmartEduApiError ? err.message : 'Recovery request failed';
        showToast(msg);
        return false;
      }
    },
    [showToast],
  );

  const overallAttendance = useMemo(() => {
    const attended = state.subjects.reduce((sum, s) => sum + s.attended, 0);
    const total = state.subjects.reduce((sum, s) => sum + s.total, 0);
    const missed = Math.max(0, total - attended);
    const percentage = total > 0 ? Math.round((attended / total) * 100) : 100;
    return { attended, total, missed, percentage };
  }, [state.subjects]);

  const unreadNotificationCount = useMemo(
    () => state.notifications.filter((n) => n.unread).length,
    [state.notifications],
  );

  const pendingAssignmentCount = useMemo(
    () => state.assignments.filter((a) => a.status === 'pending').length,
    [state.assignments],
  );

  const value: AppContextValue = {
    ...state,
    isAuthenticated,
    isSyncing,
    backendConnected,
    activeSession,
    activeDevice,
    teacherOfferings,
    subjectsList,
    toastMessage,
    showToast,
    navigate,
    toggleTheme,
    setTheme,
    setSelectedCalendarDay,
    setBiometricMethod,
    login,
    registerAccount,
    loginDemoStudent,
    loginDemoTeacher,
    loginDemoAdmin,
    logout,
    refreshFromBackend,
    markQrAttendance,
    disputeAttendanceRecord,
    addCalendarReminder,
    deleteCalendarReminder,
    submitAssignment,
    downloadStudyMaterial,
    uploadStudyResource,
    reportStudyResource,
    markAllNotificationsRead,
    markNotificationRead,
    togglePreference,
    updateStudentProfile,
    changePassword,
    requestPasswordReset,
    enrollBiometricPasskey,
    loginWithBiometricPasskey,
    requestDeviceRecovery,
    overallAttendance,
    unreadNotificationCount,
    pendingAssignmentCount,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within AppProvider');
  }
  return ctx;
}
