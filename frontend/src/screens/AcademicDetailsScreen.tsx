import React from 'react';
import { ArrowLeft, GraduationCap } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PAST_SEMESTERS } from '../data/initialData';

export const AcademicDetailsScreen: React.FC = () => {
  const { navigate, student, enrolledCourses } = useApp();
  const totalCredits = enrolledCourses.reduce((sum, c) => sum + c.credits, 0);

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
            <h1 className="text-headline-md text-on-surface">Academic Details</h1>
            <p className="text-body-sm text-on-surface-variant">Transcript &amp; Enrolled Courses</p>
          </div>
        </div>

        <span className="px-2.5 py-1 rounded-full bg-accent-container text-on-accent-container text-label-sm shrink-0 tabular-nums">
          {student.semester}
        </span>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 lg:px-8 pt-4 pb-8 flex flex-col gap-6">
        {/* Program Summary Card */}
        <section
          aria-labelledby="program-heading"
          className="p-4 rounded-md bg-surface-container border border-outline-variant shadow-sm flex flex-col gap-4"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-1">
              <h2 id="program-heading" className="text-title-lg text-on-surface">
                {student.program}
              </h2>
              <p className="text-body-sm text-on-surface-variant">
                Section {student.section.replace('Sec ', '')} · Advisor: {student.advisor}
              </p>
            </div>
            <div className="w-10 h-10 rounded-sm bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" aria-hidden="true" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-outline-variant">
            <div className="p-2.5 rounded-sm bg-surface-container-high border border-outline-variant flex flex-col gap-0.5 text-center">
              <span className="text-body-sm text-on-surface-variant">CGPA</span>
              <span className="text-title-md text-accent tabular-nums">{student.cgpa}</span>
            </div>
            <div className="p-2.5 rounded-sm bg-surface-container-high border border-outline-variant flex flex-col gap-0.5 text-center">
              <span className="text-body-sm text-on-surface-variant">Credits</span>
              <span className="text-title-md text-on-surface tabular-nums">
                {student.creditsEarned}/{student.creditsTotal}
              </span>
            </div>
            <div className="p-2.5 rounded-sm bg-surface-container-high border border-outline-variant flex flex-col gap-0.5 text-center">
              <span className="text-body-sm text-on-surface-variant">Standing</span>
              <span className="text-title-md text-success">{student.standing}</span>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Current Semester Courses */}
          <section aria-labelledby="courses-heading" className="lg:col-span-7 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h2 id="courses-heading" className="text-title-md text-on-surface">
                Semester 5 Courses
              </h2>
              <span className="text-body-sm text-on-surface-variant tabular-nums">
                {totalCredits} Credits
              </span>
            </div>

            <div className="rounded-md bg-surface-container border border-outline-variant divide-y divide-outline-variant">
              {enrolledCourses.map((course) => (
                <div
                  key={course.code}
                  className="px-4 py-2.5 flex items-center justify-between gap-2"
                >
                  <div>
                    <span className="block text-label-md text-on-surface">{course.name}</span>
                    <span className="block text-body-sm text-on-surface-variant tabular-nums">
                      {course.code} · {course.credits} Credits
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-label-sm shrink-0 ${
                      course.tone === 'success'
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-accent-container text-on-accent-container'
                    }`}
                  >
                    {course.grade}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Past Semester Transcript */}
          <section aria-labelledby="transcript-heading" className="lg:col-span-5 flex flex-col gap-2">
            <h2 id="transcript-heading" className="text-title-md text-on-surface">
              Past Semesters
            </h2>

            <div className="grid grid-cols-2 gap-2">
              {PAST_SEMESTERS.map((sem) => (
                <div
                  key={sem.label}
                  className="p-2.5 rounded-md bg-surface-container border border-outline-variant flex items-center justify-between gap-2"
                >
                  <span className="text-label-md text-on-surface">{sem.label}</span>
                  <span
                    className={`text-label-md tabular-nums ${
                      sem.highlighted ? 'text-accent' : 'text-on-surface'
                    }`}
                  >
                    {sem.sgpa}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
    </>
  );
};
