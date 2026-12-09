import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/smarteduApi';
import { UserRole } from '../types';

interface RegistrationOptions {
  departments: Array<{ id: string; code: string; name: string }>;
  classGroups: Array<{
    id: string;
    name: string;
    semesterNumber: number;
    courseName: string;
    departmentId: string;
  }>;
}

export const SignUpScreen: React.FC = () => {
  const { navigate, registerAccount } = useApp();

  const [role, setRole] = useState<UserRole>('STUDENT');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [rollOrEmployeeId, setRollOrEmployeeId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [departmentId, setDepartmentId] = useState('');
  const [classGroupId, setClassGroupId] = useState('');
  const [options, setOptions] = useState<RegistrationOptions | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    void apiRequest<RegistrationOptions>('/api/v1/auth/registration-options')
      .then((data) => {
        setOptions(data);
        if (data.departments[0]) setDepartmentId(data.departments[0].id);
        if (data.classGroups[0]) setClassGroupId(data.classGroups[0].id);
      })
      .catch(() => undefined);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await registerAccount({
        fullName: fullName.trim(),
        email: email.trim(),
        rollOrEmployeeId: rollOrEmployeeId.trim(),
        password,
        role,
        ...(departmentId ? { departmentId } : {}),
        ...(role === 'STUDENT' && classGroupId ? { classGroupId } : {}),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <header className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate('login')}
          className="min-h-[44px] inline-flex items-center gap-1.5 text-label-md text-on-surface-variant hover:text-on-surface transition-colors rounded-sm"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Sign In</span>
        </button>
        <div className="inline-flex items-center gap-1.5">
          <BrandLogo size="sm" />
          <span className="text-label-lg text-on-surface">SMARTEDU</span>
        </div>
      </header>

      <main className="flex-1 flex flex-col justify-center">
        <section
          aria-labelledby="signup-heading"
          className="p-6 rounded-md bg-surface-container border border-outline-variant shadow-sm flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1">
            <h1 id="signup-heading" className="text-headline-md text-on-surface">
              Create Campus Account
            </h1>
            <p className="text-body-sm text-on-surface-variant">
              Students are auto-enrolled in their class schedule immediately.
            </p>
          </div>

          {/* Role Selector */}
          <div
            role="tablist"
            aria-label="Account role"
            className="grid grid-cols-3 gap-1 p-1 rounded-sm bg-surface-container-high border border-outline-variant"
          >
            {(['STUDENT', 'TEACHER', 'ADMIN'] as UserRole[]).map((r) => (
              <button
                key={r}
                type="button"
                role="tab"
                aria-selected={role === r}
                onClick={() => setRole(r)}
                className={`min-h-[38px] rounded-sm text-label-md transition-colors ${
                  role === r
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {r === 'STUDENT' ? 'Student' : r === 'TEACHER' ? 'Teacher' : 'Admin'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="signup-name" className="text-label-md text-on-surface">
                Full Name
              </label>
              <div className="relative">
                <User
                  className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="signup-name"
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Riya Sharma"
                  className="w-full min-h-[44px] pl-10 pr-3 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="signup-email" className="text-label-md text-on-surface">
                Campus Email
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="signup-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="riya.sharma@smartedu.edu"
                  className="w-full min-h-[44px] pl-10 pr-3 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="signup-id" className="text-label-md text-on-surface">
                {role === 'STUDENT' ? 'Roll Number' : role === 'TEACHER' ? 'Faculty ID' : 'Admin ID'}
              </label>
              <div className="relative">
                <BadgeCheck
                  className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="signup-id"
                  type="text"
                  required
                  minLength={3}
                  value={rollOrEmployeeId}
                  onChange={(e) => setRollOrEmployeeId(e.target.value)}
                  placeholder={role === 'STUDENT' ? 'e.g. CSE2024099' : role === 'TEACHER' ? 'e.g. TCH010' : 'e.g. ADM002'}
                  className="w-full min-h-[44px] pl-10 pr-3 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
            </div>

            {options && options.departments.length > 0 && (
              <div className="grid grid-cols-1 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="signup-dept" className="text-label-md text-on-surface">
                    Department
                  </label>
                  <div className="relative">
                    <Building2
                      className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <select
                      id="signup-dept"
                      value={departmentId}
                      onChange={(e) => setDepartmentId(e.target.value)}
                      className="w-full min-h-[44px] pl-10 pr-3 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-accent"
                    >
                      {options.departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.code} — {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {role === 'STUDENT' && options.classGroups.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <label htmlFor="signup-group" className="text-label-md text-on-surface">
                      Class Group &amp; Semester
                    </label>
                    <select
                      id="signup-group"
                      value={classGroupId}
                      onChange={(e) => setClassGroupId(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-accent"
                    >
                      {options.classGroups.map((cg) => (
                        <option key={cg.id} value={cg.id}>
                          {cg.name} · Sem {cg.semesterNumber} ({cg.courseName})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col gap-1">
              <label htmlFor="signup-password" className="text-label-md text-on-surface">
                Password
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="signup-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full min-h-[44px] pl-10 pr-12 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-accent"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-sm text-on-surface-variant hover:text-on-surface"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] px-4 py-2 rounded-[12px] bg-primary text-on-primary text-label-lg inline-flex items-center justify-center gap-2 transition-colors hover:bg-primary/90 active:scale-[0.98] disabled:opacity-60"
            >
              <span>{submitting ? 'Creating Account...' : 'Create Account'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      </main>

      <footer className="text-center pb-2">
        <p className="text-body-sm text-on-surface-variant">
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => navigate('login')}
            className="text-label-sm text-accent hover:text-on-accent-container"
          >
            Sign In
          </button>
        </p>
      </footer>
    </>
  );
};
