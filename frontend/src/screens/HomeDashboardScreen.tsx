import React from 'react';
import {
  Bell,
  BookOpen,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  Clock,
  MapPin,
  QrCode,
  Sparkles,
  User,
} from 'lucide-react';
import { AvatarImage } from '../components/AvatarImage';
import { BrandLogo } from '../components/BrandLogo';
import { useApp } from '../context/AppContext';

export const HomeDashboardScreen: React.FC = () => {
  const {
    navigate,
    student,
    overallAttendance,
    unreadNotificationCount,
    pendingAssignmentCount,
    weeklySchedules,
    calendarEvents,
    notifications,
  } = useApp();

  const today = new Date();
  const todayDayKey = (['mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const)[
    Math.min(5, Math.max(0, today.getDay() === 0 ? 0 : today.getDay() - 1))
  ];
  const todaySchedule =
    weeklySchedules.find((d) => d.key === todayDayKey) ?? weeklySchedules[0];
  const todayDateLabel = today.toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  const upcomingCalendarEntry = Object.entries(calendarEvents)
    .map(([dayStr, entry]) => ({ day: Number(dayStr), entry }))
    .filter((e) => e.day >= today.getDate() && e.entry.items.length > 0)
    .sort((a, b) => a.day - b.day)[0];

  const latestNotification = notifications[0];

  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - overallAttendance.percentage / 100);

  return (
    <>
      {/* Top App Header */}
      <header className="px-4 lg:px-8 pt-4 lg:pt-6 pb-2 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          {/* Mobile Brand Mark */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="lg:hidden inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
          >
            <BrandLogo size="md" />
            <span className="text-title-lg tracking-tight text-on-surface">SMARTEDU</span>
          </button>

          {/* Desktop Greeting Header */}
          <div className="hidden lg:flex flex-col gap-0.5">
            <h1 className="text-headline-lg text-on-surface text-balance">
              Good Morning, {student.firstName} 👋
            </h1>
            <p className="text-body-md text-on-surface-variant text-pretty">
              Ready for today&apos;s learning?
            </p>
          </div>

          {/* Notification Bell & Avatar */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('notifications')}
              aria-label={`Notifications, ${unreadNotificationCount} unread`}
              className="relative inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container border border-outline-variant text-on-surface transition-colors duration-100 hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Bell className="w-5 h-5" aria-hidden="true" />
              {unreadNotificationCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute top-2.5 right-2.5 inline-block w-2.5 h-2.5 rounded-full bg-accent ring-2 ring-surface-container"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('profile')}
              aria-label={`${student.firstName}'s Profile`}
              className="w-11 h-11 rounded-full overflow-hidden border-2 border-outline-variant bg-surface-container shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <AvatarImage src={student.avatarUrl} alt={student.name} />
            </button>
          </div>
        </div>

        {/* Mobile Personalized Greeting */}
        <div className="lg:hidden flex flex-col gap-1">
          <h1 className="text-headline-lg text-on-surface text-balance">
            Good Morning, {student.firstName} 👋
          </h1>
          <p className="text-body-md text-on-surface-variant text-pretty">
            Ready for today&apos;s learning?
          </p>
        </div>
      </header>

      {/* Main Dashboard Content */}
      <main className="px-4 lg:px-8 pt-2 pb-6 flex flex-col gap-6">
        {/* Top Row on Desktop: Attendance Overview + Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* 1. Attendance Overview Card */}
          <section aria-labelledby="attendance-heading" className="lg:col-span-6 flex">
            <article className="w-full p-4 rounded-lg bg-surface-container border border-outline-variant shadow-sm flex flex-col justify-between gap-4">
              <header className="flex items-center justify-between gap-2">
                <h2 id="attendance-heading" className="text-title-md text-on-surface">
                  Attendance Overview
                </h2>
                <span
                  role="status"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-success-container text-on-success-container text-label-sm"
                >
                  {overallAttendance.percentage >= 75 ? 'On Track' : 'Below 75%'}
                </span>
              </header>

              <div className="flex items-center gap-4">
                {/* Circular Progress Indicator */}
                <div
                  className="relative w-24 h-24 shrink-0 flex items-center justify-center"
                  role="img"
                  aria-label={`${overallAttendance.percentage} percent overall attendance`}
                >
                  <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
                    <circle
                      cx="48"
                      cy="48"
                      r={radius}
                      fill="none"
                      stroke="var(--color-surface-container-highest)"
                      strokeWidth="8"
                    />
                    <circle
                      cx="48"
                      cy="48"
                      r={radius}
                      fill="none"
                      stroke="var(--color-accent)"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={dashOffset}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-headline-md text-on-surface tabular-nums">
                      {overallAttendance.percentage}%
                    </span>
                  </div>
                </div>

                {/* Attendance Stats */}
                <div className="flex-1 grid grid-cols-2 gap-2">
                  <div className="p-2 rounded-[12px] bg-surface-container-high border border-outline-variant flex flex-col gap-1">
                    <span className="text-body-sm text-on-surface-variant">Attended</span>
                    <span className="text-title-lg text-on-surface tabular-nums">
                      {overallAttendance.attended}
                    </span>
                  </div>
                  <div className="p-2 rounded-[12px] bg-surface-container-high border border-outline-variant flex flex-col gap-1">
                    <span className="text-body-sm text-on-surface-variant">Total Classes</span>
                    <span className="text-title-lg text-on-surface tabular-nums">
                      {overallAttendance.total}
                    </span>
                  </div>
                </div>
              </div>

              <footer className="pt-2 border-t border-outline-variant flex items-center justify-between gap-2">
                <span className="text-body-sm text-on-surface-variant">Minimum required: 75%</span>
                <button
                  type="button"
                  onClick={() => navigate('attendance')}
                  className="inline-flex items-center gap-1 min-h-[44px] px-2 -mr-2 rounded-[12px] text-label-lg text-accent hover:text-on-primary-container transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span>View Details</span>
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </footer>
            </article>
          </section>

          {/* 2. Quick Actions */}
          <section aria-labelledby="quick-actions-heading" className="lg:col-span-6 flex flex-col gap-2">
            <h2 id="quick-actions-heading" className="text-title-md text-on-surface">
              Quick Actions
            </h2>

            <div className="flex-1 grid grid-cols-2 gap-2 items-stretch">
              <button
                type="button"
                onClick={() => navigate('qr-scanner')}
                className="h-full min-h-[104px] p-4 rounded-md bg-primary text-on-primary flex flex-col items-start justify-between gap-2 text-left transition-colors duration-100 hover:bg-primary/90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <div className="w-10 h-10 rounded-sm bg-on-primary/15 text-on-primary flex items-center justify-center shrink-0">
                  <QrCode className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="w-full flex flex-col gap-0.5">
                  <span className="block text-label-lg text-on-primary">Scan Attendance</span>
                  <span className="block text-body-sm text-on-primary/90">Mark QR presence</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('study-hub')}
                className="h-full min-h-[104px] p-4 rounded-md bg-surface-container border border-outline-variant flex flex-col items-start justify-between gap-2 text-left transition-colors duration-100 hover:bg-surface-container-high active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <div className="w-10 h-10 rounded-sm bg-accent-container text-on-accent-container flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="w-full flex flex-col gap-0.5">
                  <span className="block text-label-lg text-on-surface">Study Hub</span>
                  <span className="block text-body-sm text-on-surface-variant">
                    Notes &amp; slides
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('assignments')}
                className="h-full min-h-[104px] p-4 rounded-md bg-surface-container border border-outline-variant flex flex-col items-start justify-between gap-2 text-left transition-colors duration-100 hover:bg-surface-container-high active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <div className="w-10 h-10 rounded-sm bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                  <ClipboardCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="w-full flex flex-col gap-0.5">
                  <span className="block text-label-lg text-on-surface">Assignments</span>
                  <span className="block text-body-sm text-on-surface-variant">
                    {pendingAssignmentCount} pending{' '}
                    {pendingAssignmentCount === 1 ? 'task' : 'tasks'}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('timetable')}
                className="h-full min-h-[104px] p-4 rounded-md bg-surface-container border border-outline-variant flex flex-col items-start justify-between gap-2 text-left transition-colors duration-100 hover:bg-surface-container-high active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <div className="w-10 h-10 rounded-sm bg-surface-container-high text-accent flex items-center justify-center shrink-0">
                  <CalendarDays className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="w-full flex flex-col gap-0.5">
                  <span className="block text-label-lg text-on-surface">Timetable</span>
                  <span className="block text-body-sm text-on-surface-variant">Full week view</span>
                </div>
              </button>
            </div>
          </section>
        </div>

        {/* Second Row on Desktop: Today's Classes + Upcoming Events & Recent Update */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* 3. Today's Classes */}
          <section aria-labelledby="classes-heading" className="lg:col-span-7 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h2 id="classes-heading" className="text-title-md text-on-surface">
                Today&apos;s Classes
              </h2>
              <span className="text-body-sm text-on-surface-variant tabular-nums">
                {todayDateLabel}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              {!todaySchedule || todaySchedule.items.length === 0 ? (
                <article className="p-4 rounded-md bg-surface-container border border-outline-variant text-center">
                  <p className="text-body-sm text-on-surface-variant">
                    No classes scheduled for today. Check Weekly Timetable for upcoming sessions.
                  </p>
                </article>
              ) : (
                todaySchedule.items.map((cls, idx) =>
                  idx === 0 ? (
                    <article
                      key={cls.id}
                      className="p-4 rounded-md bg-surface-container border border-primary shadow-sm flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          role="status"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-accent-container text-on-accent-container text-label-sm"
                        >
                          {cls.isModified ? 'Updated · Up Next' : 'Up Next'}
                        </span>
                        <span className="inline-flex items-center gap-1 text-label-md text-accent tabular-nums">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{cls.time}</span>
                        </span>
                      </div>

                      <div className="flex flex-col gap-1">
                        <h3 className="text-title-md text-on-surface">{cls.name}</h3>
                        <div className="flex flex-wrap items-center gap-4 text-on-surface-variant">
                          <span className="inline-flex items-center gap-1 text-body-sm">
                            <User className="w-3.5 h-3.5 text-on-surface-variant" aria-hidden="true" />
                            <span>{cls.teacherName ?? cls.meta}</span>
                          </span>
                          {cls.room && (
                            <span className="inline-flex items-center gap-1 text-body-sm">
                              <MapPin className="w-3.5 h-3.5 text-on-surface-variant" aria-hidden="true" />
                              <span>Room {cls.room}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  ) : (
                    <article
                      key={cls.id}
                      className="p-4 rounded-md bg-surface-container border border-outline-variant flex items-center justify-between gap-4"
                    >
                      <div className="flex flex-col gap-1 min-w-0">
                        <h3 className="text-label-lg text-on-surface">{cls.name}</h3>
                        <p className="text-body-sm text-on-surface-variant">{cls.meta}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="block text-label-md text-on-surface tabular-nums">
                          {cls.time}
                        </span>
                        <span className="block text-body-sm text-on-surface-variant tabular-nums">
                          {cls.dur}
                        </span>
                      </div>
                    </article>
                  ),
                )
              )}
            </div>
          </section>

          {/* Right Stack: Upcoming Events + Recent Update */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            {/* 4. Upcoming Events */}
            <section aria-labelledby="events-heading" className="flex flex-col gap-2">
              <h2 id="events-heading" className="text-title-md text-on-surface">
                Upcoming Events
              </h2>

              <button
                type="button"
                onClick={() =>
                  navigate('calendar', {
                    calendarDay: upcomingCalendarEntry?.day ?? today.getDate(),
                  })
                }
                className="w-full text-left p-4 rounded-md bg-surface-container border border-outline-variant flex items-center gap-4 transition-colors duration-100 hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <div className="w-12 h-12 rounded-sm bg-primary-container text-on-primary-container flex flex-col items-center justify-center shrink-0">
                  <span className="text-label-sm uppercase leading-none">
                    {today.toLocaleString('en-US', { month: 'short' })}
                  </span>
                  <span className="text-title-lg leading-tight tabular-nums">
                    {upcomingCalendarEntry?.day ?? today.getDate()}
                  </span>
                </div>
                <div className="flex-1 min-w-0 flex flex-col gap-1">
                  <h3 className="text-label-lg text-on-surface">
                    {upcomingCalendarEntry?.entry.items[0]?.title ?? 'View Academic Calendar'}
                  </h3>
                  <p className="text-body-sm text-on-surface-variant tabular-nums truncate">
                    {upcomingCalendarEntry?.entry.items[0]
                      ? `${upcomingCalendarEntry.entry.items[0].time} · ${upcomingCalendarEntry.entry.items[0].meta}`
                      : 'Exams, holidays & personal reminders'}
                  </p>
                </div>
                <ChevronRight
                  className="w-5 h-5 text-on-surface-variant shrink-0"
                  aria-hidden="true"
                />
              </button>
            </section>

            {/* 5. Recent Notification Preview */}
            <section aria-labelledby="notifications-heading" className="flex flex-col gap-2">
              <h2 id="notifications-heading" className="text-title-md text-on-surface">
                Recent Update
              </h2>

              <button
                type="button"
                onClick={() => navigate(latestNotification?.targetScreen ?? 'notifications')}
                className="w-full text-left p-4 rounded-md bg-surface-container border border-outline-variant flex items-start gap-2.5 transition-colors duration-100 hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <div className="w-9 h-9 rounded-full bg-accent-container text-on-accent-container flex items-center justify-center shrink-0 mt-0.5">
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="flex-1 min-w-0 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-label-md text-on-surface truncate">
                      {latestNotification?.title ?? 'All caught up'}
                    </span>
                    <span className="text-body-sm text-on-surface-variant tabular-nums shrink-0">
                      {latestNotification?.timeAgo ?? 'Now'}
                    </span>
                  </div>
                  <p className="text-body-sm text-on-surface-variant text-pretty">
                    {latestNotification?.body ?? 'No new alerts right now.'}
                  </p>
                </div>
              </button>
            </section>
          </div>
        </div>
      </main>
    </>
  );
};
