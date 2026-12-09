import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  CalendarPlus,
  Check,
  FileWarning,
  Plus,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AvatarImage } from '../components/AvatarImage';
import { BrandLogo } from '../components/BrandLogo';
import { useApp } from '../context/AppContext';
import { apiRequest, SmartEduApiError } from '../lib/smarteduApi';
import { UserRole } from '../types';

type AdminTab = 'overview' | 'users' | 'approvals' | 'audit';

interface AdminDash {
  counts: {
    students: number;
    teachers: number;
    subjects: number;
    openAttendanceSessions: number;
    pendingDeviceRecoveries: number;
  };
}

interface AdminUserRow {
  id: string;
  fullName: string;
  email: string;
  rollOrEmployeeId: string;
  role: UserRole;
  isActive: boolean;
  department?: { code: string } | null;
  classGroup?: { name: string } | null;
  activeDevice?: { deviceName: string } | null;
}

interface DeviceRecoveryRow {
  id: string;
  reason: string;
  status: string;
  createdAt: string;
  user: { fullName: string; email: string; rollOrEmployeeId: string };
}

interface ModerationRow {
  id: string;
  title: string;
  category: string;
  moderationStatus: string;
  subject: { code: string; name: string };
  uploadedBy: { fullName: string; rollOrEmployeeId: string };
  reports: Array<{ id: string; reason: string; reportedBy: { fullName: string } }>;
}

interface AuditLogRow {
  id: string;
  action: string;
  entityType: string;
  reason: string | null;
  ipAddress: string | null;
  createdAt: string;
  actor: { fullName: string; role: string };
}

export const AdminPortalScreen: React.FC = () => {
  const { navigate, showToast, student, unreadNotificationCount } = useApp();
  const [tab, setTab] = useState<AdminTab>('overview');

  const [dash, setDash] = useState<AdminDash | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [recoveries, setRecoveries] = useState<DeviceRecoveryRow[]>([]);
  const [modQueue, setModQueue] = useState<ModerationRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);

  // Publish institutional event state
  const [eventTitle, setEventTitle] = useState('');
  const [eventType, setEventType] = useState<'EXAM' | 'HOLIDAY' | 'EVENT' | 'DEADLINE' | 'ANNOUNCEMENT'>('EVENT');
  const [eventDate, setEventDate] = useState(() => new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 16));
  const [eventDesc, setEventDesc] = useState('');

  // Create user modal state
  const [showAddUser, setShowAddUser] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRoll, setNewRoll] = useState('');
  const [newPassword, setNewPassword] = useState('SmartEdu@123');
  const [newRole, setNewRole] = useState<UserRole>('STUDENT');

  const loadAll = useCallback(async () => {
    const [d, u, r, m, a] = await Promise.all([
      apiRequest<AdminDash>('/api/v1/dashboard/admin').catch(() => null),
      apiRequest<AdminUserRow[]>('/api/v1/admin/users').catch(() => []),
      apiRequest<DeviceRecoveryRow[]>('/api/v1/admin/device-recoveries').catch(() => []),
      apiRequest<ModerationRow[]>('/api/v1/admin/moderation').catch(() => []),
      apiRequest<AuditLogRow[]>('/api/v1/admin/audit-logs').catch(() => []),
    ]);
    if (d) setDash(d);
    setUsers(u);
    setRecoveries(r);
    setModQueue(m);
    setAuditLogs(a);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handlePublishEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/v1/calendar/institutional', {
        method: 'POST',
        body: JSON.stringify({
          title: eventTitle.trim(),
          description: eventDesc.trim() || undefined,
          eventType,
          startsAt: new Date(eventDate).toISOString(),
          scopeType: 'COLLEGE',
        }),
      });
      setEventTitle('');
      setEventDesc('');
      showToast('Official college event published & students notified');
      await loadAll();
    } catch (err) {
      showToast(err instanceof SmartEduApiError ? err.message : 'Could not publish event');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/v1/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          fullName: newName.trim(),
          email: newEmail.trim(),
          rollOrEmployeeId: newRoll.trim(),
          password: newPassword,
          role: newRole,
        }),
      });
      setShowAddUser(false);
      setNewName('');
      setNewEmail('');
      setNewRoll('');
      showToast('Account created successfully');
      await loadAll();
    } catch (err) {
      showToast(err instanceof SmartEduApiError ? err.message : 'Failed to create user');
    }
  };

  const handleToggleUserStatus = async (u: AdminUserRow) => {
    try {
      await apiRequest(`/api/v1/admin/users/${u.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          isActive: !u.isActive,
          reason: !u.isActive ? 'Re-activated by Admin' : 'Suspended by Admin',
        }),
      });
      showToast(`${u.fullName} ${!u.isActive ? 'activated' : 'deactivated'}`);
      await loadAll();
    } catch (err) {
      showToast(err instanceof SmartEduApiError ? err.message : 'Status update failed');
    }
  };

  const handleRecoveryDecision = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    try {
      await apiRequest(`/api/v1/auth/device/recovery/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ decision, reason: `Reviewed by ${student.name}` }),
      });
      showToast(`Device recovery ${decision.toLowerCase()}`);
      await loadAll();
    } catch (err) {
      showToast(err instanceof SmartEduApiError ? err.message : 'Action failed');
    }
  };

  const handleModerationDecision = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    try {
      await apiRequest(`/api/v1/study-hub/resources/${id}/moderate`, {
        method: 'PATCH',
        body: JSON.stringify({ moderationStatus: status, reason: `Moderated by ${student.name}` }),
      });
      showToast(`Resource ${status.toLowerCase()}`);
      await loadAll();
    } catch (err) {
      showToast(err instanceof SmartEduApiError ? err.message : 'Moderation failed');
    }
  };

  const pendingRecoveriesCount = recoveries.filter((r) => r.status === 'PENDING').length;

  return (
    <>
      <header className="px-4 lg:px-8 pt-4 lg:pt-6 pb-2 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="lg:hidden">
              <BrandLogo size="md" />
            </div>
            <div>
              <h1 className="text-headline-lg text-on-surface">Admin Portal</h1>
              <p className="text-body-sm text-on-surface-variant">
                {student.name} · Institutional Controls &amp; Audit History
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadAll()}
              aria-label="Refresh admin data"
              className="w-11 h-11 rounded-full bg-surface-container border border-outline-variant text-accent inline-flex items-center justify-center hover:bg-surface-container-high"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigate('notifications')}
              aria-label="Notifications"
              className="relative w-11 h-11 rounded-full bg-surface-container border border-outline-variant text-on-surface inline-flex items-center justify-center hover:bg-surface-container-high"
            >
              <Bell className="w-5 h-5" aria-hidden="true" />
              {unreadNotificationCount > 0 && (
                <span className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full bg-accent ring-2 ring-surface-container" />
              )}
            </button>
            <button
              type="button"
              onClick={() => navigate('profile')}
              className="w-11 h-11 rounded-full overflow-hidden border-2 border-outline-variant bg-surface-container shrink-0"
            >
              <AvatarImage src={student.avatarUrl} alt={student.name} />
            </button>
          </div>
        </div>

        {/* Admin Section Tabs */}
        <div
          role="tablist"
          className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-md bg-surface-container border border-outline-variant"
        >
          {(
            [
              { key: 'overview', label: 'Overview & Events' },
              { key: 'users', label: `Accounts (${users.length})` },
              {
                key: 'approvals',
                label: `Approvals (${pendingRecoveriesCount + modQueue.length})`,
              },
              { key: 'audit', label: `Audit Trail (${auditLogs.length})` },
            ] as Array<{ key: AdminTab; label: string }>
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`min-h-[40px] px-2 rounded-sm text-label-md transition-colors ${
                tab === t.key
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <main className="px-4 lg:px-8 pt-2 pb-8 flex flex-col gap-6">
        {tab === 'overview' && (
          <>
            {/* Live Institutional Counters */}
            <section className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
              <div className="p-4 rounded-md bg-surface-container border border-outline-variant">
                <span className="text-body-sm text-on-surface-variant">Students</span>
                <span className="block text-headline-md text-on-surface tabular-nums">
                  {dash?.counts.students ?? 0}
                </span>
              </div>
              <div className="p-4 rounded-md bg-surface-container border border-outline-variant">
                <span className="text-body-sm text-on-surface-variant">Teachers</span>
                <span className="block text-headline-md text-on-surface tabular-nums">
                  {dash?.counts.teachers ?? 0}
                </span>
              </div>
              <div className="p-4 rounded-md bg-surface-container border border-outline-variant">
                <span className="text-body-sm text-on-surface-variant">Subjects</span>
                <span className="block text-headline-md text-on-surface tabular-nums">
                  {dash?.counts.subjects ?? 0}
                </span>
              </div>
              <div className="p-4 rounded-md bg-surface-container border border-outline-variant">
                <span className="text-body-sm text-on-surface-variant">Live QR Sessions</span>
                <span className="block text-headline-md text-accent tabular-nums">
                  {dash?.counts.openAttendanceSessions ?? 0}
                </span>
              </div>
              <div className="p-4 rounded-md bg-surface-container border border-outline-variant">
                <span className="text-body-sm text-on-surface-variant">Device Recoveries</span>
                <span className="block text-headline-md text-warning tabular-nums">
                  {dash?.counts.pendingDeviceRecoveries ?? 0}
                </span>
              </div>
            </section>

            {/* Publish Official Academic Calendar Event */}
            <form
              onSubmit={handlePublishEvent}
              className="p-4 rounded-md bg-surface-container border border-outline-variant flex flex-col gap-3"
            >
              <div className="flex items-center gap-2">
                <CalendarPlus className="w-5 h-5 text-accent" aria-hidden="true" />
                <h2 className="text-title-md text-on-surface">
                  Publish Official College Event / Exam / Holiday
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder="Event title (e.g. Annual Tech Symposium)"
                  className="sm:col-span-2 min-h-[44px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
                />
                <select
                  value={eventType}
                  onChange={(e) =>
                    setEventType(
                      e.target.value as 'EXAM' | 'HOLIDAY' | 'EVENT' | 'DEADLINE' | 'ANNOUNCEMENT',
                    )
                  }
                  className="min-h-[44px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
                >
                  <option value="EVENT">College Event</option>
                  <option value="EXAM">Examination</option>
                  <option value="HOLIDAY">Holiday</option>
                  <option value="DEADLINE">Academic Deadline</option>
                  <option value="ANNOUNCEMENT">Announcement</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="datetime-local"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="min-h-[44px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
                />
                <input
                  type="text"
                  value={eventDesc}
                  onChange={(e) => setEventDesc(e.target.value)}
                  placeholder="Location / description shown to all students"
                  className="sm:col-span-2 min-h-[44px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
                />
              </div>

              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-[12px] bg-primary text-on-primary text-label-md hover:bg-primary/90 self-start"
              >
                Publish &amp; Notify Campus
              </button>
            </form>
          </>
        )}

        {tab === 'users' && (
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-accent" aria-hidden="true" />
                <h2 className="text-title-md text-on-surface">Campus Accounts</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAddUser(true)}
                className="min-h-[40px] px-3.5 rounded-[12px] bg-primary text-on-primary text-label-md inline-flex items-center gap-1.5 hover:bg-primary/90"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>Add Account</span>
              </button>
            </div>

            <div className="rounded-md bg-surface-container border border-outline-variant divide-y divide-outline-variant">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-label-lg text-on-surface">{u.fullName}</span>
                      <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container text-label-sm">
                        {u.role}
                      </span>
                      {u.activeDevice && (
                        <span className="px-2 py-0.5 rounded-full bg-accent-container text-on-accent-container text-label-sm">
                          Passkey Enrolled
                        </span>
                      )}
                    </div>
                    <span className="block text-body-sm text-on-surface-variant tabular-nums">
                      {u.rollOrEmployeeId} · {u.email}
                      {u.classGroup ? ` · ${u.classGroup.name}` : ''}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleToggleUserStatus(u)}
                    className={`min-h-[34px] px-3 rounded-sm text-label-sm shrink-0 ${
                      u.isActive
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-error-container text-on-error-container'
                    }`}
                  >
                    {u.isActive ? 'Active (Disable)' : 'Inactive (Enable)'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {tab === 'approvals' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Device Recovery Queue */}
            <section className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-accent" aria-hidden="true" />
                <h2 className="text-title-md text-on-surface">Lost-Device Passkey Recoveries</h2>
              </div>
              <div className="rounded-md bg-surface-container border border-outline-variant divide-y divide-outline-variant">
                {recoveries.length === 0 ? (
                  <div className="p-4 text-body-sm text-on-surface-variant">
                    No device recovery requests submitted.
                  </div>
                ) : (
                  recoveries.map((r) => (
                    <div key={r.id} className="p-4 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-label-lg text-on-surface">
                          {r.user.fullName} ({r.user.rollOrEmployeeId})
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container text-label-sm">
                          {r.status}
                        </span>
                      </div>
                      <p className="text-body-sm text-on-surface-variant">{r.reason}</p>
                      {r.status === 'PENDING' && (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => void handleRecoveryDecision(r.id, 'APPROVED')}
                            className="min-h-[34px] px-3 rounded-sm bg-success-container text-on-success-container text-label-sm inline-flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Approve &amp; Revoke Old</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRecoveryDecision(r.id, 'REJECTED')}
                            className="min-h-[34px] px-3 rounded-sm bg-error-container text-on-error-container text-label-sm"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Study Hub Moderation Queue */}
            <section className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <FileWarning className="w-5 h-5 text-warning" aria-hidden="true" />
                <h2 className="text-title-md text-on-surface">Study Hub Moderation Queue</h2>
              </div>
              <div className="rounded-md bg-surface-container border border-outline-variant divide-y divide-outline-variant">
                {modQueue.length === 0 ? (
                  <div className="p-4 text-body-sm text-on-surface-variant">
                    No pending or flagged shared notes.
                  </div>
                ) : (
                  modQueue.map((item) => (
                    <div key={item.id} className="p-4 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-label-lg text-on-surface">{item.title}</span>
                        <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container text-label-sm">
                          {item.moderationStatus}
                        </span>
                      </div>
                      <span className="text-body-sm text-on-surface-variant">
                        {item.subject.code} · Uploaded by {item.uploadedBy.fullName}
                      </span>
                      {item.reports.length > 0 && (
                        <p className="text-label-sm text-warning">
                          Reported: {item.reports[0].reason}
                        </p>
                      )}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void handleModerationDecision(item.id, 'APPROVED')}
                          className="min-h-[34px] px-3 rounded-sm bg-success-container text-on-success-container text-label-sm"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleModerationDecision(item.id, 'REJECTED')}
                          className="min-h-[34px] px-3 rounded-sm bg-error-container text-on-error-container text-label-sm"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {tab === 'audit' && (
          <section className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-accent" aria-hidden="true" />
              <h2 className="text-title-md text-on-surface">Immutable Audit Trail</h2>
            </div>
            <div className="rounded-md bg-surface-container border border-outline-variant divide-y divide-outline-variant">
              {auditLogs.length === 0 ? (
                <div className="p-4 text-body-sm text-on-surface-variant">No audit entries yet.</div>
              ) : (
                auditLogs.map((log) => (
                  <div key={log.id} className="p-4 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-label-md text-accent">{log.action}</span>
                      <span className="text-body-sm text-on-surface-variant tabular-nums">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <span className="text-body-sm text-on-surface">
                      Actor: <strong>{log.actor.fullName}</strong> ({log.actor.role}) · Target:{' '}
                      {log.entityType}
                    </span>
                    {log.reason && (
                      <span className="text-body-sm text-on-surface-variant">
                        Reason: {log.reason}
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        )}
      </main>

      {/* Admin Add User Modal */}
      {showAddUser && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-4"
        >
          <form
            onSubmit={handleCreateUser}
            className="w-full max-w-md rounded-lg bg-surface-container border border-outline-variant p-5 flex flex-col gap-3 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-title-lg text-on-surface">Create Campus Account</h2>
              <button
                type="button"
                onClick={() => setShowAddUser(false)}
                className="w-9 h-9 rounded-full bg-surface-container-high inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
              className="min-h-[42px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
            >
              <option value="STUDENT">Student (Auto-Enrolled in CSE-A)</option>
              <option value="TEACHER">Teacher / Faculty</option>
              <option value="ADMIN">College Administrator</option>
            </select>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Full Name"
              className="min-h-[42px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
            />
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="Campus Email"
              className="min-h-[42px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
            />
            <input
              type="text"
              required
              value={newRoll}
              onChange={(e) => setNewRoll(e.target.value)}
              placeholder="Roll No. or Employee ID"
              className="min-h-[42px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
            />
            <input
              type="text"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Initial Password"
              className="min-h-[42px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
            />
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-[12px] bg-primary text-on-primary text-label-md inline-flex items-center justify-center gap-1.5 hover:bg-primary/90"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Create Account</span>
            </button>
          </form>
        </div>
      )}
    </>
  );
};
