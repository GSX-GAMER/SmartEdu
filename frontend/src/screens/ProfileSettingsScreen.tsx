import React, { useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Fingerprint,
  GraduationCap,
  IdCard,
  LogOut,
  Moon,
  Pencil,
  ScanFace,
  ShieldCheck,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import { AvatarImage } from '../components/AvatarImage';
import { useApp } from '../context/AppContext';
import { UserPreferences } from '../types';

export const ProfileSettingsScreen: React.FC = () => {
  const {
    navigate,
    showToast,
    userRole,
    theme,
    toggleTheme,
    student,
    activeDevice,
    overallAttendance,
    preferences,
    togglePreference,
    updateStudentProfile,
    changePassword,
    enrollBiometricPasskey,
    requestDeviceRecovery,
    logout,
  } = useApp();

  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(student.name);
  const [editEmail, setEditEmail] = useState(student.email);
  const [editSection, setEditSection] = useState(student.section);
  const [showRecoveryModal, setShowRecoveryModal] = useState(false);
  const [recoveryReason, setRecoveryReason] = useState('');
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateStudentProfile({
      name: editName,
      email: editEmail,
      section: editSection,
    });
    setIsEditing(false);
  };

  const renderSwitch = (key: keyof UserPreferences, label: string, checked: boolean) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={`Toggle ${label}`}
      onClick={() => togglePreference(key, label)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        checked ? 'bg-primary' : 'bg-surface-container-highest'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full shadow-sm transition-transform duration-100 ${
          checked ? 'translate-x-6 bg-on-primary' : 'translate-x-1 bg-surface-container'
        }`}
      />
    </button>
  );

  return (
    <>
      {/* Contextual Header */}
      <header className="px-4 lg:px-8 pt-4 lg:pt-6 pb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              navigate(
                userRole === 'ADMIN'
                  ? 'admin-dashboard'
                  : userRole === 'TEACHER'
                    ? 'teacher-dashboard'
                    : 'home',
              )
            }
            aria-label="Back to Dashboard"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container border border-outline-variant text-on-surface transition-colors duration-100 hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <div className="flex flex-col">
            <h1 className="text-headline-md text-on-surface">Profile &amp; Settings</h1>
            <p className="text-body-sm text-on-surface-variant">Account &amp; Preferences</p>
          </div>
        </div>

        <button
          type="button"
          aria-label="Edit Profile"
          onClick={() => {
            setEditName(student.name);
            setEditEmail(student.email);
            setEditSection(student.section);
            setIsEditing(true);
          }}
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container border border-outline-variant text-accent transition-colors duration-100 hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Pencil className="w-4 h-4" aria-hidden="true" />
        </button>
      </header>

      {/* Main Content */}
      <main className="px-4 lg:px-8 pt-2 pb-6 flex flex-col gap-6">
        {/* 1. Student Identity Card */}
        <section aria-labelledby="identity-heading">
          <article className="p-4 rounded-md bg-surface-container border border-outline-variant shadow-sm flex flex-col gap-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-primary bg-surface-container-high shrink-0">
                <AvatarImage src={student.avatarUrl} alt={student.name} />
              </div>
              <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                <h2 id="identity-heading" className="text-title-lg text-on-surface">
                  {student.name}
                </h2>
                <p className="text-body-sm text-on-surface-variant tabular-nums">
                  {student.shortProgram} · {student.semester} · {student.studentId}
                </p>
                <p className="text-body-sm text-on-surface-variant truncate">{student.email}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-outline-variant">
              <div className="p-2 rounded-[12px] bg-surface-container-high border border-outline-variant flex items-center justify-between gap-2">
                <span className="text-body-sm text-on-surface-variant">Attendance</span>
                <span className="text-label-lg text-on-primary-container tabular-nums">
                  {overallAttendance.percentage}%
                </span>
              </div>
              <div className="p-2 rounded-[12px] bg-surface-container-high border border-outline-variant flex items-center justify-between gap-2">
                <span className="text-body-sm text-on-surface-variant">CGPA</span>
                <span className="text-label-lg text-on-surface tabular-nums">{student.cgpa}</span>
              </div>
            </div>
          </article>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* 2. Academic & Account */}
          <section aria-labelledby="account-heading" className="flex flex-col gap-2">
            <h2 id="account-heading" className="text-title-md text-on-surface">
              Account
            </h2>

            <div className="rounded-md bg-surface-container border border-outline-variant divide-y divide-outline-variant">
              <button
                type="button"
                onClick={() => navigate('digital-id')}
                className="w-full min-h-[56px] px-4 py-2.5 flex items-center justify-between gap-2 text-left transition-colors duration-100 hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-t-md"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-sm bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                    <IdCard className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="block text-label-md text-on-surface">Digital Student ID</span>
                    <span className="block text-body-sm text-on-surface-variant">
                      Library &amp; campus gate pass
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => navigate('academic-details')}
                className="w-full min-h-[56px] px-4 py-2.5 flex items-center justify-between gap-2 text-left transition-colors duration-100 hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-sm bg-accent-container text-on-accent-container flex items-center justify-center shrink-0">
                    <GraduationCap className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="block text-label-md text-on-surface">Academic Details</span>
                    <span className="block text-body-sm text-on-surface-variant">
                      Semester 5 · Section A
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setShowPasswordModal(true)}
                className="w-full min-h-[56px] px-4 py-2.5 flex items-center justify-between gap-2 text-left transition-colors duration-100 hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-b-md"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-sm bg-surface-container-high text-on-surface flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="block text-label-md text-on-surface">
                      Security &amp; Change Password
                    </span>
                    <span className="block text-body-sm text-on-surface-variant">
                      Update your campus login password
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>
            </div>
          </section>

          {/* 2b. Biometric Security */}
          <section aria-labelledby="biometrics-heading" className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h2 id="biometrics-heading" className="text-title-md text-on-surface">
                Biometric Security
              </h2>
              <button
                type="button"
                onClick={() => navigate('biometric', { biometricMethod: 'face' })}
                className="text-label-sm text-accent hover:text-on-accent-container transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
              >
                Verify Now
              </button>
            </div>

            <div className="rounded-md bg-surface-container border border-outline-variant divide-y divide-outline-variant">
              {/* Theme Switcher (Dark / Light Mode) */}
              <div className="min-h-[56px] px-4 py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-sm bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                    {theme === 'dark' ? (
                      <Moon className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Sun className="w-4 h-4" aria-hidden="true" />
                    )}
                  </div>
                  <div>
                    <span className="block text-label-md text-on-surface">
                      {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
                    </span>
                    <span className="block text-body-sm text-on-surface-variant">
                      Switch SmartEdu appearance theme
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={theme === 'light'}
                  aria-label="Toggle Light Mode"
                  onClick={toggleTheme}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    theme === 'light' ? 'bg-primary' : 'bg-surface-container-highest'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full shadow-sm transition-transform duration-100 ${
                      theme === 'light' ? 'translate-x-6 bg-on-primary' : 'translate-x-1 bg-surface-container'
                    }`}
                  />
                </button>
              </div>

              {/* Primary Device / WebAuthn Passkey Enrollment */}
              <div className="min-h-[56px] px-4 py-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-sm bg-accent-container text-on-accent-container flex items-center justify-center shrink-0">
                    <Smartphone className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-label-md text-on-surface truncate">
                      {activeDevice ? `Primary Device: ${activeDevice.deviceName}` : 'No Primary Passkey Enrolled'}
                    </span>
                    <span className="block text-body-sm text-on-surface-variant">
                      {activeDevice
                        ? '1 active device policy enforced'
                        : 'Enroll Face ID / Fingerprint / Windows Hello'}
                    </span>
                  </div>
                </div>
                {activeDevice ? (
                  <button
                    type="button"
                    onClick={() => setShowRecoveryModal(true)}
                    className="min-h-[34px] px-2.5 py-1 rounded-sm bg-warning-container text-on-warning-container text-label-sm shrink-0"
                  >
                    Lost Device?
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void enrollBiometricPasskey('My SmartEdu Device')}
                    className="min-h-[34px] px-3 py-1 rounded-sm bg-primary text-on-primary text-label-sm shrink-0 hover:bg-primary/90"
                  >
                    Enroll
                  </button>
                )}
              </div>

              <div className="min-h-[56px] px-4 py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-sm bg-surface-container-high text-accent flex items-center justify-center shrink-0">
                    <ScanFace className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="block text-label-md text-on-surface">Face ID Login</span>
                    <span className="block text-body-sm text-on-surface-variant">
                      Unlock SMARTEDU with facial recognition
                    </span>
                  </div>
                </div>
                {renderSwitch('faceIdLogin', 'Face ID Login', preferences.faceIdLogin)}
              </div>

              <div className="min-h-[56px] px-4 py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-sm bg-surface-container-high text-accent flex items-center justify-center shrink-0">
                    <Fingerprint className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="block text-label-md text-on-surface">Fingerprint Login</span>
                    <span className="block text-body-sm text-on-surface-variant">
                      Use device fingerprint sensor for sign-in
                    </span>
                  </div>
                </div>
                {renderSwitch('fingerprintLogin', 'Fingerprint Login', preferences.fingerprintLogin)}
              </div>
            </div>
          </section>

          {/* 3. Notification Preferences */}
          <section aria-labelledby="preferences-heading" className="flex flex-col gap-2">
            <h2 id="preferences-heading" className="text-title-md text-on-surface">
              Notifications &amp; Alerts
            </h2>

            <div className="rounded-md bg-surface-container border border-outline-variant divide-y divide-outline-variant">
              <div className="min-h-[56px] px-4 py-2.5 flex items-center justify-between gap-2">
                <div>
                  <span className="block text-label-md text-on-surface">Class Reminders</span>
                  <span className="block text-body-sm text-on-surface-variant">
                    15 min before lecture starts
                  </span>
                </div>
                {renderSwitch('classReminders', 'Class Reminders', preferences.classReminders)}
              </div>

              <div className="min-h-[56px] px-4 py-2.5 flex items-center justify-between gap-2">
                <div>
                  <span className="block text-label-md text-on-surface">Attendance Alerts</span>
                  <span className="block text-body-sm text-on-surface-variant">
                    Warn when subject drops below 75%
                  </span>
                </div>
                {renderSwitch('attendanceAlerts', 'Attendance Alerts', preferences.attendanceAlerts)}
              </div>

              <div className="min-h-[56px] px-4 py-2.5 flex items-center justify-between gap-2">
                <div>
                  <span className="block text-label-md text-on-surface">Assignment Deadlines</span>
                  <span className="block text-body-sm text-on-surface-variant">
                    24h reminder before submission
                  </span>
                </div>
                {renderSwitch(
                  'assignmentDeadlines',
                  'Assignment Deadlines',
                  preferences.assignmentDeadlines
                )}
              </div>
            </div>
          </section>

          {/* 4. Support & Session Actions */}
          <div className="flex flex-col gap-6">
            <section aria-labelledby="support-heading" className="flex flex-col gap-2">
              <h2 id="support-heading" className="text-title-md text-on-surface">
                Support
              </h2>

              <div className="rounded-md bg-surface-container border border-outline-variant divide-y divide-outline-variant">
                <button
                  type="button"
                  onClick={() => showToast('Campus Help Desk: helpdesk@smartedu.edu.in')}
                  className="w-full min-h-[52px] px-4 py-2.5 flex items-center justify-between gap-2 text-left transition-colors duration-100 hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-t-md"
                >
                  <span className="text-label-md text-on-surface">Help &amp; Campus Desk</span>
                  <ChevronRight
                    className="w-4 h-4 text-on-surface-variant shrink-0"
                    aria-hidden="true"
                  />
                </button>

                <div className="min-h-[52px] px-4 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-label-md text-on-surface">App Version</span>
                  <span className="text-body-sm text-on-surface-variant tabular-nums">
                    SMARTEDU v2.4.0
                  </span>
                </div>
              </div>
            </section>

            {/* 5. Isolated Destructive Action */}
            <section aria-label="Session Actions">
              <button
                type="button"
                onClick={() => {
                  void logout();
                }}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-md bg-error-container text-on-error-container border border-outline-variant text-label-lg flex items-center justify-center gap-2 transition-colors duration-100 hover:bg-error-container/80 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Log Out</span>
              </button>
            </section>
          </div>
        </div>
      </main>

      {/* Change Password Modal */}
      {showPasswordModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-4"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await changePassword(currentPwd, newPwd);
              if (ok) {
                setShowPasswordModal(false);
                setCurrentPwd('');
                setNewPwd('');
              }
            }}
            className="w-full max-w-md rounded-lg bg-surface-container border border-outline-variant p-5 flex flex-col gap-4 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-title-lg text-on-surface">Change Password</h2>
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="w-9 h-9 rounded-full bg-surface-container-high text-on-surface inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-label-md text-on-surface">Current Password</label>
              <input
                type="password"
                required
                value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-label-md text-on-surface">New Password (min 6 chars)</label>
              <input
                type="password"
                required
                minLength={6}
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[44px] px-4 py-2 rounded-[12px] bg-primary text-on-primary text-label-md hover:bg-primary/90"
            >
              Update Password
            </button>
          </form>
        </div>
      )}

      {/* Lost-Device Recovery Modal */}
      {showRecoveryModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-4"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await requestDeviceRecovery(recoveryReason);
              if (ok) {
                setShowRecoveryModal(false);
                setRecoveryReason('');
              }
            }}
            className="w-full max-w-md rounded-lg bg-surface-container border border-outline-variant p-5 flex flex-col gap-4 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-title-lg text-on-surface">Lost-Device Recovery Request</h2>
              <button
                type="button"
                onClick={() => setShowRecoveryModal(false)}
                className="w-9 h-9 rounded-full bg-surface-container-high text-on-surface inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-body-sm text-on-surface-variant">
              An administrator will verify your identity, revoke your previous passkey, and enable
              re-enrollment on your replacement device.
            </p>
            <textarea
              required
              minLength={5}
              rows={3}
              value={recoveryReason}
              onChange={(e) => setRecoveryReason(e.target.value)}
              placeholder="Explain why you need to replace your registered device..."
              className="w-full px-3 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
            />
            <button
              type="submit"
              className="w-full min-h-[44px] px-4 py-2 rounded-[12px] bg-primary text-on-primary text-label-md hover:bg-primary/90"
            >
              Submit Recovery Request
            </button>
          </form>
        </div>
      )}

      {/* Edit Profile Modal */}
      {isEditing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-profile-title"
          className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveProfile}
            className="w-full max-w-md rounded-lg bg-surface-container border border-outline-variant p-5 flex flex-col gap-4 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="edit-profile-title" className="text-title-lg text-on-surface">
                Edit Profile
              </h2>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                aria-label="Cancel profile edit"
                className="w-9 h-9 rounded-full bg-surface-container-high text-on-surface flex items-center justify-center hover:bg-surface-container-highest"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="edit-name" className="text-label-md text-on-surface">
                Full Name
              </label>
              <input
                id="edit-name"
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="edit-email" className="text-label-md text-on-surface">
                Campus Email
              </label>
              <input
                id="edit-email"
                type="email"
                required
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="edit-section" className="text-label-md text-on-surface">
                Section
              </label>
              <input
                id="edit-section"
                type="text"
                required
                value={editSection}
                onChange={(e) => setEditSection(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-[12px] bg-surface-container-high border border-outline-variant text-label-md text-on-surface hover:bg-surface-container-highest"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[44px] px-4 py-2 rounded-[12px] bg-primary text-on-primary text-label-md hover:bg-primary/90"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};
