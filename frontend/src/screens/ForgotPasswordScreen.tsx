import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, KeyRound, Mail, MailCheck, Send } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ForgotPasswordScreen: React.FC = () => {
  const { navigate, showToast, student, requestPasswordReset } = useApp();
  const [email, setEmail] = useState(student.email);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await requestPasswordReset(email);
    if (ok) setSent(true);
  };

  return (
    <>
      {/* Contextual Top Bar */}
      <header className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate('login')}
          className="min-h-[44px] inline-flex items-center gap-1.5 text-label-md text-on-surface-variant hover:text-on-surface transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Sign In</span>
        </button>

        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container border border-outline-variant">
          <KeyRound className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
          <span className="text-label-sm text-on-surface">Recovery</span>
        </div>
      </header>

      {/* Main Recovery Card */}
      <main className="flex-1 flex flex-col justify-center">
        <section
          aria-labelledby="recovery-heading"
          className="p-6 rounded-md bg-surface-container border border-outline-variant shadow-sm flex flex-col gap-4"
        >
          {!sent ? (
            <div className="flex flex-col gap-4">
              <div className="w-12 h-12 rounded-md bg-surface-container-high border border-outline-variant flex items-center justify-center">
                <MailCheck className="w-6 h-6 text-accent" aria-hidden="true" />
              </div>

              <div className="flex flex-col gap-1">
                <h1 id="recovery-heading" className="text-headline-md text-on-surface">
                  Reset Password
                </h1>
                <p className="text-body-sm text-on-surface-variant text-pretty">
                  Enter your campus email address and we will send a secure password reset link.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                  <label htmlFor="recovery-email" className="text-label-md text-on-surface">
                    Campus Email
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-on-surface-variant absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="recovery-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@smartedu.edu.in"
                      required
                      className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[48px] px-4 py-2 rounded-[12px] bg-primary text-on-primary text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-100 hover:bg-primary/90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span>Send Reset Link</span>
                  <Send className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            </div>
          ) : (
            <div className="flex flex-col gap-4 text-center items-center">
              <div className="w-14 h-14 rounded-full bg-success-container text-on-success-container flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
              </div>

              <div className="flex flex-col gap-1">
                <h1 id="recovery-heading" className="text-headline-md text-on-surface">
                  Check Your Inbox
                </h1>
                <p className="text-body-sm text-on-surface-variant text-pretty">
                  We sent a reset link to{' '}
                  <span className="text-on-surface font-medium">{email || student.email}</span>. It
                  expires in 15 minutes.
                </p>
              </div>

              <button
                type="button"
                onClick={() => navigate('login')}
                className="w-full min-h-[48px] px-4 py-2 rounded-[12px] bg-primary text-on-primary text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-100 hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span>Return to Sign In</span>
              </button>

              <button
                type="button"
                onClick={() => showToast('Reset link resent to campus email')}
                className="text-label-sm text-accent hover:text-on-accent-container transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
              >
                Resend Reset Link
              </button>
            </div>
          )}

          {/* Alternative Biometric Link */}
          <div className="pt-2 border-t border-outline-variant flex items-center justify-between gap-2">
            <span className="text-body-sm text-on-surface-variant">Have biometrics enabled?</span>
            <button
              type="button"
              onClick={() => navigate('biometric', { biometricMethod: 'face' })}
              className="text-label-sm text-accent hover:text-on-accent-container transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
            >
              Use Face ID / Print
            </button>
          </div>
        </section>
      </main>

      {/* Footer Help Link */}
      <footer className="text-center pb-2">
        <p className="text-body-sm text-on-surface-variant">
          Still locked out?{' '}
          <button
            type="button"
            onClick={() => showToast('Campus IT Desk: it-support@smartedu.edu.in')}
            className="text-label-sm text-accent hover:text-on-accent-container transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
          >
            Contact IT Desk
          </button>
        </p>
      </footer>
    </>
  );
};
