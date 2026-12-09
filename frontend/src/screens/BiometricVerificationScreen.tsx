import React, { useEffect, useState } from 'react';
import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import { ArrowLeft, Fingerprint, Lock, Mail, ScanFace, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BiometricMethod } from '../types';

export const BiometricVerificationScreen: React.FC = () => {
  const {
    biometricMethod,
    setBiometricMethod,
    navigate,
    student,
    isAuthenticated,
    activeDevice,
    loginWithBiometricPasskey,
  } = useApp();

  const [identifier, setIdentifier] = useState(student.email || 'student1@smartedu.edu');
  const [status, setStatus] = useState<'idle' | 'scanning' | 'verified'>('idle');
  const webAuthnSupported = browserSupportsWebAuthn();

  useEffect(() => {
    setStatus('idle');
  }, [biometricMethod]);

  const handleMethodSwitch = (method: BiometricMethod) => {
    if (status === 'scanning') return;
    setBiometricMethod(method);
    setStatus('idle');
  };

  const runVerification = async () => {
    if (status !== 'idle') return;
    setStatus('scanning');
    const ok = await loginWithBiometricPasskey(identifier, biometricMethod);
    setStatus(ok ? 'verified' : 'idle');
  };

  const isFace = biometricMethod === 'face';
  const badgeText =
    status === 'scanning'
      ? isFace
        ? 'Prompting Face / Hello...'
        : 'Prompting Fingerprint...'
      : status === 'verified'
        ? isFace
          ? 'Face ID Verified'
          : 'Fingerprint Verified'
        : isAuthenticated && !activeDevice
          ? 'Enroll Passkey'
          : isFace
            ? 'WebAuthn Ready'
            : 'Sensor Ready';

  return (
    <>
      <header className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate(isAuthenticated ? 'profile' : 'login')}
          className="min-h-[44px] inline-flex items-center gap-1.5 text-label-md text-on-surface-variant hover:text-on-surface transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{isAuthenticated ? 'Back to Profile' : 'Back to Sign In'}</span>
        </button>

        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container border border-outline-variant">
          <ShieldCheck className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
          <span className="text-label-sm text-on-surface">WebAuthn Passkey</span>
        </div>
      </header>

      <main className="flex-1 flex flex-col justify-center">
        <section
          aria-labelledby="biometric-heading"
          className="p-6 rounded-md bg-surface-container border border-outline-variant shadow-sm flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1 text-center">
            <h1 id="biometric-heading" className="text-headline-md text-on-surface">
              Biometric Verification
            </h1>
            <p className="text-body-sm text-on-surface-variant text-pretty">
              {isAuthenticated
                ? activeDevice
                  ? `Verify enrolled passkey (${activeDevice.deviceName}) for ${student.name}.`
                  : `Enroll Face ID, Fingerprint, or Windows Hello for ${student.name}.`
                : 'Sign in using your device-local Face ID, Fingerprint, or Windows Hello passkey.'}
            </p>
          </div>

          {!isAuthenticated && (
            <div className="flex flex-col gap-1">
              <label htmlFor="bio-identifier" className="text-label-md text-on-surface">
                Campus Email or Roll ID
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="bio-identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="student1@smartedu.edu"
                  className="w-full min-h-[44px] pl-10 pr-3 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
            </div>
          )}

          {/* Method Switcher */}
          <div
            role="tablist"
            aria-label="Biometric verification method"
            className="grid grid-cols-2 gap-1 p-1 rounded-sm bg-surface-container-high border border-outline-variant"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isFace}
              onClick={() => handleMethodSwitch('face')}
              className={`min-h-[40px] px-2 py-1 rounded-sm text-label-md inline-flex items-center justify-center gap-1.5 transition-colors duration-100 ${
                isFace
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <ScanFace className="w-4 h-4" aria-hidden="true" />
              <span>Face ID</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isFace}
              onClick={() => handleMethodSwitch('fingerprint')}
              className={`min-h-[40px] px-2 py-1 rounded-sm text-label-md inline-flex items-center justify-center gap-1.5 transition-colors duration-100 ${
                !isFace
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Fingerprint className="w-4 h-4" aria-hidden="true" />
              <span>Fingerprint</span>
            </button>
          </div>

          <div role="tabpanel" className="flex flex-col items-center gap-4 pt-1">
            <div
              className={`w-36 h-36 ${
                isFace ? 'rounded-md' : 'rounded-full'
              } bg-surface-container-high border-2 ${
                status === 'verified' ? 'border-success' : 'border-accent'
              } flex flex-col items-center justify-center gap-2 relative transition-colors duration-200`}
            >
              {isFace ? (
                <ScanFace
                  className={`w-16 h-16 ${
                    status === 'verified' ? 'text-success' : 'text-accent'
                  }`}
                  aria-hidden="true"
                />
              ) : (
                <Fingerprint
                  className={`w-16 h-16 ${
                    status === 'verified' ? 'text-success' : 'text-accent'
                  }`}
                  aria-hidden="true"
                />
              )}
              <span
                className={`px-2.5 py-0.5 rounded-full text-label-sm ${
                  status === 'verified'
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-accent-container text-on-accent-container'
                }`}
              >
                {badgeText}
              </span>
            </div>

            <div className="flex flex-col gap-1 text-center max-w-prose">
              <h2 className="text-title-md text-on-surface">
                {isFace ? 'Face ID / Windows Hello' : 'Device Fingerprint Passkey'}
              </h2>
              <p className="text-body-sm text-on-surface-variant text-pretty">
                {webAuthnSupported
                  ? 'Uses your device platform authenticator via cryptographic WebAuthn. SmartEdu only stores your public key.'
                  : 'WebAuthn is not supported in this browser. Use campus password login instead.'}
              </p>
            </div>

            <button
              type="button"
              disabled={status !== 'idle' || !webAuthnSupported}
              onClick={() => void runVerification()}
              className="w-full min-h-[48px] px-4 py-2 rounded-[12px] bg-primary text-on-primary text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-100 hover:bg-primary/90 active:scale-[0.98] disabled:opacity-60"
            >
              {isFace ? (
                <ScanFace className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Fingerprint className="w-4 h-4" aria-hidden="true" />
              )}
              <span>
                {isAuthenticated && !activeDevice
                  ? isFace
                    ? 'Enroll Face ID Passkey'
                    : 'Enroll Fingerprint Passkey'
                  : isFace
                    ? 'Verify with Face ID'
                    : 'Verify with Fingerprint'}
              </span>
            </button>
          </div>

          <div className="pt-2 border-t border-outline-variant flex items-center justify-between gap-2">
            <span className="text-body-sm text-on-surface-variant">
              Device sensor unavailable?
            </span>
            <button
              type="button"
              onClick={() => navigate('login')}
              className="text-label-sm text-accent hover:text-on-accent-container transition-colors duration-100"
            >
              Use Password
            </button>
          </div>
        </section>
      </main>

      <footer className="text-center pb-2">
        <p className="text-body-sm text-on-surface-variant inline-flex items-center justify-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
          <span>Raw biometrics never leave your device — cryptographic passkey only</span>
        </p>
      </footer>
    </>
  );
};
