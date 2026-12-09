import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Fingerprint, Lock, Mail, ScanFace, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useApp } from '../context/AppContext';

export const StudentLoginScreen: React.FC = () => {
  const { navigate, login, loginDemoStudent, loginDemoTeacher, loginDemoAdmin } = useApp();
  const [email, setEmail] = useState('student1@smartedu.edu');
  const [password, setPassword] = useState('SmartEdu@123');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await login(email, password);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (role: 'student' | 'teacher' | 'admin') => {
    if (submitting) return;
    setSubmitting(true);
    try {
      if (role === 'teacher') {
        await loginDemoTeacher();
      } else if (role === 'admin') {
        await loginDemoAdmin();
      } else {
        await loginDemoStudent();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* Brand Header */}
      <header className="pt-4 flex flex-col items-center gap-2 text-center">
        <BrandLogo size="lg" />
        <div className="flex flex-col gap-1">
          <span className="text-headline-md tracking-tight text-on-surface">SMARTEDU</span>
          <span className="text-body-sm text-on-surface-variant">
            Smart College Education Platform
          </span>
        </div>
      </header>

      {/* Centered Sign-In Card */}
      <main className="flex-1 flex flex-col justify-center">
        <section
          aria-labelledby="login-heading"
          className="p-6 rounded-md bg-surface-container border border-outline-variant shadow-sm flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1">
            <h1 id="login-heading" className="text-headline-md text-on-surface">
              Welcome back
            </h1>
            <p className="text-body-sm text-on-surface-variant text-pretty">
              Sign in with your campus credentials to continue.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {/* Campus Email */}
            <div className="flex flex-col gap-1">
              <label htmlFor="campus-email" className="text-label-md text-on-surface">
                Campus Email or Roll No.
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-on-surface-variant absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="campus-email"
                  type="text"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@smartedu.edu.in"
                  required
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
                />
              </div>
            </div>

            {/* Password with Reveal Toggle */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="campus-password" className="text-label-md text-on-surface">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => navigate('forgot-password')}
                  className="text-label-sm text-accent hover:text-on-accent-container transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-on-surface-variant absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="campus-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  className="w-full min-h-[44px] pl-10 pr-12 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-sm text-on-surface-variant hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {/* Primary Sign In */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] px-4 py-2 rounded-[12px] bg-primary text-on-primary text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-100 hover:bg-primary/90 active:scale-[0.98] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>

          {/* Divider */}
          <div className="flex items-center gap-2">
            <div className="h-px flex-1 bg-outline-variant" />
            <span className="text-body-sm text-on-surface-variant">or</span>
            <div className="h-px flex-1 bg-outline-variant" />
          </div>

          {/* Quick Role Demo Access (Student / Teacher / Admin) */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleDemoLogin('student')}
              className="min-h-[42px] px-2 py-2 rounded-[12px] bg-surface-container-high border border-outline-variant text-on-surface text-label-sm inline-flex items-center justify-center gap-1 transition-colors duration-100 hover:bg-surface-container-highest disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
              <span>Student</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleDemoLogin('teacher')}
              className="min-h-[42px] px-2 py-2 rounded-[12px] bg-surface-container-high border border-outline-variant text-on-surface text-label-sm inline-flex items-center justify-center gap-1 transition-colors duration-100 hover:bg-surface-container-highest disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
              <span>Teacher</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleDemoLogin('admin')}
              className="min-h-[42px] px-2 py-2 rounded-[12px] bg-surface-container-high border border-outline-variant text-on-surface text-label-sm inline-flex items-center justify-center gap-1 transition-colors duration-100 hover:bg-surface-container-highest disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-success shrink-0" aria-hidden="true" />
              <span>Admin</span>
            </button>
          </div>

          {/* Biometric Verification Options */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => navigate('biometric', { biometricMethod: 'face' })}
              className="min-h-[44px] px-2 py-2 rounded-[12px] bg-surface-container-high border border-outline-variant text-on-surface text-label-md inline-flex items-center justify-center gap-1.5 transition-colors duration-100 hover:bg-surface-container-highest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ScanFace className="w-4 h-4 text-accent" aria-hidden="true" />
              <span>Face ID</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('biometric', { biometricMethod: 'fingerprint' })}
              className="min-h-[44px] px-2 py-2 rounded-[12px] bg-surface-container-high border border-outline-variant text-on-surface text-label-md inline-flex items-center justify-center gap-1.5 transition-colors duration-100 hover:bg-surface-container-highest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Fingerprint className="w-4 h-4 text-accent" aria-hidden="true" />
              <span>Fingerprint</span>
            </button>
          </div>
        </section>
      </main>

      {/* Footer Sign Up Link */}
      <footer className="text-center pb-2">
        <p className="text-body-sm text-on-surface-variant">
          New to SmartEdu?{' '}
          <button
            type="button"
            onClick={() => navigate('signup')}
            className="text-label-sm text-accent hover:text-on-accent-container transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
          >
            Create an Account
          </button>
        </p>
      </footer>
    </>
  );
};
