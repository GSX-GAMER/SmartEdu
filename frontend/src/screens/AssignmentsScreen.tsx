import React, { useRef, useState } from 'react';
import { ArrowLeft, Calendar, Clock, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AssignmentItem } from '../types';

type AssignmentFilter = 'all' | 'pending' | 'completed';

export const AssignmentsScreen: React.FC = () => {
  const { navigate, showToast, assignments, submitAssignment, pendingAssignmentCount } = useApp();
  const [filter, setFilter] = useState<AssignmentFilter>('all');
  const [activeUploadId, setActiveUploadId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const totalCount = assignments.length;
  const submittedCount = assignments.filter((a) => a.status === 'submitted').length;
  const gradedCount = assignments.filter((a) => a.status === 'graded').length;
  const doneCount = submittedCount + gradedCount;
  const progressPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const filteredAssignments = assignments.filter((item) => {
    if (filter === 'pending') return item.status === 'pending';
    if (filter === 'completed') return item.status !== 'pending';
    return true;
  });

  const handleTriggerUpload = (assignmentId: string) => {
    setActiveUploadId(assignmentId);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && activeUploadId) {
      await submitAssignment(activeUploadId, file);
    }
    setActiveUploadId(null);
  };

  const badgeToneClass = (tone: AssignmentItem['badgeTone']) => {
    switch (tone) {
      case 'warning':
        return 'bg-warning-container text-on-warning-container';
      case 'primary':
        return 'bg-primary-container text-on-primary-container';
      case 'success':
        return 'bg-success-container text-on-success-container';
      default:
        return 'bg-accent-container text-on-accent-container';
    }
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.doc,.docx,.ppt,.pptx"
        onChange={handleFileChange}
        className="hidden"
        aria-hidden="true"
      />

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
            <h1 className="text-headline-md text-on-surface">Assignments</h1>
            <p className="text-body-sm text-on-surface-variant tabular-nums">
              Semester 5 · {pendingAssignmentCount} Pending
            </p>
          </div>
        </div>

        <button
          type="button"
          aria-label="Upload Assignment"
          onClick={() => showToast('Select a pending assignment below to upload')}
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container border border-outline-variant text-accent transition-colors duration-100 hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Upload className="w-5 h-5" aria-hidden="true" />
        </button>
      </header>

      {/* Main Content */}
      <main className="px-4 lg:px-8 pt-2 pb-6 flex flex-col gap-6">
        {/* 1. Submission Progress Summary */}
        <section aria-labelledby="tracker-summary-heading">
          <article className="p-4 rounded-md bg-surface-container border border-outline-variant shadow-sm flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 id="tracker-summary-heading" className="text-title-md text-on-surface">
                Submission Tracker
              </h2>
              <span className="text-label-md text-accent tabular-nums">
                {doneCount} of {totalCount} Done
              </span>
            </div>

            <div
              className="w-full h-2 rounded-full bg-surface-container-highest overflow-hidden"
              role="progressbar"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Assignment completion ${progressPct} percent`}
            >
              <div className="h-full rounded-full bg-accent" style={{ width: `${progressPct}%` }} />
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <div className="p-2 rounded-[12px] bg-surface-container-high border border-outline-variant flex flex-col gap-1">
                <span className="text-body-sm text-on-surface-variant">Pending</span>
                <span className="text-title-md text-on-surface tabular-nums">
                  {pendingAssignmentCount}
                </span>
              </div>
              <div className="p-2 rounded-[12px] bg-surface-container-high border border-outline-variant flex flex-col gap-1">
                <span className="text-body-sm text-on-surface-variant">Submitted</span>
                <span className="text-title-md text-on-surface tabular-nums">{submittedCount}</span>
              </div>
              <div className="p-2 rounded-[12px] bg-surface-container-high border border-outline-variant flex flex-col gap-1">
                <span className="text-body-sm text-on-surface-variant">Graded</span>
                <span className="text-title-md text-on-surface tabular-nums">{gradedCount}</span>
              </div>
            </div>
          </article>
        </section>

        {/* 2. Filter Tabs + Assignment Cards */}
        <section aria-labelledby="assignments-list-heading" className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 id="assignments-list-heading" className="text-title-md text-on-surface">
              Coursework
            </h2>
          </div>

          {/* Filter Pills */}
          <div
            role="tablist"
            aria-label="Filter assignments"
            className="grid grid-cols-3 gap-1 p-1 rounded-md bg-surface-container border border-outline-variant"
          >
            {(
              [
                { key: 'all', label: `All (${totalCount})` },
                { key: 'pending', label: `Pending (${pendingAssignmentCount})` },
                { key: 'completed', label: `Done (${doneCount})` },
              ] as { key: AssignmentFilter; label: string }[]
            ).map((tab) => {
              const isSelected = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setFilter(tab.key)}
                  className={`min-h-[40px] rounded-sm text-label-md transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    isSelected
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Assignment List */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            {filteredAssignments.map((item) => (
              <article
                key={item.id}
                className={`p-4 rounded-md bg-surface-container border flex flex-col justify-between gap-2.5 ${
                  item.isUrgent && item.status === 'pending'
                    ? 'border-primary shadow-sm'
                    : 'border-outline-variant'
                }`}
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-label-sm ${badgeToneClass(
                        item.badgeTone
                      )}`}
                    >
                      {item.badgeText}
                    </span>

                    {item.scoreText ? (
                      <span className="text-label-lg text-on-success-container tabular-nums">
                        {item.scoreText}
                      </span>
                    ) : item.status === 'pending' ? (
                      <span
                        className={`inline-flex items-center gap-1 text-label-md tabular-nums ${
                          item.isUrgent ? 'text-accent' : 'text-on-surface-variant'
                        }`}
                      >
                        {item.isUrgent ? (
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{item.dueText}</span>
                      </span>
                    ) : (
                      <span className="text-body-sm text-on-surface-variant tabular-nums">
                        {item.dueText}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col gap-1">
                    <h3 className="text-label-lg text-on-surface">{item.title}</h3>
                    <p className="text-body-sm text-on-surface-variant">
                      {item.courseCode} · {item.professor} · {item.details}
                    </p>
                  </div>
                </div>

                {item.status === 'pending' && (
                  <footer className="pt-2 border-t border-outline-variant flex items-center justify-between gap-2">
                    <span className="text-body-sm text-on-surface-variant">
                      {item.constraintText}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleTriggerUpload(item.id)}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-[12px] bg-primary text-on-primary text-label-md transition-colors duration-100 hover:bg-primary/90 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <Upload className="w-4 h-4" aria-hidden="true" />
                      <span>Submit File</span>
                    </button>
                  </footer>
                )}
              </article>
            ))}
          </div>
        </section>
      </main>
    </>
  );
};
