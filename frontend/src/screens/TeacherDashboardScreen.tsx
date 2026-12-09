import React, { useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarClock,
  ClipboardCheck,
  Plus,
  QrCode,
  Radio,
  Users,
  X,
} from 'lucide-react';
import { AvatarImage } from '../components/AvatarImage';
import { BrandLogo } from '../components/BrandLogo';
import { useApp } from '../context/AppContext';
import { apiRequest, SmartEduApiError } from '../lib/smarteduApi';

interface TeacherDashboardData {
  date: string;
  assignedOfferings: Array<{
    id: string;
    subject: { id: string; code: string; name: string };
    classGroup: { id: string; name: string };
    _count: { enrollments: number; attendanceSessions: number; assignments: number };
  }>;
  activeAttendanceSessions: Array<{
    id: string;
    startedAt: string;
    offering: { subject: { code: string; name: string }; classGroup: { name: string } };
    _count: { records: number };
  }>;
  recentAssignments: Array<{
    id: string;
    title: string;
    dueAt: string;
    subject: { code: string; name: string };
    submittedCount: number;
    totalEnrolled: number;
  }>;
}

export const TeacherDashboardScreen: React.FC = () => {
  const { navigate, showToast, student, unreadNotificationCount, teacherOfferings, refreshFromBackend } = useApp();
  const [dash, setDash] = useState<TeacherDashboardData | null>(null);
  const [showAddClass, setShowAddClass] = useState(false);
  const [subjCode, setSubjCode] = useState('');
  const [subjName, setSubjName] = useState('');

  const loadDash = () => {
    void apiRequest<TeacherDashboardData>('/api/v1/dashboard/teacher')
      .then(setDash)
      .catch(() => undefined);
  };

  useEffect(() => {
    loadDash();
  }, []);

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/v1/admin/offerings', {
        method: 'POST',
        body: JSON.stringify({
          subjectCode: subjCode.trim(),
          subjectName: subjName.trim(),
          credits: 3,
        }),
      });
      setSubjCode('');
      setSubjName('');
      setShowAddClass(false);
      await refreshFromBackend();
      loadDash();
      showToast('Class created & semester students auto-enrolled');
    } catch (err) {
      showToast(err instanceof SmartEduApiError ? err.message : 'Could not create class');
    }
  };

  const offerings = dash?.assignedOfferings ?? teacherOfferings;
  const activeSessions = dash?.activeAttendanceSessions ?? [];
  const recentAssignments = dash?.recentAssignments ?? [];

  return (
    <>
      <header className="px-4 lg:px-8 pt-4 lg:pt-6 pb-2 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate('teacher-dashboard')}
            className="lg:hidden inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
          >
            <BrandLogo size="md" />
            <span className="text-title-lg tracking-tight text-on-surface">SMARTEDU</span>
          </button>

          <div className="hidden lg:flex flex-col gap-0.5">
            <h1 className="text-headline-lg text-on-surface">
              Faculty Portal · {student.name}
            </h1>
            <p className="text-body-md text-on-surface-variant">
              Manage live QR attendance, coursework, notes &amp; timetable updates.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('notifications')}
              aria-label={`Notifications, ${unreadNotificationCount} unread`}
              className="relative inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container border border-outline-variant text-on-surface hover:bg-surface-container-high"
            >
              <Bell className="w-5 h-5" aria-hidden="true" />
              {unreadNotificationCount > 0 && (
                <span className="absolute top-2.5 right-2.5 inline-block w-2.5 h-2.5 rounded-full bg-accent ring-2 ring-surface-container" />
              )}
            </button>
            <button
              type="button"
              onClick={() => navigate('profile')}
              aria-label="Faculty Profile"
              className="w-11 h-11 rounded-full overflow-hidden border-2 border-outline-variant bg-surface-container shrink-0"
            >
              <AvatarImage src={student.avatarUrl} alt={student.name} />
            </button>
          </div>
        </div>

        <div className="lg:hidden flex flex-col gap-0.5">
          <h1 className="text-headline-lg text-on-surface">{student.name}</h1>
          <p className="text-body-md text-on-surface-variant">Faculty Portal · {student.studentId}</p>
        </div>
      </header>

      <main className="px-4 lg:px-8 pt-2 pb-6 flex flex-col gap-6">
        {/* Quick Actions */}
        <section aria-labelledby="faculty-actions-heading" className="flex flex-col gap-2">
          <h2 id="faculty-actions-heading" className="text-title-md text-on-surface">
            Classroom Actions
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => navigate('teacher-attendance')}
              className="min-h-[104px] p-4 rounded-md bg-primary text-on-primary flex flex-col items-start justify-between gap-2 text-left hover:bg-primary/90 active:scale-[0.98]"
            >
              <div className="w-10 h-10 rounded-sm bg-on-primary/15 flex items-center justify-center">
                <QrCode className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <span className="block text-label-lg">Start QR Session</span>
                <span className="block text-body-sm text-on-primary/90">
                  30s QR · Geo · IP Lock
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('teacher-assignments')}
              className="min-h-[104px] p-4 rounded-md bg-surface-container border border-outline-variant flex flex-col items-start justify-between gap-2 text-left hover:bg-surface-container-high"
            >
              <div className="w-10 h-10 rounded-sm bg-primary-container text-on-primary-container flex items-center justify-center">
                <ClipboardCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <span className="block text-label-lg text-on-surface">Assignments</span>
                <span className="block text-body-sm text-on-surface-variant">
                  Publish &amp; grade work
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('study-hub')}
              className="min-h-[104px] p-4 rounded-md bg-surface-container border border-outline-variant flex flex-col items-start justify-between gap-2 text-left hover:bg-surface-container-high"
            >
              <div className="w-10 h-10 rounded-sm bg-accent-container text-on-accent-container flex items-center justify-center">
                <BookOpen className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <span className="block text-label-lg text-on-surface">Notes &amp; Whiteboard</span>
                <span className="block text-body-sm text-on-surface-variant">
                  Upload slides &amp; PYQs
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('teacher-timetable')}
              className="min-h-[104px] p-4 rounded-md bg-surface-container border border-outline-variant flex flex-col items-start justify-between gap-2 text-left hover:bg-surface-container-high"
            >
              <div className="w-10 h-10 rounded-sm bg-warning-container text-on-warning-container flex items-center justify-center">
                <CalendarClock className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <span className="block text-label-lg text-on-surface">Substitutions</span>
                <span className="block text-body-sm text-on-surface-variant">
                  Update class &amp; notify
                </span>
              </div>
            </button>
          </div>
        </section>

        {/* Active Sessions Banner */}
        {activeSessions.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className="text-title-md text-on-surface">Live Attendance Sessions</h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
              {activeSessions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => navigate('teacher-attendance')}
                  className="p-4 rounded-md bg-surface-container border border-primary flex items-center justify-between gap-3 text-left hover:bg-surface-container-high"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-success-container text-on-success-container flex items-center justify-center shrink-0">
                      <Radio className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <span className="block text-label-lg text-on-surface truncate">
                        {s.offering.subject.code} · {s.offering.subject.name}
                      </span>
                      <span className="block text-body-sm text-on-surface-variant">
                        {s.offering.classGroup.name} · {s._count.records} check-in(s) recorded
                      </span>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-success-container text-on-success-container text-label-sm shrink-0">
                    OPEN
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Assigned Offerings */}
          <section className="lg:col-span-7 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-title-md text-on-surface">My Assigned Classes</h2>
              <button
                type="button"
                onClick={() => setShowAddClass((prev) => !prev)}
                className="min-h-[34px] px-3 rounded-sm bg-primary-container text-on-primary-container text-label-sm inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Class</span>
              </button>
            </div>
            {showAddClass && (
              <form
                onSubmit={handleAddClass}
                className="p-3.5 rounded-md bg-surface-container border border-accent flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-label-md text-on-surface">Create Class Offering (CSE-A)</span>
                  <button
                    type="button"
                    onClick={() => setShowAddClass(false)}
                    className="w-7 h-7 rounded-sm inline-flex items-center justify-center"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={subjCode}
                    onChange={(e) => setSubjCode(e.target.value)}
                    placeholder="Code (e.g. CS505)"
                    className="min-h-[40px] px-2.5 rounded-sm bg-surface-container-high border border-outline-variant text-body-sm text-on-surface"
                  />
                  <input
                    type="text"
                    required
                    value={subjName}
                    onChange={(e) => setSubjName(e.target.value)}
                    placeholder="Subject Name (e.g. AI Foundations)"
                    className="sm:col-span-2 min-h-[40px] px-2.5 rounded-sm bg-surface-container-high border border-outline-variant text-body-sm text-on-surface"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[38px] px-4 rounded-[12px] bg-primary text-on-primary text-label-sm self-start"
                >
                  Create &amp; Auto-Enroll Class
                </button>
              </form>
            )}
            <div className="flex flex-col gap-2">
              {offerings.map((off) => (
                <article
                  key={off.id}
                  className="p-4 rounded-md bg-surface-container border border-outline-variant flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <span className="text-label-sm text-accent">
                      {off.subject.code} · {off.classGroup.name}
                    </span>
                    <h3 className="text-label-lg text-on-surface">{off.subject.name}</h3>
                    <p className="text-body-sm text-on-surface-variant inline-flex items-center gap-1.5 mt-0.5">
                      <Users className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{off._count?.enrollments ?? 0} students enrolled</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('teacher-attendance')}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-[12px] bg-primary text-on-primary text-label-md hover:bg-primary/90 shrink-0"
                  >
                    Take Attendance
                  </button>
                </article>
              ))}
            </div>
          </section>

          {/* Recent Assignments */}
          <section className="lg:col-span-5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h2 className="text-title-md text-on-surface">Recent Coursework</h2>
              <button
                type="button"
                onClick={() => navigate('teacher-assignments')}
                className="text-label-sm text-accent hover:underline"
              >
                Manage All
              </button>
            </div>
            <div className="rounded-md bg-surface-container border border-outline-variant divide-y divide-outline-variant">
              {recentAssignments.length === 0 ? (
                <div className="p-4 text-body-sm text-on-surface-variant">
                  No assignments published yet.
                </div>
              ) : (
                recentAssignments.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => navigate('teacher-assignments')}
                    className="w-full text-left p-4 flex items-center justify-between gap-2 hover:bg-surface-container-high"
                  >
                    <div className="min-w-0">
                      <span className="block text-label-md text-on-surface truncate">{a.title}</span>
                      <span className="block text-body-sm text-on-surface-variant">
                        {a.subject.code} · Due {new Date(a.dueAt).toLocaleDateString()}
                      </span>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-accent-container text-on-accent-container text-label-sm tabular-nums shrink-0">
                      {a.submittedCount}/{a.totalEnrolled}
                    </span>
                  </button>
                ))
              )}
            </div>
          </section>
        </div>
      </main>
    </>
  );
};
