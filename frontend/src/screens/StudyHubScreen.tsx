import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  ClipboardCheck,
  Database,
  Download,
  FileText,
  Flag,
  Layers,
  Plus,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/smarteduApi';
import { StudyMaterial } from '../types';

type CategoryTab = 'ALL' | 'TEACHER_NOTE' | 'PYQ' | 'DAILY_CLASS_NOTE' | 'STUDENT_SHARED_NOTE';

const CATEGORY_TABS: Array<{ key: CategoryTab; label: string }> = [
  { key: 'ALL', label: 'All' },
  { key: 'TEACHER_NOTE', label: 'Teacher Notes' },
  { key: 'PYQ', label: 'PYQs' },
  { key: 'DAILY_CLASS_NOTE', label: 'Daily Class Notes' },
  { key: 'STUDENT_SHARED_NOTE', label: 'Shared Notes' },
];

export const StudyHubScreen: React.FC = () => {
  const {
    navigate,
    showToast,
    userRole,
    pendingAssignmentCount,
    assignments,
    studyMaterials,
    subjectsList,
    downloadStudyMaterial,
    uploadStudyResource,
    reportStudyResource,
  } = useApp();

  const isTeacher = userRole === 'TEACHER';
  const isStaff = userRole === 'TEACHER' || userRole === 'ADMIN';

  const [flaggedNotes, setFlaggedNotes] = useState<
    Array<{
      id: string;
      title: string;
      moderationStatus: string;
      subject: { code: string };
      uploadedBy: { fullName: string };
    }>
  >([]);

  const loadModeration = useCallback(async () => {
    if (!isStaff) return;
    const items = await apiRequest<
      Array<{
        id: string;
        title: string;
        moderationStatus: string;
        subject: { code: string };
        uploadedBy: { fullName: string };
      }>
    >('/api/v1/admin/moderation').catch(() => []);
    setFlaggedNotes(items);
  }, [isStaff]);

  useEffect(() => {
    void loadModeration();
  }, [loadModeration]);

  const [activeCategory, setActiveCategory] = useState<CategoryTab>('ALL');
  const [activeSubject, setActiveSubject] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewMaterial, setPreviewMaterial] = useState<StudyMaterial | null>(null);

  // Upload modal state
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadCategory, setUploadCategory] = useState<
    'TEACHER_NOTE' | 'PYQ' | 'DAILY_CLASS_NOTE' | 'STUDENT_SHARED_NOTE'
  >(isTeacher ? 'DAILY_CLASS_NOTE' : 'STUDENT_SHARED_NOTE');
  const [uploadSubjectId, setUploadSubjectId] = useState<string>(subjectsList[0]?.id ?? '');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadDesc, setUploadDesc] = useState('');
  const [uploadTopic, setUploadTopic] = useState('');
  const [uploadDate, setUploadDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const subjectFilters = useMemo(() => {
    const codes = Array.from(new Set(studyMaterials.map((m) => m.subject))).sort();
    return ['all', ...codes];
  }, [studyMaterials]);

  const nextPendingAssignment = useMemo(
    () => assignments.find((a) => a.status === 'pending'),
    [assignments],
  );

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return studyMaterials.filter((mat) => {
      const catMatch = activeCategory === 'ALL' || mat.resourceType === activeCategory;
      const subjectMatch = activeSubject === 'all' || mat.subject === activeSubject;
      const textMatch =
        !q ||
        mat.title.toLowerCase().includes(q) ||
        mat.category.toLowerCase().includes(q) ||
        mat.meta.toLowerCase().includes(q);
      return catMatch && subjectMatch && textMatch;
    });
  }, [activeCategory, activeSubject, searchQuery, studyMaterials]);

  const renderIcon = (icon: StudyMaterial['icon']) => {
    switch (icon) {
      case 'layers':
        return <Layers className="w-5 h-5" aria-hidden="true" />;
      case 'database':
        return <Database className="w-5 h-5" aria-hidden="true" />;
      default:
        return <FileText className="w-5 h-5" aria-hidden="true" />;
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const subjectId = uploadSubjectId || subjectsList[0]?.id;
    if (!uploadFile || !subjectId) {
      showToast('Please select a subject and attach a file');
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', uploadFile);
      fd.append('category', isTeacher ? uploadCategory : 'STUDENT_SHARED_NOTE');
      fd.append('subjectId', subjectId);
      fd.append('title', uploadTitle.trim());
      if (uploadDesc.trim()) fd.append('description', uploadDesc.trim());
      if (uploadTopic.trim()) fd.append('topicTag', uploadTopic.trim());
      if (isTeacher && uploadCategory === 'DAILY_CLASS_NOTE') {
        fd.append('lectureDate', uploadDate);
      }

      const ok = await uploadStudyResource(fd);
      if (ok) {
        setShowUploadModal(false);
        setUploadTitle('');
        setUploadDesc('');
        setUploadTopic('');
        setUploadFile(null);
      }
    } finally {
      setUploading(false);
    }
  };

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
                  : isTeacher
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
            <h1 className="text-headline-md text-on-surface">Study Hub</h1>
            <p className="text-body-sm text-on-surface-variant">
              Notes, PYQs, Daily Whiteboard &amp; Shared Study Material
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!uploadSubjectId && subjectsList[0]?.id) setUploadSubjectId(subjectsList[0].id);
            setUploadCategory(isTeacher ? 'DAILY_CLASS_NOTE' : 'STUDENT_SHARED_NOTE');
            setShowUploadModal(true);
          }}
          className="min-h-[40px] px-3.5 py-2 rounded-[12px] bg-primary text-on-primary text-label-md inline-flex items-center gap-1.5 hover:bg-primary/90 shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{isTeacher ? 'Upload Material' : 'Share Notes'}</span>
        </button>
      </header>

      {/* Main Content */}
      <main className="px-4 lg:px-8 pt-2 pb-6 flex flex-col gap-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          {/* Search Input */}
          <section aria-label="Search study materials" className="lg:col-span-7">
            <div className="relative">
              <Search
                className="w-4 h-4 text-on-surface-variant absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="study-search" className="sr-only">
                Search study materials
              </label>
              <input
                id="study-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes, PYQs, whiteboard dates..."
                className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-md bg-surface-container border border-outline-variant text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
              />
            </div>
          </section>

          {/* Assignments Shortcut Banner */}
          <section aria-label="Assignments shortcut" className="lg:col-span-5">
            <button
              type="button"
              onClick={() => navigate(isTeacher ? 'teacher-assignments' : 'assignments')}
              className="w-full text-left p-4 rounded-md bg-surface-container border border-primary/40 flex items-center justify-between gap-2 transition-colors duration-100 hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-sm bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                  <ClipboardCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <span className="block text-label-lg text-on-surface">
                    {isTeacher
                      ? 'Manage Assignments'
                      : `${pendingAssignmentCount} Pending ${
                          pendingAssignmentCount === 1 ? 'Assignment' : 'Assignments'
                        }`}
                  </span>
                  <span className="block text-body-sm text-on-surface-variant truncate">
                    {isTeacher
                      ? 'Publish coursework & grade student files'
                      : nextPendingAssignment
                        ? `${nextPendingAssignment.title} · ${nextPendingAssignment.dueText}`
                        : 'All coursework submitted'}
                  </span>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-accent shrink-0" aria-hidden="true" />
            </button>
          </section>
        </div>

        {/* Staff Moderation Banner (for flagged/pending student shared notes) */}
        {isStaff && flaggedNotes.length > 0 && (
          <section className="p-4 rounded-md bg-surface-container border border-warning flex flex-col gap-2">
            <span className="text-label-lg text-on-surface">
              Shared Notes Awaiting Moderation ({flaggedNotes.length})
            </span>
            <div className="divide-y divide-outline-variant">
              {flaggedNotes.map((item) => (
                <div key={item.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="block text-label-md text-on-surface truncate">
                      {item.title}
                    </span>
                    <span className="block text-body-sm text-on-surface-variant">
                      {item.subject.code} · {item.uploadedBy.fullName} · {item.moderationStatus}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/api/v1/study-hub/resources/${item.id}/moderate`, {
                          method: 'PATCH',
                          body: JSON.stringify({ moderationStatus: 'APPROVED' }),
                        });
                        showToast('Note approved');
                        await loadModeration();
                      }}
                      className="min-h-[32px] px-2.5 rounded-sm bg-success-container text-on-success-container text-label-sm"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/api/v1/study-hub/resources/${item.id}/moderate`, {
                          method: 'PATCH',
                          body: JSON.stringify({ moderationStatus: 'REJECTED' }),
                        });
                        showToast('Note removed');
                        await loadModeration();
                      }}
                      className="min-h-[32px] px-2.5 rounded-sm bg-error-container text-on-error-container text-label-sm"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Category Tabs */}
        <div
          role="tablist"
          aria-label="Study Hub categories"
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {CATEGORY_TABS.map((tab) => {
            const selected = activeCategory === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveCategory(tab.key)}
                className={`min-h-[38px] px-3.5 rounded-sm text-label-md shrink-0 transition-colors ${
                  selected
                    ? 'bg-accent-container text-on-accent-container border border-accent'
                    : 'bg-surface-container border border-outline-variant text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Subject Filter Pills + Materials */}
        <section aria-labelledby="materials-heading" className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 id="materials-heading" className="text-title-md text-on-surface">
              Course Materials
            </h2>
            <span className="text-body-sm text-on-surface-variant tabular-nums">
              {filteredMaterials.length} {filteredMaterials.length === 1 ? 'File' : 'Files'}
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Filter by subject"
            className="flex items-center gap-1.5 overflow-x-auto pb-1"
          >
            {subjectFilters.map((subj) => {
              const isSelected = activeSubject === subj;
              return (
                <button
                  key={subj}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveSubject(subj)}
                  className={`min-h-[36px] px-4 rounded-full text-label-sm shrink-0 transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    isSelected
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container border border-outline-variant text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {subj === 'all' ? 'All Subjects' : subj}
                </button>
              );
            })}
          </div>

          {filteredMaterials.length === 0 ? (
            <div className="p-6 rounded-md bg-surface-container border border-outline-variant text-center">
              <p className="text-body-sm text-on-surface-variant">
                No study materials match this filter.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
              {filteredMaterials.map((mat) => (
                <article
                  key={mat.id}
                  className="p-4 rounded-md bg-surface-container border border-outline-variant flex items-center justify-between gap-2"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-sm flex items-center justify-center shrink-0 ${
                        mat.tone === 'accent'
                          ? 'bg-accent-container text-on-accent-container'
                          : 'bg-primary-container text-on-primary-container'
                      }`}
                    >
                      {renderIcon(mat.icon)}
                    </div>
                    <div className="min-w-0 flex flex-col gap-1">
                      <span className="text-label-sm text-accent">{mat.category}</span>
                      <h3 className="text-label-lg text-on-surface">{mat.title}</h3>
                      <span className="text-body-sm text-on-surface-variant tabular-nums">
                        {mat.meta}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Open ${mat.title}`}
                    onClick={() => setPreviewMaterial(mat)}
                    className="w-10 h-10 rounded-full bg-surface-container-high text-accent flex items-center justify-center shrink-0 hover:bg-primary-container transition-colors duration-100"
                  >
                    <BookOpen className="w-4 h-4" aria-hidden="true" />
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Material Reader Modal */}
      {previewMaterial && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="material-modal-title"
          className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-lg bg-surface-container border border-outline-variant p-5 flex flex-col gap-4 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-1">
                <span className="text-label-sm text-accent">{previewMaterial.category}</span>
                <h2 id="material-modal-title" className="text-title-lg text-on-surface">
                  {previewMaterial.title}
                </h2>
                <span className="text-body-sm text-on-surface-variant tabular-nums">
                  {previewMaterial.fileName} · {previewMaterial.meta}
                </span>
              </div>
              <button
                type="button"
                aria-label="Close document preview"
                onClick={() => setPreviewMaterial(null)}
                className="w-9 h-9 rounded-full bg-surface-container-high text-on-surface flex items-center justify-center hover:bg-surface-container-highest"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-body-sm text-on-surface-variant leading-relaxed">
              {previewMaterial.summary}
            </p>

            <div className="p-3 rounded-sm bg-surface-container-high border border-outline-variant flex flex-col gap-1.5">
              <span className="text-label-sm text-on-surface">Details &amp; Tags</span>
              <ul className="flex flex-col gap-1">
                {previewMaterial.topics.map((topic) => (
                  <li key={topic} className="text-body-sm text-on-surface-variant">
                    · {topic}
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await downloadStudyMaterial(previewMaterial);
                  setPreviewMaterial(null);
                }}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-[12px] bg-primary text-on-primary text-label-md inline-flex items-center justify-center gap-2 hover:bg-primary/90"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Download File</span>
              </button>

              {previewMaterial.resourceType === 'STUDENT_SHARED_NOTE' && (
                <button
                  type="button"
                  onClick={async () => {
                    await reportStudyResource(
                      previewMaterial.id,
                      'Flagged by user for moderation review',
                    );
                    setPreviewMaterial(null);
                  }}
                  aria-label="Report shared note"
                  className="min-h-[44px] px-3 py-2 rounded-[12px] bg-error-container text-on-error-container text-label-sm inline-flex items-center gap-1"
                >
                  <Flag className="w-4 h-4" aria-hidden="true" />
                  <span>Report</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Upload Study Material / Whiteboard Modal */}
      {showUploadModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-4"
        >
          <form
            onSubmit={handleUploadSubmit}
            className="w-full max-w-md rounded-lg bg-surface-container border border-outline-variant p-5 flex flex-col gap-3 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-title-lg text-on-surface">
                {isTeacher ? 'Upload Course Material' : 'Share Student Notes'}
              </h2>
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="w-9 h-9 rounded-full bg-surface-container-high text-on-surface inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {isTeacher && (
              <div className="flex flex-col gap-1">
                <label className="text-label-md text-on-surface">Category</label>
                <select
                  value={uploadCategory}
                  onChange={(e) =>
                    setUploadCategory(
                      e.target.value as
                        | 'TEACHER_NOTE'
                        | 'PYQ'
                        | 'DAILY_CLASS_NOTE'
                        | 'STUDENT_SHARED_NOTE',
                    )
                  }
                  className="min-h-[42px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
                >
                  <option value="DAILY_CLASS_NOTE">Daily Class Notes (Whiteboard)</option>
                  <option value="TEACHER_NOTE">Teacher Notes / Slides</option>
                  <option value="PYQ">Previous-Year Question Paper (PYQ)</option>
                </select>
              </div>
            )}

            <div className="flex flex-col gap-1">
              <label className="text-label-md text-on-surface">Subject</label>
              <select
                value={uploadSubjectId}
                onChange={(e) => setUploadSubjectId(e.target.value)}
                required
                className="min-h-[42px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
              >
                {subjectsList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>

            {isTeacher && uploadCategory === 'DAILY_CLASS_NOTE' && (
              <div className="flex flex-col gap-1">
                <label className="text-label-md text-on-surface">Lecture Date</label>
                <input
                  type="date"
                  required
                  value={uploadDate}
                  onChange={(e) => setUploadDate(e.target.value)}
                  className="min-h-[42px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
                />
              </div>
            )}

            <input
              type="text"
              required
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              placeholder="Title (e.g. Unit 4 Graphs Cheat Sheet)"
              className="min-h-[42px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
            />
            <input
              type="text"
              value={uploadTopic}
              onChange={(e) => setUploadTopic(e.target.value)}
              placeholder="Topic tag (optional)"
              className="min-h-[42px] px-3 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
            />
            <textarea
              rows={2}
              value={uploadDesc}
              onChange={(e) => setUploadDesc(e.target.value)}
              placeholder="Short summary (optional)"
              className="px-3 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
            />
            <input
              type="file"
              required
              accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.doc,.docx,.ppt,.pptx"
              onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
              className="text-body-sm text-on-surface-variant"
            />

            <button
              type="submit"
              disabled={uploading}
              className="w-full min-h-[44px] px-4 py-2 rounded-[12px] bg-primary text-on-primary text-label-md inline-flex items-center justify-center gap-2 hover:bg-primary/90 disabled:opacity-60"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>{uploading ? 'Uploading...' : 'Publish to Study Hub'}</span>
            </button>
          </form>
        </div>
      )}
    </>
  );
};
