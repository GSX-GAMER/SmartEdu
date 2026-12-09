import React, { useState } from 'react';
import { ArrowLeft, CalendarCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DaySchedule } from '../types';

const DAY_KEYS: DaySchedule['key'][] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function getTodayKey(): DaySchedule['key'] {
  const day = new Date().getDay(); // 0=Sun..6=Sat
  if (day === 0) return 'mon';
  return DAY_KEYS[Math.min(5, day - 1)];
}

export const WeeklyTimetableScreen: React.FC = () => {
  const { navigate, showToast, weeklySchedules, calendarEvents, student } = useApp();
  const todayKey = getTodayKey();
  const [selectedDay, setSelectedDay] = useState<DaySchedule['key']>(todayKey);

  const activeDay = weeklySchedules.find((d) => d.key === selectedDay) ?? weeklySchedules[0];
  const weekRangeLabel =
    weeklySchedules.length >= 6
      ? `${weeklySchedules[0].title.split(', ')[1]} – ${weeklySchedules[5].title.split(', ')[1]} · ${student.semester}`
      : student.semester;

  const nextExamEntry = Object.entries(calendarEvents)
    .map(([dayStr, entry]) => ({ day: Number(dayStr), entry }))
    .find((e) => e.entry.items.some((i) => i.tone === 'error')) ??
    Object.entries(calendarEvents).map(([dayStr, entry]) => ({ day: Number(dayStr), entry }))[0];

  return (
    <>
      {/* Contextual Header */}
      <header className="px-4 lg:px-8 pt-4 lg:pt-6 pb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('home')}
            aria-label="Back to Home Dashboard"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container border border-outline-variant text-on-surface transition-colors duration-100 hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <div className="flex flex-col">
            <h1 className="text-headline-md text-on-surface">Weekly Timetable</h1>
            <p className="text-body-sm text-on-surface-variant tabular-nums">
              {weekRangeLabel}
            </p>
          </div>
        </div>

        <button
          type="button"
          aria-label="Jump to Today"
          onClick={() => {
            setSelectedDay(todayKey);
            showToast('Jumped to Today');
          }}
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container border border-outline-variant text-accent transition-colors duration-100 hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <CalendarCheck className="w-5 h-5" aria-hidden="true" />
        </button>
      </header>

      {/* Main Content */}
      <main className="px-4 lg:px-8 pt-2 pb-6 flex flex-col gap-6">
        {/* 1. Day Selector Strip (Mon–Sat) */}
        <section aria-label="Select Day">
          <div
            role="tablist"
            aria-label="Days of the week"
            className="grid grid-cols-6 gap-1 p-1 rounded-md bg-surface-container border border-outline-variant"
          >
            {weeklySchedules.map((day) => {
              const isSelected = day.key === selectedDay;
              return (
                <button
                  key={day.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedDay(day.key)}
                  className={`min-h-[52px] rounded-sm flex flex-col items-center justify-center gap-0.5 transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    isSelected
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span className="text-label-sm">{day.shortLabel}</span>
                  <span className="text-label-md tabular-nums">{day.dayNumber}</span>
                </button>
              );
            })}
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* 2. Day Schedule List */}
          <section aria-labelledby="day-schedule-heading" className="lg:col-span-8 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h2 id="day-schedule-heading" className="text-title-md text-on-surface">
                {activeDay.title}
              </h2>
              <span className="text-body-sm text-on-surface-variant tabular-nums">
                {activeDay.count}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              {activeDay.items.length === 0 ? (
                <div className="p-4 rounded-md bg-surface-container border border-outline-variant text-center">
                  <p className="text-body-sm text-on-surface-variant">
                    No lectures scheduled on this day.
                  </p>
                </div>
              ) : (
                activeDay.items.map((item) =>
                  item.upNext ? (
                    <article
                      key={item.id}
                      className="p-4 rounded-md bg-surface-container border border-primary shadow-sm flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-accent-container text-on-accent-container text-label-sm">
                          {item.isModified ? 'Updated · Up Next' : 'Up Next'}
                        </span>
                        <span className="text-label-md text-accent tabular-nums">{item.time}</span>
                      </div>
                      <div className="flex flex-col gap-1">
                        <h3 className="text-label-lg text-on-surface">{item.name}</h3>
                        <p className="text-body-sm text-on-surface-variant">{item.meta}</p>
                        {item.modificationNote && (
                          <p className="text-label-sm text-warning">{item.modificationNote}</p>
                        )}
                      </div>
                    </article>
                  ) : (
                    <article
                      key={item.id}
                      className="p-4 rounded-md bg-surface-container border border-outline-variant flex items-center justify-between gap-4"
                    >
                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-label-lg text-on-surface">{item.name}</h3>
                          {item.isModified && (
                            <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container text-label-sm">
                              Updated
                            </span>
                          )}
                        </div>
                        <p className="text-body-sm text-on-surface-variant">{item.meta}</p>
                        {item.modificationNote && (
                          <p className="text-label-sm text-warning">{item.modificationNote}</p>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <span className="block text-label-md text-on-surface tabular-nums">
                          {item.time}
                        </span>
                        <span className="block text-body-sm text-on-surface-variant tabular-nums">
                          {item.dur}
                        </span>
                      </div>
                    </article>
                  )
                )
              )}
            </div>
          </section>

          {/* 3. Upcoming Exam Reminder */}
          <section aria-labelledby="exam-heading" className="lg:col-span-4 flex flex-col gap-2">
            <h2 id="exam-heading" className="text-title-md text-on-surface">
              Exam Calendar
            </h2>

            <button
              type="button"
              onClick={() => navigate('calendar', { calendarDay: nextExamEntry?.day ?? new Date().getDate() })}
              className="w-full text-left p-4 rounded-md bg-surface-container border border-outline-variant flex items-center gap-4 hover:bg-surface-container-high transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <div className="w-12 h-12 rounded-sm bg-primary-container text-on-primary-container flex flex-col items-center justify-center shrink-0">
                <span className="text-label-sm uppercase leading-none">
                  {new Date().toLocaleString('en-US', { month: 'short' })}
                </span>
                <span className="text-title-lg leading-tight tabular-nums">
                  {nextExamEntry?.day ?? new Date().getDate()}
                </span>
              </div>
              <div className="flex-1 min-w-0 flex flex-col gap-1">
                <h3 className="text-label-lg text-on-surface">
                  {nextExamEntry?.entry.items[0]?.title ?? 'Academic Calendar'}
                </h3>
                <p className="text-body-sm text-on-surface-variant tabular-nums truncate">
                  {nextExamEntry?.entry.items[0]
                    ? `${nextExamEntry.entry.items[0].time} · ${nextExamEntry.entry.items[0].meta}`
                    : 'View upcoming exams & holidays'}
                </p>
              </div>
            </button>
          </section>
        </div>
      </main>
    </>
  );
};
