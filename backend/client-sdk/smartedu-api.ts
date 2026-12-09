/**
 * SmartEdu Frontend Integration SDK (Zero-Dependency TypeScript Client)
 *
 * Works in Next.js, React (Vite), and React Native / Expo.
 * Copy this single file into your frontend project (e.g., src/lib/smartedu-api.ts)
 * and initialize with your backend URL (default: http://localhost:4000).
 */

export type UserRole = 'STUDENT' | 'TEACHER' | 'ADMIN';

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export class SmartEduApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

export interface LoginResponse extends AuthTokens {
  user: {
    id: string;
    email: string;
    rollOrEmployeeId: string;
    fullName: string;
    role: UserRole;
    department?: { id: string; code: string; name: string } | null;
    classGroup?: { id: string; name: string } | null;
  };
}

export interface QrPayload {
  qrToken: string;
  qrCodeDataUrl: string;
  issuedAt: string;
  expiresAt: string;
  ttlSeconds: number;
}

export interface SmartEduClientOptions {
  baseUrl?: string;
  getAccessToken?: () => string | null | Promise<string | null>;
  onUnauthorized?: () => void;
}

export function createSmartEduClient(options: SmartEduClientOptions = {}) {
  const baseUrl = (options.baseUrl ?? 'http://localhost:4000').replace(/\/$/, '');
  let inMemoryToken: string | null = null;

  async function resolveToken(): Promise<string | null> {
    if (options.getAccessToken) {
      return await options.getAccessToken();
    }
    return inMemoryToken;
  }

  async function request<T>(
    path: string,
    init: RequestInit & { isFormData?: boolean } = {},
  ): Promise<T> {
    const token = await resolveToken();
    const headers: Record<string, string> = {
      ...(init.isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init.headers as Record<string, string> | undefined),
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers,
    });

    const json = (await res.json().catch(() => ({}))) as { data?: T } & Partial<ApiErrorBody>;

    if (!res.ok) {
      if (res.status === 401 && options.onUnauthorized) {
        options.onUnauthorized();
      }
      throw new SmartEduApiError(
        res.status,
        json.error?.code ?? 'REQUEST_FAILED',
        json.error?.message ?? `Request failed with status ${res.status}`,
        json.error?.details,
      );
    }

    return json.data as T;
  }

  return {
    baseUrl,
    setAccessToken(token: string | null) {
      inMemoryToken = token;
    },

    /** Authenticated file download helper (returns Blob for browser save/preview) */
    async downloadFile(relativeUrl: string): Promise<Blob> {
      const token = await resolveToken();
      const res = await fetch(`${baseUrl}${relativeUrl}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        throw new SmartEduApiError(res.status, 'DOWNLOAD_FAILED', 'Failed to download file');
      }
      return res.blob();
    },

    auth: {
      async login(identifier: string, password: string, deviceLabel?: string) {
        const data = await request<LoginResponse>('/api/v1/auth/login', {
          method: 'POST',
          body: JSON.stringify({ identifier, password, deviceLabel }),
        });
        inMemoryToken = data.accessToken;
        return data;
      },
      refresh(refreshToken: string) {
        return request<AuthTokens>('/api/v1/auth/refresh', {
          method: 'POST',
          body: JSON.stringify({ refreshToken }),
        });
      },
      async logout(refreshToken: string) {
        const res = await request<{ loggedOut: boolean }>('/api/v1/auth/logout', {
          method: 'POST',
          body: JSON.stringify({ refreshToken }),
        });
        inMemoryToken = null;
        return res;
      },
      me() {
        return request<Record<string, unknown>>('/api/v1/auth/me');
      },
      getDeviceStatus() {
        return request<Record<string, unknown>>('/api/v1/auth/device');
      },
      registerDevice(input: { credentialId: string; publicKey: string; deviceName: string }) {
        return request<Record<string, unknown>>('/api/v1/auth/device/register', {
          method: 'POST',
          body: JSON.stringify(input),
        });
      },
      requestDeviceRecovery(reason: string) {
        return request<Record<string, unknown>>('/api/v1/auth/device/recovery', {
          method: 'POST',
          body: JSON.stringify({ reason }),
        });
      },
    },

    dashboard: {
      student() {
        return request<Record<string, unknown>>('/api/v1/dashboard/student');
      },
      teacher() {
        return request<Record<string, unknown>>('/api/v1/dashboard/teacher');
      },
      admin() {
        return request<Record<string, unknown>>('/api/v1/dashboard/admin');
      },
    },

    academics: {
      offerings() {
        return request<Array<Record<string, unknown>>>('/api/v1/academics/offerings');
      },
      roster(offeringId: string) {
        return request<Record<string, unknown>>(`/api/v1/academics/offerings/${offeringId}/roster`);
      },
      subjects() {
        return request<Array<Record<string, unknown>>>('/api/v1/academics/subjects');
      },
      teachers() {
        return request<Array<Record<string, unknown>>>('/api/v1/academics/teachers');
      },
    },

    attendance: {
      startSession(input: {
        offeringId: string;
        qrTtlSeconds?: number;
        lateAfterMinutes?: number;
        requirePrimaryDevice?: boolean;
        enableGeoSignals?: boolean;
      }) {
        return request<{ session: Record<string, unknown>; qr: QrPayload }>(
          '/api/v1/attendance/sessions',
          { method: 'POST', body: JSON.stringify(input) },
        );
      },
      refreshQr(sessionId: string) {
        return request<{ sessionId: string; qr: QrPayload }>(
          `/api/v1/attendance/sessions/${sessionId}/qr`,
        );
      },
      closeSession(sessionId: string) {
        return request<Record<string, unknown>>(`/api/v1/attendance/sessions/${sessionId}/close`, {
          method: 'POST',
        });
      },
      sessionRecords(sessionId: string) {
        return request<Record<string, unknown>>(`/api/v1/attendance/sessions/${sessionId}/records`);
      },
      scanQr(input: {
        qrToken: string;
        credentialId?: string;
        localUserVerified?: boolean;
        location?: { lat: number; lng: number; accuracyMeters?: number };
      }) {
        return request<Record<string, unknown>>('/api/v1/attendance/verify/submit', {
          method: 'POST',
          body: JSON.stringify(input),
        });
      },
      mySummary() {
        return request<Record<string, unknown>>('/api/v1/attendance/me/summary');
      },
      mySubjectHistory(subjectId: string) {
        return request<Record<string, unknown>>(`/api/v1/attendance/me/subjects/${subjectId}`);
      },
      correctRecord(recordId: string, input: { status: string; reason: string }) {
        return request<Record<string, unknown>>(`/api/v1/attendance/records/${recordId}`, {
          method: 'PATCH',
          body: JSON.stringify(input),
        });
      },
    },

    timetable: {
      get(params?: { date?: string; from?: string; to?: string }) {
        const qs = new URLSearchParams();
        if (params?.date) qs.set('date', params.date);
        if (params?.from) qs.set('from', params.from);
        if (params?.to) qs.set('to', params.to);
        const query = qs.toString();
        return request<Record<string, unknown>>(`/api/v1/timetable${query ? `?${query}` : ''}`);
      },
      publishException(input: {
        slotId: string;
        effectiveDate: string;
        exceptionType: 'SUBSTITUTION' | 'ROOM_CHANGE' | 'RESCHEDULED' | 'CANCELLED';
        substituteTeacherId?: string;
        newRoom?: string;
        newStartTime?: string;
        newEndTime?: string;
        reason: string;
      }) {
        return request<Record<string, unknown>>('/api/v1/timetable/exceptions', {
          method: 'POST',
          body: JSON.stringify(input),
        });
      },
    },

    calendar: {
      institutional(params?: { from?: string; to?: string; type?: string }) {
        const qs = new URLSearchParams();
        if (params?.from) qs.set('from', params.from);
        if (params?.to) qs.set('to', params.to);
        if (params?.type) qs.set('type', params.type);
        const query = qs.toString();
        return request<Array<Record<string, unknown>>>(
          `/api/v1/calendar/institutional${query ? `?${query}` : ''}`,
        );
      },
      createInstitutional(input: {
        title: string;
        description?: string;
        eventType: 'EXAM' | 'HOLIDAY' | 'EVENT' | 'DEADLINE' | 'ANNOUNCEMENT';
        startsAt: string;
        endsAt?: string;
        scopeType?: 'COLLEGE' | 'DEPARTMENT' | 'SEMESTER' | 'CLASS_GROUP';
        scopeId?: string;
      }) {
        return request<Record<string, unknown>>('/api/v1/calendar/institutional', {
          method: 'POST',
          body: JSON.stringify(input),
        });
      },
      personalList() {
        return request<Array<Record<string, unknown>>>('/api/v1/calendar/personal');
      },
      createPersonal(input: {
        title: string;
        notes?: string;
        startsAt: string;
        endsAt?: string;
        reminderMinutesBefore?: number;
      }) {
        return request<Record<string, unknown>>('/api/v1/calendar/personal', {
          method: 'POST',
          body: JSON.stringify(input),
        });
      },
      deletePersonal(id: string) {
        return request<{ deleted: boolean }>(`/api/v1/calendar/personal/${id}`, {
          method: 'DELETE',
        });
      },
    },

    assignments: {
      list(params?: { subjectId?: string; offeringId?: string }) {
        const qs = new URLSearchParams();
        if (params?.subjectId) qs.set('subjectId', params.subjectId);
        if (params?.offeringId) qs.set('offeringId', params.offeringId);
        const query = qs.toString();
        return request<Array<Record<string, unknown>>>(
          `/api/v1/assignments${query ? `?${query}` : ''}`,
        );
      },
      create(formDataOrJson: FormData | Record<string, unknown>) {
        const isForm = typeof FormData !== 'undefined' && formDataOrJson instanceof FormData;
        return request<Record<string, unknown>>('/api/v1/assignments', {
          method: 'POST',
          body: isForm ? formDataOrJson : JSON.stringify(formDataOrJson),
          isFormData: isForm,
        });
      },
      submitFile(assignmentId: string, file: File | Blob, filename?: string) {
        const fd = new FormData();
        if (filename) {
          fd.append('file', file, filename);
        } else {
          fd.append('file', file);
        }
        return request<Record<string, unknown>>(`/api/v1/assignments/${assignmentId}/submit`, {
          method: 'POST',
          body: fd,
          isFormData: true,
        });
      },
      submissions(assignmentId: string) {
        return request<Record<string, unknown>>(`/api/v1/assignments/${assignmentId}/submissions`);
      },
    },

    studyHub: {
      list(params?: {
        category?: 'TEACHER_NOTE' | 'PYQ' | 'STUDENT_SHARED_NOTE' | 'DAILY_CLASS_NOTE';
        subjectId?: string;
        semester?: number;
        academicYear?: string;
        lectureDate?: string;
        search?: string;
      }) {
        const qs = new URLSearchParams();
        if (params?.category) qs.set('category', params.category);
        if (params?.subjectId) qs.set('subjectId', params.subjectId);
        if (params?.semester) qs.set('semester', String(params.semester));
        if (params?.academicYear) qs.set('academicYear', params.academicYear);
        if (params?.lectureDate) qs.set('lectureDate', params.lectureDate);
        if (params?.search) qs.set('search', params.search);
        const query = qs.toString();
        return request<Array<Record<string, unknown>>>(
          `/api/v1/study-hub/resources${query ? `?${query}` : ''}`,
        );
      },
      upload(formData: FormData) {
        return request<Record<string, unknown>>('/api/v1/study-hub/resources', {
          method: 'POST',
          body: formData,
          isFormData: true,
        });
      },
      report(resourceId: string, reason: string) {
        return request<Record<string, unknown>>(`/api/v1/study-hub/resources/${resourceId}/report`, {
          method: 'POST',
          body: JSON.stringify({ reason }),
        });
      },
    },

    notifications: {
      list(unreadOnly = false) {
        return request<{ unreadCount: number; notifications: Array<Record<string, unknown>> }>(
          `/api/v1/notifications${unreadOnly ? '?unreadOnly=true' : ''}`,
        );
      },
      markRead(id: string) {
        return request<Record<string, unknown>>(`/api/v1/notifications/${id}/read`, {
          method: 'PATCH',
        });
      },
      markAllRead() {
        return request<{ markedReadCount: number }>('/api/v1/notifications/read-all', {
          method: 'PATCH',
        });
      },
    },
  };
}
