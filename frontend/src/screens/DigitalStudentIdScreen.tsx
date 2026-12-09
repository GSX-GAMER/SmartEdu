import React from 'react';
import { ArrowLeft, BookOpen, DoorOpen } from 'lucide-react';
import { AvatarImage } from '../components/AvatarImage';
import { BrandLogo } from '../components/BrandLogo';
import { useApp } from '../context/AppContext';

export const DigitalStudentIdScreen: React.FC = () => {
  const { navigate, student } = useApp();

  return (
    <>
      {/* Contextual Header */}
      <header className="sticky top-0 z-30 bg-surface border-b border-outline-variant px-4 lg:px-8 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('profile')}
            aria-label="Back to Profile & Settings"
            className="w-11 h-11 rounded-full bg-surface-container border border-outline-variant text-on-surface inline-flex items-center justify-center transition-colors duration-100 hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <div>
            <h1 className="text-headline-md text-on-surface">Digital Student ID</h1>
            <p className="text-body-sm text-on-surface-variant">Campus Gate &amp; Library Pass</p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-success-container text-on-success-container text-label-sm shrink-0">
          Active
        </span>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 lg:px-8 pt-4 pb-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Digital ID Card */}
        <article
          aria-label={`${student.name} Digital Student ID Card`}
          className="lg:col-span-7 p-6 rounded-md bg-surface-container border border-outline-variant shadow-sm flex flex-col gap-4"
        >
          {/* Card Brand Row */}
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-outline-variant">
            <div className="inline-flex items-center gap-2">
              <BrandLogo size="sm" />
              <span className="text-title-md text-on-surface">SMARTEDU</span>
            </div>
            <span className="text-label-sm text-accent tabular-nums">2025–2026</span>
          </div>

          {/* Student Photo & Core Details */}
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-md overflow-hidden border-2 border-accent bg-surface-container-high shrink-0">
              <AvatarImage src={student.avatarUrl} alt={student.name} />
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <h2 className="text-title-lg text-on-surface">{student.name}</h2>
              <p className="text-body-sm text-on-surface-variant">{student.program}</p>
              <p className="text-label-md text-accent tabular-nums">ID: {student.studentId}</p>
            </div>
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 gap-2">
            <div className="p-2.5 rounded-sm bg-surface-container-high border border-outline-variant flex flex-col gap-0.5">
              <span className="text-body-sm text-on-surface-variant">Semester</span>
              <span className="text-label-md text-on-surface tabular-nums">
                {student.semester} · {student.section}
              </span>
            </div>
            <div className="p-2.5 rounded-sm bg-surface-container-high border border-outline-variant flex flex-col gap-0.5">
              <span className="text-body-sm text-on-surface-variant">Valid Thru</span>
              <span className="text-label-md text-on-surface tabular-nums">
                {student.validThru}
              </span>
            </div>
          </div>

          {/* Gate & Library Barcode */}
          <div className="p-4 rounded-sm bg-surface border border-outline-variant flex flex-col items-center gap-1.5">
            <svg
              className="w-full h-14 text-on-surface"
              viewBox="0 0 260 48"
              fill="currentColor"
              aria-label={`Student ID Barcode ${student.studentId}`}
            >
              <rect x="8" y="4" width="4" height="40" />
              <rect x="16" y="4" width="2" height="40" />
              <rect x="22" y="4" width="6" height="40" />
              <rect x="32" y="4" width="2" height="40" />
              <rect x="38" y="4" width="4" height="40" />
              <rect x="46" y="4" width="8" height="40" />
              <rect x="58" y="4" width="2" height="40" />
              <rect x="64" y="4" width="4" height="40" />
              <rect x="74" y="4" width="2" height="40" />
              <rect x="80" y="4" width="6" height="40" />
              <rect x="90" y="4" width="4" height="40" />
              <rect x="98" y="4" width="2" height="40" />
              <rect x="106" y="4" width="6" height="40" />
              <rect x="116" y="4" width="4" height="40" />
              <rect x="124" y="4" width="2" height="40" />
              <rect x="132" y="4" width="8" height="40" />
              <rect x="144" y="4" width="2" height="40" />
              <rect x="150" y="4" width="4" height="40" />
              <rect x="158" y="4" width="6" height="40" />
              <rect x="168" y="4" width="2" height="40" />
              <rect x="176" y="4" width="4" height="40" />
              <rect x="184" y="4" width="6" height="40" />
              <rect x="194" y="4" width="2" height="40" />
              <rect x="200" y="4" width="4" height="40" />
              <rect x="210" y="4" width="8" height="40" />
              <rect x="222" y="4" width="2" height="40" />
              <rect x="228" y="4" width="6" height="40" />
              <rect x="238" y="4" width="4" height="40" />
              <rect x="246" y="4" width="6" height="40" />
            </svg>
            <span className="text-body-sm text-on-surface-variant tabular-nums">
              {student.studentId} · SMARTEDU-CAMPUS-05
            </span>
          </div>
        </article>

        {/* Campus Access Privileges */}
        <section aria-labelledby="access-heading" className="lg:col-span-5 flex flex-col gap-2">
          <h2 id="access-heading" className="text-title-md text-on-surface">
            Campus Privileges
          </h2>

          <div className="rounded-md bg-surface-container border border-outline-variant divide-y divide-outline-variant">
            <div className="min-h-[52px] px-4 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <DoorOpen className="w-4 h-4 text-accent" aria-hidden="true" />
                <span className="text-label-md text-on-surface">Main Gate &amp; Labs</span>
              </div>
              <span className="text-label-sm text-success">Verified</span>
            </div>
            <div className="min-h-[52px] px-4 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-accent" aria-hidden="true" />
                <span className="text-label-md text-on-surface">Central Library</span>
              </div>
              <span className="text-body-sm text-on-surface-variant tabular-nums">
                {student.libraryBooksBorrowed} / {student.libraryBooksLimit} Books Borrowed
              </span>
            </div>
          </div>
        </section>
      </main>
    </>
  );
};
