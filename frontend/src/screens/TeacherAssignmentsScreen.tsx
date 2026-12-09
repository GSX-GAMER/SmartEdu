import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Download, Plus, Users, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest, downloadAuthenticatedFile, SmartEduApiError } from '../lib/smarteduApi';

interface TeacherAssignmentRow {
  id: string;
  title: string;
  instructions: string;
  dueAt: string;
  subject: { code: string; name: string };
  classGroup: { name: string };
  stats?: { totalEnrolled: number; submitted: number; late: number; pending: number };
}

interface SubmissionRoster {
  assignment: { id: string; title: string; dueAt: string };
  counts: { totalEnrolled: number; submitted: number; late: number; pending: number };
  roster: Array<{
    student: { id: string; fullName: string; rollOrEmployeeId: string };
    status: string;
    submission: {
      id: string;
      originalFilename: string;
      submittedAt: string;
      grade: string | null;
      feedback: string | null;
      downloadUrl: string;
    } | null;
  }>;
}

export const TeacherAssignmentsScreen: React.FC = () => {
  const { navigate, showToast, teacherOfferings } = useApp();

  const [list, setList] = useState<TeacherAssignmentRow[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [offeringId, setOfferingId] = useState(teacherOfferings[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 16);
  });
  const [selectedRoster, setSelectedRoster] = useState<SubmissionRoster | null>(null);
  const [gradeInputs, setGradeInputs] = useState<Record<string, string>>({});

  const loadAssignments = useCallback(async () => {
    try {
      const data = await apiRequest<TeacherAssignmentRow[]>('/api/v1/assignments');
      setList(data);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadAssignments();
  }, [loadAssignments]);

  useEffect(() => {
    if (!offeringId && teacherOfferings[0]?.id) {
      setOfferingId(teacherOfferings[0].id);
    }
  }, [offeringId, teacherOfferings]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/v1/assignments', {
        method: 'POST',
        body: JSON.stringify({
          offeringId,
          title: title.trim(),
          instructions: instructions.trim(),
          dueAt: new Date(dueDate).toISOString(),
          maxFileSizeMb: 15,
          allowResubmission: true,
        }),
      });
      showToast('Assignment published & students notified');
      setTitle('');
      setInstructions('');
      setShowCreate(false);
      await loadAssignments();
    } catch (err) {
      showToast(err instanceof SmartEduApiError ? err.message : 'Failed to publish assignment');
    }
  };

  const openRoster = async (assignmentId: string) => {
    try {
      const data = await apiRequest<SubmissionRoster>(
        `/api/v1/assignments/${assignmentId}/submissions`,
      );
      setSelectedRoster(data);
      const initialGrades: Record<string, string> = {};
      for (const r of data.roster) {
        if (r.submission) initialGrades[r.submission.id] = r.submission.grade ?? '';
      }
      setGradeInputs(initialGrades);
    } catch (err) {
      showToast(err instanceof SmartEduApiError ? err.message : 'Could not load submissions');
    }
  };

  const handleSaveGrade = async (submissionId: string) => {
    const grade = (gradeInputs[submissionId] ?? '').trim();
    if (!grade) {
      showToast('Enter a grade first (e.g. 18 / 20)');
      return;
    }
    try {
      await apiRequest(`/api/v1/assignments/submissions/${submissionId}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ grade }),
      });
      showToast('Grade saved');
      if (selectedRoster) await openRoster(selectedRoster.assignment.id);
    } catch (err) {
      showToast(err instanceof SmartEduApiError ? err.message : 'Failed to save grade');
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
            <h1 className="text-headline-md text-on-surface">Manage Assignments</h1>
            <p className="text-body-sm text-on-surface-variant">
              Publish coursework, review submissions &amp; assign grades
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="min-h-[40px] px-3.5 py-2 rounded-[12px] bg-primary text-on-primary text-label-md inline-flex items-center gap-1.5 hover:bg-primary/90"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>New Assignment</span>
        </button>
      </header>

      <main className="px-4 lg:px-8 pt-2 pb-8 flex flex-col gap-6">
        {showCreate && (
          <form
            onSubmit={handlePublish}
            className="p-4 rounded-md bg-surface-container border border-accent flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-title-md text-on-surface">Publish Assignment</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="w-8 h-8 rounded-full bg-surface-container-high inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={offeringId}
                onChange={(e) => setOfferingId(e.target.value)}
                required
                className="min-h-[44px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
              >
                {teacherOfferings.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.subject.code} — {o.subject.name} ({o.classGroup.name})
                  </option>
                ))}
              </select>
              <input
                type="datetime-local"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
                className="min-h-[44px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
              />
            </div>

            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Assignment title (e.g. Lab #5: Red-Black Trees)"
              className="min-h-[44px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
            />
            <textarea
              required
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Instructions, deliverables, and accepted formats..."
              className="px-3 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-[12px] bg-primary text-on-primary text-label-md hover:bg-primary/90 self-start"
            >
              Publish Assignment
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {list.map((item) => (
            <article
              key={item.id}
              className="p-4 rounded-md bg-surface-container border border-outline-variant flex flex-col justify-between gap-3"
            >
              <div className="flex flex-col gap-1">
                <span className="text-label-sm text-accent">
                  {item.subject.code} · {item.classGroup.name} · Due{' '}
                  {new Date(item.dueAt).toLocaleDateString()}
                </span>
                <h3 className="text-title-md text-on-surface">{item.title}</h3>
                <p className="text-body-sm text-on-surface-variant">{item.instructions}</p>
              </div>

              <div className="pt-2 border-t border-outline-variant flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-label-sm tabular-nums">
                  <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container">
                    Submitted: {item.stats?.submitted ?? 0}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container">
                    Late: {item.stats?.late ?? 0}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant">
                    Pending: {item.stats?.pending ?? 0}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void openRoster(item.id)}
                  className="min-h-[36px] px-3 rounded-sm bg-primary-container text-on-primary-container text-label-sm inline-flex items-center gap-1 hover:opacity-90"
                >
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Submissions</span>
                </button>
              </div>
            </article>
          ))}
        </div>

        {/* Submission Matrix Panel */}
        {selectedRoster && (
          <section className="p-4 rounded-md bg-surface-container border border-primary flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-title-md text-on-surface">
                  Submissions · {selectedRoster.assignment.title}
                </h2>
                <p className="text-body-sm text-on-surface-variant tabular-nums">
                  {selectedRoster.counts.submitted} Submitted · {selectedRoster.counts.late} Late ·{' '}
                  {selectedRoster.counts.pending} Pending
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRoster(null)}
                className="w-8 h-8 rounded-full bg-surface-container-high inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="divide-y divide-outline-variant">
              {selectedRoster.roster.map((row) => (
                <div
                  key={row.student.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <span className="block text-label-md text-on-surface">
                      {row.student.fullName} ({row.student.rollOrEmployeeId})
                    </span>
                    <span className="block text-body-sm text-on-surface-variant">
                      {row.submission
                        ? `${row.submission.originalFilename} · ${new Date(
                            row.submission.submittedAt,
                          ).toLocaleString()}`
                        : 'Not submitted yet'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded-full text-label-sm ${
                        row.status === 'SUBMITTED'
                          ? 'bg-success-container text-on-success-container'
                          : row.status === 'LATE'
                            ? 'bg-warning-container text-on-warning-container'
                            : 'bg-surface-container-high text-on-surface-variant'
                      }`}
                    >
                      {row.status}
                    </span>

                    {row.submission && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void downloadAuthenticatedFile(
                              row.submission!.downloadUrl,
                              row.submission!.originalFilename,
                            )
                          }
                          className="min-h-[34px] px-2.5 rounded-sm bg-surface-container-high border border-outline-variant text-label-sm text-accent inline-flex items-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>File</span>
                        </button>
                        <input
                          type="text"
                          value={gradeInputs[row.submission.id] ?? ''}
                          onChange={(e) =>
                            setGradeInputs((prev) => ({
                              ...prev,
                              [row.submission!.id]: e.target.value,
                            }))
                          }
                          placeholder="Grade (e.g. 18/20)"
                          className="w-28 min-h-[34px] px-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-sm text-on-surface"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSaveGrade(row.submission!.id)}
                          className="min-h-[34px] px-2.5 rounded-sm bg-primary text-on-primary text-label-sm"
                        >
                          Save
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </>
  );
};
