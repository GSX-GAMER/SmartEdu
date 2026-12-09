import React, { useState } from 'react';
import { ArrowLeft, BookOpen, Clock, Code2, Plus, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CalendarAgendaItem } from '../types';

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export const AcademicCalendarScreen: React.FC = () => {
  const {
    navigate,
    selectedCalendarDay,
    setSelectedCalendarDay,
    calendarEvents,
    addCalendarReminder,
    deleteCalendarReminder,
    student,
  } = useApp();

  const [showAddForm, setShowAddForm] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [timeInput, setTimeInput] = useState('05:00 PM');
  const [metaInput, setMetaInput] = useState('Personal Study Reminder');

  const now = new Date();
  const year = now.getFullYear();
  const monthIdx = now.getMonth();
  const monthName = now.toLocaleString('en-US', { month: 'long' });
  const monthShort = now.toLocaleString('en-US', { month: 'short' });
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const firstWeekday = new Date(year, monthIdx, 1).getDay();
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const leadingBlanks = Array.from({ length: firstWeekday }, (_, i) => i);

  const clampedDay = Math.min(daysInMonth, Math.max(1, selectedCalendarDay));
  const weekday = WEEKDAY_NAMES[new Date(year, monthIdx, clampedDay).getDay()];
  const selectedEntry = calendarEvents[clampedDay];
  const agendaHeading = selectedEntry ? selectedEntry.label : `${weekday}, ${monthShort} ${clampedDay}`;

  const upcomingMilestones = Object.entries(calendarEvents)
    .flatMap(([dayStr, entry]) =>
      entry.items.map((item) => ({
        day: Number(dayStr),
        label: entry.label,
        item,
      })),
    )
    .filter((m) => m.day >= now.getDate())
    .sort((a, b) => a.day - b.day)
    .slice(0, 4);

  const handleSaveReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = titleInput.trim();
    if (!title) return;
    await addCalendarReminder(clampedDay, {
      title,
      time: timeInput.trim() || '05:00 PM',
      meta: metaInput.trim() || 'Personal Study Reminder',
      tone: 'accent',
    });
    setTitleInput('');
    setShowAddForm(false);
  };

  const getDotClass = (day: number, isSelected: boolean): string | null => {
    const entry = calendarEvents[day];
    if (!entry || entry.items.length === 0) return null;
    if (isSelected) return 'bg-on-primary';
    const tone = entry.dotTone ?? entry.items[0].tone;
    switch (tone) {
      case 'warning':
        return 'bg-warning';
      case 'error':
        return 'bg-error';
      case 'success':
        return 'bg-success';
      case 'accent':
        return 'bg-accent';
      default:
        return 'bg-primary';
    }
  };

  const getBadgeClass = (tone: CalendarAgendaItem['tone']) => {
    switch (tone) {
      case 'error':
        return 'bg-error-container text-on-error-container';
      case 'warning':
        return 'bg-warning-container text-on-warning-container';
      case 'success':
        return 'bg-success-container text-on-success-container';
      case 'accent':
        return 'bg-accent-container text-on-accent-container';
      default:
        return 'bg-primary-container text-on-primary-container';
    }
  };

  return (
    <>
      {/* Contextual Header */}
      <header className="sticky top-0 z-30 bg-surface border-b border-outline-variant px-4 lg:px-8 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('home')}
            aria-label="Back to Home Dashboard"
            className="w-11 h-11 rounded-full bg-surface-container border border-outline-variant text-on-surface inline-flex items-center justify-center transition-colors duration-100 hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <div>
            <h1 className="text-headline-md text-on-surface">Academic Calendar</h1>
            <p className="text-body-sm text-on-surface-variant tabular-nums">
              {monthName} {year} · {student.semester}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('timetable')}
          className="min-h-[36px] px-2.5 py-1 rounded-sm bg-surface-container border border-outline-variant text-label-sm text-accent hover:bg-surface-container-high inline-flex items-center gap-1 transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent shrink-0"
        >
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Timetable</span>
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 lg:px-8 pt-4 pb-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* 1. Month Calendar Card */}
        <section
          aria-labelledby="month-heading"
          className="lg:col-span-6 p-4 rounded-md bg-surface-container border border-outline-variant shadow-sm flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="month-heading" className="text-title-lg text-on-surface tabular-nums">
              {monthName} {year}
            </h2>
            <button
              type="button"
              onClick={() => setSelectedCalendarDay(now.getDate())}
              className="min-h-[32px] px-2.5 py-1 rounded-sm bg-surface-container-high border border-outline-variant text-label-sm text-accent hover:bg-surface-container-highest transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Today
            </button>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, idx) => (
              <span key={idx} className="text-label-sm text-on-surface-variant">
                {d}
              </span>
            ))}
          </div>

          {/* Month Grid */}
          <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label={`${monthName} ${year}`}>
            {leadingBlanks.map((b) => (
              <span key={`blank-${b}`} className="min-h-[40px]" />
            ))}

            {days.map((day) => {
              const isSelected = clampedDay === day;
              const dow = new Date(year, monthIdx, day).getDay();
              const isWeekend = dow === 0 || dow === 6;
              const dotClass = getDotClass(day, isSelected);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedCalendarDay(day)}
                  aria-pressed={isSelected}
                  className={`min-h-[40px] rounded-sm flex flex-col items-center justify-center gap-0.5 text-label-md tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    isSelected
                      ? 'bg-primary text-on-primary'
                      : isWeekend
                        ? 'text-on-surface-variant hover:bg-surface-container-high'
                        : 'text-on-surface hover:bg-surface-container-high'
                  }`}
                >
                  <span>{day}</span>
                  {dotClass && <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} aria-hidden="true" />}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="pt-2 border-t border-outline-variant flex items-center justify-between gap-2 flex-wrap">
            <div className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-warning" aria-hidden="true" />
              <span className="text-body-sm text-on-surface-variant">Deadline</span>
            </div>
            <div className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-error" aria-hidden="true" />
              <span className="text-body-sm text-on-surface-variant">Exam</span>
            </div>
            <div className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-accent" aria-hidden="true" />
              <span className="text-body-sm text-on-surface-variant">Lab / Event</span>
            </div>
            <div className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
              <span className="text-body-sm text-on-surface-variant">Holiday</span>
            </div>
          </div>
        </section>

        {/* Right Column: Selected Date Agenda + Upcoming Milestones */}
        <div className="lg:col-span-6 flex flex-col gap-6">
          {/* 2. Selected Date Agenda */}
          <section aria-labelledby="agenda-heading" className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 id="agenda-heading" className="text-title-md text-on-surface tabular-nums">
                  {agendaHeading}
                </h2>
                <span className="text-body-sm text-on-surface-variant tabular-nums">
                  {selectedEntry
                    ? `${selectedEntry.items.length} ${
                        selectedEntry.items.length === 1 ? 'Event' : 'Events'
                      }`
                    : 'No Events'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowAddForm((prev) => !prev)}
                className="min-h-[32px] px-2.5 py-1 rounded-sm bg-primary text-on-primary text-label-sm inline-flex items-center gap-1 transition-colors duration-100 hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Reminder</span>
              </button>
            </div>

            {/* Inline Add Reminder Form */}
            {showAddForm && (
              <form
                onSubmit={handleSaveReminder}
                className="p-4 rounded-md bg-surface-container border border-accent flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-label-md text-on-surface">New Reminder</span>
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    aria-label="Close reminder form"
                    className="w-7 h-7 rounded-sm text-on-surface-variant hover:text-on-surface inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="e.g., Library Book Return"
                  className="w-full min-h-[40px] px-2.5 py-1 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-accent"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={timeInput}
                    onChange={(e) => setTimeInput(e.target.value)}
                    placeholder="Time"
                    className="w-full min-h-[40px] px-2.5 py-1 rounded-sm bg-surface-container-high border border-outline-variant text-body-sm text-on-surface tabular-nums focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                  <input
                    type="text"
                    required
                    value={metaInput}
                    onChange={(e) => setMetaInput(e.target.value)}
                    placeholder="Location or note"
                    className="w-full min-h-[40px] px-2.5 py-1 rounded-sm bg-surface-container-high border border-outline-variant text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[40px] px-4 py-1 rounded-[12px] bg-primary text-on-primary text-label-md inline-flex items-center justify-center gap-1 transition-colors duration-100 hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Save Reminder
                </button>
              </form>
            )}

            <div className="flex flex-col gap-2">
              {!selectedEntry || selectedEntry.items.length === 0 ? (
                <div className="p-4 rounded-md bg-surface-container border border-outline-variant text-center">
                  <p className="text-body-sm text-on-surface-variant">
                    Regular class schedule applies. Check Weekly Timetable for lecture hours.
                  </p>
                </div>
              ) : (
                selectedEntry.items.map((item, idx) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-md bg-surface-container border border-outline-variant flex items-start gap-2.5"
                  >
                    <div
                      className={`w-10 h-10 rounded-sm ${getBadgeClass(
                        item.tone
                      )} flex items-center justify-center shrink-0`}
                    >
                      {selectedCalendarDay === 8 && idx === 0 ? (
                        <BookOpen className="w-5 h-5" aria-hidden="true" />
                      ) : selectedCalendarDay === 8 && idx === 1 ? (
                        <Code2 className="w-5 h-5" aria-hidden="true" />
                      ) : (
                        <span className="text-label-md tabular-nums">{selectedCalendarDay}</span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-label-md text-on-surface">{item.title}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-label-sm text-accent tabular-nums">
                            {item.time}
                          </span>
                          {item.source === 'PERSONAL' && (
                            <button
                              type="button"
                              aria-label={`Delete ${item.title}`}
                              onClick={() => void deleteCalendarReminder(item.id)}
                              className="w-7 h-7 rounded-sm text-on-surface-variant hover:text-error inline-flex items-center justify-center"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-body-sm text-on-surface-variant">{item.meta}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* 3. Upcoming Milestones */}
          <section aria-labelledby="milestones-heading" className="flex flex-col gap-2">
            <h2 id="milestones-heading" className="text-title-md text-on-surface">
              Upcoming Milestones
            </h2>

            <div className="rounded-md bg-surface-container border border-outline-variant divide-y divide-outline-variant">
              {upcomingMilestones.length === 0 ? (
                <div className="px-4 py-3 text-body-sm text-on-surface-variant">
                  No upcoming milestones this month.
                </div>
              ) : (
                upcomingMilestones.map((m) => (
                  <button
                    key={m.item.id}
                    type="button"
                    onClick={() => setSelectedCalendarDay(m.day)}
                    className="w-full text-left px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-surface-container-high transition-colors"
                  >
                    <div>
                      <span className="block text-label-md text-on-surface">{m.item.title}</span>
                      <span className="block text-body-sm text-on-surface-variant tabular-nums">
                        {m.label} · {m.item.time}
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-label-sm shrink-0 ${getBadgeClass(
                        m.item.tone,
                      )}`}
                    >
                      {m.item.source === 'PERSONAL'
                        ? 'Private'
                        : m.item.tone === 'error'
                          ? 'Exam'
                          : m.item.tone === 'success'
                            ? 'Holiday'
                            : 'Event'}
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
