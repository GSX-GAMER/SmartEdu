import React, { useEffect, useState } from 'react';
import { ArrowLeft, CalendarClock, Send } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest, SmartEduApiError } from '../lib/smarteduApi';

interface TeacherOption {
  id: string;
  fullName: string;
  rollOrEmployeeId: string;
}

export const TeacherTimetableScreen: React.FC = () => {
  const { navigate, showToast, weeklySchedules, refreshFromBackend } = useApp();
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [slotId, setSlotId] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [exceptionType, setExceptionType] = useState<
    'SUBSTITUTION' | 'ROOM_CHANGE' | 'RESCHEDULED' | 'CANCELLED'
  >('SUBSTITUTION');
  const [substituteTeacherId, setSubstituteTeacherId] = useState('');
  const [newRoom, setNewRoom] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const uniqueSlots = Array.from(
    new Map(
      weeklySchedules
        .flatMap((d) =>
          d.items.map((item) => ({
            slotId: item.id.slice(0, 36),
            label: `${d.shortLabel} ${item.time} · ${item.subjectCode ?? ''} ${item.name} (${item.room ?? ''})`,
          })),
        )
        .map((s) => [s.slotId, s]),
    ).values(),
  );

  useEffect(() => {
    if (!slotId && uniqueSlots[0]) setSlotId(uniqueSlots[0].slotId);
  }, [slotId, uniqueSlots]);

  useEffect(() => {
    void apiRequest<TeacherOption[]>('/api/v1/academics/teachers')
      .then((list) => {
        setTeachers(list);
        if (list[0]) setSubstituteTeacherId(list[0].id);
      })
      .catch(() => undefined);
  }, []);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotId) {
      showToast('Select a timetable slot');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/api/v1/timetable/exceptions', {
        method: 'POST',
        body: JSON.stringify({
          slotId,
          effectiveDate,
          exceptionType,
          ...(exceptionType === 'SUBSTITUTION' ? { substituteTeacherId } : {}),
          ...(newRoom.trim() ? { newRoom: newRoom.trim() } : {}),
          reason: reason.trim(),
        }),
      });
      await refreshFromBackend();
      setReason('');
      setNewRoom('');
      showToast('Timetable updated & enrolled students notified');
    } catch (err) {
      showToast(err instanceof SmartEduApiError ? err.message : 'Could not publish update');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <header className="px-4 lg:px-8 pt-4 lg:pt-6 pb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('teacher-dashboard')}
            className="w-11 h-11 rounded-full bg-surface-container border border-outline-variant text-on-surface inline-flex items-center justify-center hover:bg-surface-container-high"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <div>
            <h1 className="text-headline-md text-on-surface">Faculty Substitutions &amp; Timetable</h1>
            <p className="text-body-sm text-on-surface-variant">
              Publish live class changes with automatic student notifications
            </p>
          </div>
        </div>
      </header>

      <main className="px-4 lg:px-8 pt-2 pb-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handlePublish}
          className="lg:col-span-6 p-4 rounded-md bg-surface-container border border-outline-variant flex flex-col gap-3"
        >
          <div className="flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-accent" aria-hidden="true" />
            <h2 className="text-title-md text-on-surface">Publish Schedule Update</h2>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-label-md text-on-surface">Class Slot</label>
            <select
              value={slotId}
              onChange={(e) => setSlotId(e.target.value)}
              required
              className="min-h-[44px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
            >
              {uniqueSlots.map((s) => (
                <option key={s.slotId} value={s.slotId}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-label-md text-on-surface">Effective Date</label>
              <input
                type="date"
                required
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="min-h-[44px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-label-md text-on-surface">Change Type</label>
              <select
                value={exceptionType}
                onChange={(e) =>
                  setExceptionType(
                    e.target.value as 'SUBSTITUTION' | 'ROOM_CHANGE' | 'RESCHEDULED' | 'CANCELLED',
                  )
                }
                className="min-h-[44px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
              >
                <option value="SUBSTITUTION">Faculty Substitution</option>
                <option value="ROOM_CHANGE">Room Change</option>
                <option value="RESCHEDULED">Rescheduled</option>
                <option value="CANCELLED">Class Cancelled</option>
              </select>
            </div>
          </div>

          {exceptionType === 'SUBSTITUTION' && (
            <div className="flex flex-col gap-1">
              <label className="text-label-md text-on-surface">Substitute Faculty</label>
              <select
                value={substituteTeacherId}
                onChange={(e) => setSubstituteTeacherId(e.target.value)}
                className="min-h-[44px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
              >
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName} ({t.rollOrEmployeeId})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex flex-col gap-1">
            <label className="text-label-md text-on-surface">New Room (Optional)</label>
            <input
              type="text"
              value={newRoom}
              onChange={(e) => setNewRoom(e.target.value)}
              placeholder="e.g. CS-205 or LAB-2"
              className="min-h-[44px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-label-md text-on-surface">Reason (Shown to Students)</label>
            <input
              type="text"
              required
              minLength={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Attending academic review meeting"
              className="min-h-[44px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[46px] px-4 rounded-[12px] bg-primary text-on-primary text-label-md inline-flex items-center justify-center gap-2 hover:bg-primary/90 disabled:opacity-60"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>{submitting ? 'Publishing...' : 'Publish & Notify Students'}</span>
          </button>
        </form>

        <section className="lg:col-span-6 flex flex-col gap-2">
          <h2 className="text-title-md text-on-surface">Current Week Schedule</h2>
          <div className="flex flex-col gap-2">
            {weeklySchedules.map((day) => (
              <div
                key={day.key}
                className="p-3.5 rounded-md bg-surface-container border border-outline-variant flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-label-lg text-on-surface">{day.title}</span>
                  <span className="text-body-sm text-on-surface-variant">{day.count}</span>
                </div>
                {day.items.length === 0 ? (
                  <p className="text-body-sm text-on-surface-variant">No lectures</p>
                ) : (
                  day.items.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-sm bg-surface-container-high flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <span className="block text-label-md text-on-surface truncate">
                          {item.name}
                        </span>
                        <span className="block text-body-sm text-on-surface-variant truncate">
                          {item.meta}
                        </span>
                      </div>
                      <span className="text-label-sm text-accent shrink-0 tabular-nums">
                        {item.time}
                      </span>
                    </div>
                  ))
                )}
              </div>
            ))}
          </div>
        </section>
      </main>
    </>
  );
};
