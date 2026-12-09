import React, { useState } from 'react';
import { ArrowLeft, Check, ChevronRight, Flag, QrCode, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/smarteduApi';
import { SubjectAttendance } from '../types';

interface SubjectHistoryItem {
  recordId: string | null;
  sessionId: string;
  date: string;
  sessionStatus: string;
  status: string;
  markedAt: string | null;
  decisionReason: string | null;
  correctionReason: string | null;
}

export const AttendanceDetailsScreen: React.FC = () => {
  const {
    navigate,
    student,
    overallAttendance,
    subjects,
    attendanceLogs,
    disputeAttendanceRecord,
  } = useApp();

  const [selectedSubject, setSelectedSubject] = useState<SubjectAttendance | null>(null);
  const [historyItems, setHistoryItems] = useState<SubjectHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [disputeRecordId, setDisputeRecordId] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState('');

  const openSubjectHistory = async (subj: SubjectAttendance) => {
    setSelectedSubject(subj);
    setLoadingHistory(true);
    setDisputeRecordId(null);
    try {
      const res = await apiRequest<{ history: SubjectHistoryItem[] }>(
        `/api/v1/attendance/me/subjects/${subj.id}`,
      );
      setHistoryItems(res.history ?? []);
    } catch {
      setHistoryItems([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleSubmitDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeRecordId || !selectedSubject) return;
    const ok = await disputeAttendanceRecord(disputeRecordId, disputeReason.trim());
    if (ok) {
      setDisputeRecordId(null);
      setDisputeReason('');
      await openSubjectHistory(selectedSubject);
    }
  };

  const radius = 33;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - overallAttendance.percentage / 100);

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
            <h1 className="text-headline-md text-on-surface">Attendance Details</h1>
            <p className="text-body-sm text-on-surface-variant">
              Semester 5 · {student.shortProgram}
            </p>
          </div>
        </div>

        {/* Contextual QR Action */}
        <button
          type="button"
          onClick={() => navigate('qr-scanner')}
          aria-label="Scan Attendance QR"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container border border-outline-variant text-accent transition-colors duration-100 hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <QrCode className="w-5 h-5" aria-hidden="true" />
        </button>
      </header>

      {/* Main Content */}
      <main className="px-4 lg:px-8 pt-2 pb-6 flex flex-col gap-6">
        {/* 1. Overall Summary Card */}
        <section aria-labelledby="overall-summary-heading">
          <article className="p-4 rounded-md bg-surface-container border border-outline-variant shadow-sm flex flex-col gap-4">
            <header className="flex items-center justify-between gap-2">
              <h2 id="overall-summary-heading" className="text-title-md text-on-surface">
                Overall Standing
              </h2>
              <span
                role="status"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-success-container text-on-success-container text-label-sm"
              >
                {overallAttendance.percentage >= 75 ? 'Above 75%' : 'Below 75%'}
              </span>
            </header>

            <div className="flex items-center gap-4">
              {/* Circular Progress Ring */}
              <div
                className="relative w-20 h-20 shrink-0 flex items-center justify-center"
                role="img"
                aria-label={`${overallAttendance.percentage} percent overall attendance`}
              >
                <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                  <circle
                    cx="40"
                    cy="40"
                    r={radius}
                    fill="none"
                    stroke="var(--color-surface-container-highest)"
                    strokeWidth="7"
                  />
                  <circle
                    cx="40"
                    cy="40"
                    r={radius}
                    fill="none"
                    stroke="var(--color-accent)"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-title-lg text-on-surface tabular-nums">
                    {overallAttendance.percentage}%
                  </span>
                </div>
              </div>

              {/* 3 Key Counters */}
              <div className="flex-1 grid grid-cols-3 gap-1.5">
                <div className="p-2 rounded-[12px] bg-surface-container-high border border-outline-variant flex flex-col gap-1">
                  <span className="text-body-sm text-on-surface-variant">Attended</span>
                  <span className="text-title-md text-on-surface tabular-nums">
                    {overallAttendance.attended}
                  </span>
                </div>
                <div className="p-2 rounded-[12px] bg-surface-container-high border border-outline-variant flex flex-col gap-1">
                  <span className="text-body-sm text-on-surface-variant">Missed</span>
                  <span className="text-title-md text-on-surface tabular-nums">
                    {overallAttendance.missed}
                  </span>
                </div>
                <div className="p-2 rounded-[12px] bg-surface-container-high border border-outline-variant flex flex-col gap-1">
                  <span className="text-body-sm text-on-surface-variant">Total</span>
                  <span className="text-title-md text-on-surface tabular-nums">
                    {overallAttendance.total}
                  </span>
                </div>
              </div>
            </div>

            <p className="text-body-sm text-on-surface-variant pt-2 border-t border-outline-variant">
              {overallAttendance.percentage >= 75
                ? `Safe margin: You are maintaining ${overallAttendance.percentage}% overall attendance (minimum required: 75%).`
                : `Alert: Overall attendance is below 75%. Attend upcoming classes regularly to recover.`}
            </p>
          </article>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* 2. Subject-Wise Breakdown */}
          <section aria-labelledby="subjects-heading" className="lg:col-span-7 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h2 id="subjects-heading" className="text-title-md text-on-surface">
                Subject Breakdown
              </h2>
              <span className="text-body-sm text-on-surface-variant tabular-nums">
                {subjects.length} Subjects
              </span>
            </div>

            <div className="flex flex-col gap-2">
              {subjects.map((subject) => {
                const pct =
                  subject.total > 0 ? Math.round((subject.attended / subject.total) * 100) : 100;
                const isAtLimit = pct < 75;
                const barColor =
                  isAtLimit || subject.barTone === 'warning'
                    ? 'bg-warning'
                    : subject.barTone === 'primary'
                      ? 'bg-primary'
                      : 'bg-accent';

                return (
                  <button
                    key={subject.id}
                    type="button"
                    onClick={() => void openSubjectHistory(subject)}
                    className="w-full text-left p-4 rounded-md bg-surface-container border border-outline-variant hover:bg-surface-container-high transition-colors flex flex-col gap-2"
                  >
                    <div className="flex items-start justify-between gap-2 w-full">
                      <div className="flex flex-col gap-1 min-w-0">
                        <h3 className="text-label-lg text-on-surface">{subject.name}</h3>
                        <span className="text-body-sm text-on-surface-variant">
                          {subject.code} · {subject.professor}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className={`text-label-lg tabular-nums ${
                            isAtLimit ? 'text-on-warning-container' : 'text-accent'
                          }`}
                        >
                          {pct}%
                        </span>
                        <ChevronRight className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                      </div>
                    </div>

                    <div
                      className="w-full h-2 rounded-full bg-surface-container-highest overflow-hidden"
                      role="progressbar"
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${subject.name} attendance ${pct} percent`}
                    >
                      <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                    </div>

                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="text-body-sm text-on-surface-variant tabular-nums">
                        {subject.attended} of {subject.total} classes · Tap for history
                      </span>
                      <span
                        className={`text-label-sm px-2 py-1 rounded-full ${
                          isAtLimit
                            ? 'text-on-warning-container bg-warning-container'
                            : 'text-on-success-container bg-success-container'
                        }`}
                      >
                        {isAtLimit ? 'At Limit' : 'On Track'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Recent Attendance Log */}
          <section aria-labelledby="history-heading" className="lg:col-span-5 flex flex-col gap-2">
            <h2 id="history-heading" className="text-title-md text-on-surface">
              Recent Activity
            </h2>

            <div className="rounded-md bg-surface-container border border-outline-variant divide-y divide-outline-variant">
              {attendanceLogs.map((item) => {
                const isPresent = item.status === 'Present' || item.status === 'Late';
                return (
                  <div key={item.id} className="p-4 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                          isPresent
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-error-container text-on-error-container'
                        }`}
                      >
                        {isPresent ? (
                          <Check className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <X className="w-4 h-4" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="block text-label-md text-on-surface truncate">
                          {item.subject}
                        </span>
                        <span className="block text-body-sm text-on-surface-variant tabular-nums">
                          {item.dateTimeMeta}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`text-label-sm px-2 py-1 rounded-full shrink-0 ${
                        isPresent
                          ? 'text-on-success-container bg-success-container'
                          : 'text-on-error-container bg-error-container'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </main>

      {/* Subject Session History & Dispute Modal */}
      {selectedSubject && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-4"
        >
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-lg bg-surface-container border border-outline-variant p-5 flex flex-col gap-4 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-label-sm text-accent">{selectedSubject.code}</span>
                <h2 className="text-title-lg text-on-surface">{selectedSubject.name}</h2>
                <p className="text-body-sm text-on-surface-variant">
                  {selectedSubject.guidance || `${selectedSubject.attended} of ${selectedSubject.total} attended`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSubject(null)}
                className="w-9 h-9 rounded-full bg-surface-container-high text-on-surface inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {disputeRecordId && (
              <form
                onSubmit={handleSubmitDispute}
                className="p-3 rounded-sm bg-surface-container-high border border-accent flex flex-col gap-2"
              >
                <span className="text-label-md text-on-surface">Dispute Attendance Record</span>
                <textarea
                  required
                  minLength={5}
                  rows={2}
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                  placeholder="Explain why you were present (e.g. phone camera issue, verified with teacher)..."
                  className="w-full px-2.5 py-2 rounded-sm bg-surface-container border border-outline-variant text-body-sm text-on-surface"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="min-h-[36px] px-3 rounded-sm bg-primary text-on-primary text-label-sm"
                  >
                    Send to Teacher
                  </button>
                  <button
                    type="button"
                    onClick={() => setDisputeRecordId(null)}
                    className="min-h-[36px] px-3 rounded-sm bg-surface-container border border-outline-variant text-label-sm text-on-surface-variant"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-outline-variant rounded-sm border border-outline-variant">
              {loadingHistory ? (
                <div className="p-4 text-body-sm text-on-surface-variant">Loading sessions...</div>
              ) : historyItems.length === 0 ? (
                <div className="p-4 text-body-sm text-on-surface-variant">
                  No recorded sessions for this subject yet.
                </div>
              ) : (
                historyItems.map((h) => (
                  <div
                    key={h.sessionId}
                    className="p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="block text-label-md text-on-surface tabular-nums">
                        {new Date(h.date).toLocaleDateString()} ·{' '}
                        {new Date(h.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {(h.correctionReason || h.decisionReason) && (
                        <span className="block text-body-sm text-on-surface-variant truncate">
                          {h.correctionReason || h.decisionReason}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-full text-label-sm ${
                          ['PRESENT', 'CORRECTED'].includes(h.status)
                            ? 'bg-success-container text-on-success-container'
                            : ['LATE', 'PENDING_REVIEW'].includes(h.status)
                              ? 'bg-warning-container text-on-warning-container'
                              : 'bg-error-container text-on-error-container'
                        }`}
                      >
                        {h.status}
                      </span>
                      {h.recordId && ['ABSENT', 'REJECTED'].includes(h.status) && (
                        <button
                          type="button"
                          onClick={() => {
                            setDisputeRecordId(h.recordId);
                            setDisputeReason('');
                          }}
                          className="min-h-[30px] px-2 rounded-sm bg-surface-container-high border border-outline-variant text-label-sm text-accent inline-flex items-center gap-1"
                        >
                          <Flag className="w-3 h-3" aria-hidden="true" />
                          <span>Dispute</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
