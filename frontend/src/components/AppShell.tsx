import React from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Home,
  IdCard,
  LogOut,
  Moon,
  QrCode,
  Sun,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ScreenId } from '../types';
import { BrandLogo } from './BrandLogo';
import { AvatarImage } from './AvatarImage';

interface AppShellProps {
  children: React.ReactNode;
  showBottomNav?: boolean;
  isAuthScreen?: boolean;
}

type PrimaryTab = 'home' | 'attendance' | 'calendar' | 'study' | 'profile';

function getActiveTab(screen: ScreenId): PrimaryTab {
  switch (screen) {
    case 'attendance':
    case 'qr-scanner':
    case 'teacher-attendance':
      return 'attendance';
    case 'calendar':
    case 'timetable':
    case 'teacher-timetable':
      return 'calendar';
    case 'study-hub':
    case 'assignments':
    case 'teacher-assignments':
    case 'teacher-study':
      return 'study';
    case 'profile':
    case 'digital-id':
    case 'academic-details':
      return 'profile';
    default:
      return 'home';
  }
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  showBottomNav = true,
  isAuthScreen = false,
}) => {
  const {
    screen,
    userRole,
    theme,
    toggleTheme,
    navigate,
    student,
    unreadNotificationCount,
    pendingAssignmentCount,
    toastMessage,
    logout,
  } = useApp();

  const isTeacher = userRole === 'TEACHER';
  const isAdmin = userRole === 'ADMIN';
  const activeTab = getActiveTab(screen);

  const primaryTabs: {
    id: PrimaryTab;
    label: string;
    target: ScreenId;
    icon: React.ComponentType<{ className?: string }>;
  }[] = isAdmin
    ? [
        { id: 'home', label: 'Admin', target: 'admin-dashboard', icon: Home },
        { id: 'attendance', label: 'QR', target: 'teacher-attendance', icon: QrCode },
        { id: 'calendar', label: 'Calendar', target: 'calendar', icon: Calendar },
        { id: 'study', label: 'Study', target: 'study-hub', icon: BookOpen },
        { id: 'profile', label: 'Profile', target: 'profile', icon: User },
      ]
    : isTeacher
      ? [
          { id: 'home', label: 'Home', target: 'teacher-dashboard', icon: Home },
          { id: 'attendance', label: 'QR Session', target: 'teacher-attendance', icon: QrCode },
          { id: 'calendar', label: 'Schedule', target: 'teacher-timetable', icon: CalendarDays },
          { id: 'study', label: 'Coursework', target: 'teacher-assignments', icon: ClipboardCheck },
          { id: 'profile', label: 'Profile', target: 'profile', icon: User },
        ]
      : [
          { id: 'home', label: 'Home', target: 'home', icon: Home },
          { id: 'attendance', label: 'Attendance', target: 'attendance', icon: CheckCircle2 },
          { id: 'calendar', label: 'Calendar', target: 'calendar', icon: Calendar },
          { id: 'study', label: 'Study', target: 'study-hub', icon: BookOpen },
          { id: 'profile', label: 'Profile', target: 'profile', icon: User },
        ];

  const desktopLinks: {
    id: ScreenId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = isAdmin
    ? [
        { id: 'admin-dashboard', label: 'Admin Console', icon: Home },
        { id: 'teacher-attendance', label: 'QR Attendance', icon: QrCode },
        { id: 'teacher-timetable', label: 'Timetable Updates', icon: CalendarDays },
        { id: 'calendar', label: 'Academic Calendar', icon: Calendar },
        { id: 'study-hub', label: 'Study Hub & Moderation', icon: BookOpen },
        { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotificationCount },
        { id: 'profile', label: 'Profile & Settings', icon: User },
      ]
    : isTeacher
      ? [
          { id: 'teacher-dashboard', label: 'Faculty Dashboard', icon: Home },
          { id: 'teacher-attendance', label: 'Live QR Attendance', icon: QrCode },
          { id: 'teacher-assignments', label: 'Assignments & Grading', icon: ClipboardCheck },
          { id: 'study-hub', label: 'Notes & Whiteboard', icon: BookOpen },
          { id: 'teacher-timetable', label: 'Timetable & Substitutions', icon: CalendarDays },
          { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotificationCount },
          { id: 'profile', label: 'Profile & Settings', icon: User },
        ]
      : [
          { id: 'home', label: 'Dashboard', icon: Home },
          { id: 'attendance', label: 'Attendance', icon: CheckCircle2 },
          { id: 'qr-scanner', label: 'QR Check-In', icon: QrCode },
          { id: 'calendar', label: 'Academic Calendar', icon: Calendar },
          { id: 'timetable', label: 'Weekly Timetable', icon: CalendarDays },
          { id: 'study-hub', label: 'Study Hub', icon: BookOpen },
          { id: 'assignments', label: 'Assignments', icon: ClipboardCheck, badge: pendingAssignmentCount },
          { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotificationCount },
          { id: 'digital-id', label: 'Digital Student ID', icon: IdCard },
          { id: 'academic-details', label: 'Academic Details', icon: GraduationCap },
          { id: 'profile', label: 'Profile & Settings', icon: User },
        ];

  if (isAuthScreen) {
    return (
      <div className="min-h-screen w-full bg-surface text-on-surface flex flex-col justify-between relative">
        <div className="min-h-screen w-full max-w-[420px] mx-auto bg-surface px-4 py-8 flex flex-col justify-between gap-6 relative">
          {children}
        </div>
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-[358px] w-max px-4 py-2 rounded-full bg-surface-container-highest border border-outline text-on-surface shadow-md text-label-md"
          >
            {toastMessage}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-surface text-on-surface flex flex-col lg:flex-row relative">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between bg-surface-container border-r border-outline-variant p-4 sticky top-0 h-screen">
        <div className="flex flex-col gap-6 overflow-y-auto">
          <button
            type="button"
            onClick={() => navigate(isAdmin ? 'admin-dashboard' : isTeacher ? 'teacher-dashboard' : 'home')}
            className="inline-flex items-center gap-2.5 text-left px-2 py-1 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <BrandLogo size="md" />
            <span className="text-title-lg tracking-tight text-on-surface whitespace-nowrap">
              SMARTEDU
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate('profile')}
            className="p-3 rounded-md bg-surface-container-high border border-outline-variant flex items-center gap-3 text-left transition-colors hover:bg-surface-container-highest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <div className="w-10 h-10 rounded-full overflow-hidden border border-primary shrink-0">
              <AvatarImage src={student.avatarUrl} alt={student.name} />
            </div>
            <div className="min-w-0">
              <p className="text-label-md text-on-surface truncate">{student.name}</p>
              <p className="text-body-sm text-on-surface-variant tabular-nums truncate">
                {student.studentId} · {student.semester}
              </p>
            </div>
          </button>

          <nav aria-label="Desktop Navigation" className="flex flex-col gap-1">
            {desktopLinks.map((item) => {
              const Icon = item.icon;
              const isActive = screen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-[42px] px-3 py-2 rounded-sm flex items-center justify-between gap-2 text-left transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    isActive
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="text-label-md truncate">{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-label-sm tabular-nums ${
                        isActive
                          ? 'bg-on-primary/20 text-on-primary'
                          : 'bg-accent-container text-on-accent-container'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="min-h-[40px] px-3 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-on-surface text-label-md flex items-center justify-center gap-2 transition-colors hover:bg-surface-container-highest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-accent" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 text-primary" aria-hidden="true" />
            )}
            <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              void logout();
            }}
            className="min-h-[44px] px-3 py-2 rounded-sm bg-error-container text-on-error-container border border-outline-variant text-label-md flex items-center justify-center gap-2 transition-colors hover:bg-error-container/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Log Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Container */}
      <div className="flex-1 min-h-screen w-full max-w-[430px] lg:max-w-5xl mx-auto bg-surface flex flex-col relative">
        {children}

        {/* Mobile Bottom Navigation Bar */}
        {showBottomNav && (
          <nav
            aria-label="Primary Navigation"
            className="lg:hidden sticky bottom-0 w-full z-30 bg-surface-container border-t border-outline-variant px-2 py-1 mt-auto"
          >
            <ul className="grid grid-cols-5 items-center">
              {primaryTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <li key={tab.id}>
                    <button
                      type="button"
                      onClick={() => navigate(tab.target)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-sm transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                        isActive
                          ? 'text-accent'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                      <span className="text-label-sm">{tab.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
      </div>

      {/* Toast Feedback Banner */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed ${
            showBottomNav ? 'bottom-20 lg:bottom-6' : 'bottom-6'
          } left-1/2 -translate-x-1/2 z-50 max-w-[358px] w-max px-4 py-2 rounded-full bg-surface-container-highest border border-outline text-on-surface shadow-md text-label-md`}
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};
