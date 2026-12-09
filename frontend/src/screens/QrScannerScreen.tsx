import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CameraOff,
  Check,
  Fingerprint,
  MapPin,
  QrCode,
  ScanLine,
  Wifi,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/smarteduApi';
import { AttendanceVerifyResult } from '../types';

export const QrScannerScreen: React.FC = () => {
  const {
    navigate,
    showToast,
    qrVerified,
    markQrAttendance,
    overallAttendance,
    activeSession,
    activeDevice,
  } = useApp();

  const [flashOn, setFlashOn] = useState(false);
  const [sessionCode, setSessionCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<AttendanceVerifyResult | null>(null);

  // Live GPS + IP context
  const [gpsLocation, setGpsLocation] = useState<{
    lat: number;
    lng: number;
    accuracyMeters?: number;
  } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'locating' | 'ready' | 'denied'>('idle');
  const [networkInfo, setNetworkInfo] = useState<{ observedIp: string; ipAllowed: boolean } | null>(
    null,
  );
  const [useBiometricCheck, setUseBiometricCheck] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const scanLockRef = useRef<boolean>(false);

  useEffect(() => {
    if (activeSession?.policy?.requirePrimaryDevice && activeDevice) {
      setUseBiometricCheck(true);
    }
  }, [activeDevice, activeSession]);

  // Load observed campus IP status
  useEffect(() => {
    if (activeSession?.networkStatus) {
      setNetworkInfo(activeSession.networkStatus);
      return;
    }
    void apiRequest<{ observedIp: string; ipMatchesDefaultCampus: boolean }>(
      '/api/v1/attendance/network-context',
    )
      .then((ctx) =>
        setNetworkInfo({ observedIp: ctx.observedIp, ipAllowed: ctx.ipMatchesDefaultCampus }),
      )
      .catch(() => undefined);
  }, [activeSession]);

  const captureGps = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsStatus('denied');
      return;
    }
    setGpsStatus('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyMeters: Math.round(pos.coords.accuracy),
        });
        setGpsStatus('ready');
      },
      () => {
        setGpsStatus('denied');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }, []);

  useEffect(() => {
    captureGps();
  }, [captureGps]);

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const submitVerification = useCallback(
    async (codeOrToken?: string) => {
      if (submitting) return;
      setSubmitting(true);
      try {
        const res = await markQrAttendance(codeOrToken, {
          location: gpsLocation ?? undefined,
          usePasskey: useBiometricCheck,
        });
        setLastResult(res);
        if (res.ok) {
          stopCamera();
          setSessionCode('');
        }
      } finally {
        setSubmitting(false);
        scanLockRef.current = false;
      }
    },
    [gpsLocation, markQrAttendance, stopCamera, submitting, useBiometricCheck],
  );

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      window.requestAnimationFrame(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        void video.play().catch(() => undefined);

        const scanFrame = () => {
          const v = videoRef.current;
          const c = canvasRef.current;
          if (!v || !c || !streamRef.current) return;

          if (v.readyState === v.HAVE_ENOUGH_DATA && !scanLockRef.current) {
            c.width = v.videoWidth;
            c.height = v.videoHeight;
            const ctx = c.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0, c.width, c.height);
              const imageData = ctx.getImageData(0, 0, c.width, c.height);
              const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: 'dontInvert',
              });
              if (decoded?.data) {
                scanLockRef.current = true;
                showToast('QR Code detected — verifying...');
                void submitVerification(decoded.data);
                return;
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanFrame);
        };
        rafRef.current = requestAnimationFrame(scanFrame);
      });
    } catch {
      setCameraError('Camera permission denied or no camera available. Use the 6-digit code below.');
      stopCamera();
    }
  };

  const handleToggleFlash = () => {
    const next = !flashOn;
    setFlashOn(next);
    showToast(next ? 'Viewfinder light boost on' : 'Viewfinder light boost off');
  };

  const handleManualVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = sessionCode.trim();
    if (val.length < 6) {
      showToast('Enter the 6-digit session code or paste a scanned QR token');
      return;
    }
    await submitVerification(val);
  };

  const sessionStartLabel = activeSession
    ? new Date(activeSession.startedAt).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Idle';

  return (
    <>
      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

      {/* Task Flow Header */}
      <header className="px-4 lg:px-8 pt-4 lg:pt-6 pb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              stopCamera();
              navigate('home');
            }}
            aria-label="Back to Home Dashboard"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container border border-outline-variant text-on-surface transition-colors duration-100 hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <div className="flex flex-col">
            <h1 className="text-headline-md text-on-surface">Scan Attendance</h1>
            <p className="text-body-sm text-on-surface-variant">
              Camera QR · Biometrics · GPS · Campus IP
            </p>
          </div>
        </div>

        <button
          type="button"
          aria-label="Toggle Light Boost"
          aria-pressed={flashOn}
          onClick={handleToggleFlash}
          className={`inline-flex items-center justify-center w-11 h-11 rounded-full border border-outline-variant transition-colors duration-100 hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
            flashOn ? 'bg-primary-container text-accent' : 'bg-surface-container text-on-surface'
          }`}
        >
          <Zap className="w-5 h-5" aria-hidden="true" />
        </button>
      </header>

      {/* Main Content */}
      <main className="px-4 lg:px-8 pt-2 pb-6 flex flex-col gap-4 max-w-xl mx-auto w-full">
        {/* 1. Active Session Context Card */}
        <section aria-labelledby="session-heading">
          <article className="p-4 rounded-md bg-surface-container border border-outline-variant flex items-center justify-between gap-2">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-label-sm text-on-primary-container uppercase">
                {activeSession ? `Active Session · ${activeSession.subjectCode}` : 'No Live Session'}
              </span>
              <h2 id="session-heading" className="text-label-lg text-on-surface">
                {activeSession ? activeSession.subjectName : 'Waiting for Faculty QR'}
              </h2>
              <p className="text-body-sm text-on-surface-variant tabular-nums">
                {activeSession
                  ? `Room ${activeSession.room} · ${activeSession.teacherName}${
                      activeSession.demoSessionCode ? ` · Code: ${activeSession.demoSessionCode}` : ''
                    }`
                  : 'Ask your teacher to open a QR session for your class'}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-accent-container text-on-accent-container text-label-sm tabular-nums shrink-0">
              {sessionStartLabel}
            </span>
          </article>
        </section>

        {/* 1b. Live SmartEdu Verify Security Signals (Biometrics, Geo-Fence, IP Lock) */}
        <section aria-label="Verification security checks" className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              if (!activeDevice) {
                navigate('profile');
                showToast('Enroll Face ID or Fingerprint in Profile Settings');
              } else {
                setUseBiometricCheck((prev) => !prev);
              }
            }}
            className={`p-2.5 rounded-sm border text-left flex flex-col gap-1 transition-colors ${
              activeDevice && useBiometricCheck
                ? 'bg-success-container border-success text-on-success-container'
                : 'bg-surface-container border-outline-variant text-on-surface'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <Fingerprint className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
              <span className="text-label-sm truncate">Biometric</span>
            </div>
            <span className="text-body-sm opacity-90 truncate">
              {activeDevice
                ? useBiometricCheck
                  ? 'Passkey On'
                  : 'Enrolled'
                : 'Not Enrolled'}
            </span>
          </button>

          <button
            type="button"
            onClick={captureGps}
            className={`p-2.5 rounded-sm border text-left flex flex-col gap-1 transition-colors ${
              gpsStatus === 'ready'
                ? 'bg-success-container border-success text-on-success-container'
                : 'bg-surface-container border-outline-variant text-on-surface'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
              <span className="text-label-sm truncate">Geo-Fence</span>
            </div>
            <span className="text-body-sm opacity-90 truncate tabular-nums">
              {gpsStatus === 'ready'
                ? `±${gpsLocation?.accuracyMeters ?? 0}m GPS`
                : gpsStatus === 'locating'
                  ? 'Locating...'
                  : 'Tap to Allow'}
            </span>
          </button>

          <div
            className={`p-2.5 rounded-sm border flex flex-col gap-1 ${
              networkInfo?.ipAllowed
                ? 'bg-success-container border-success text-on-success-container'
                : 'bg-surface-container border-outline-variant text-on-surface'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <Wifi className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
              <span className="text-label-sm truncate">IP Lock</span>
            </div>
            <span className="text-body-sm opacity-90 truncate tabular-nums">
              {networkInfo
                ? networkInfo.ipAllowed
                  ? `OK (${networkInfo.observedIp})`
                  : networkInfo.observedIp
                : 'Checking...'}
            </span>
          </div>
        </section>

        {/* 2. Live Camera QR Viewfinder */}
        <section aria-label="QR Code Viewfinder">
          <div className="p-4 rounded-lg bg-surface-container border border-outline-variant shadow-sm flex flex-col items-center gap-4">
            <div
              className={`relative w-full aspect-square max-w-[272px] rounded-md border border-outline-variant flex items-center justify-center overflow-hidden transition-colors duration-200 ${
                flashOn ? 'bg-surface-container-high' : 'bg-surface'
              }`}
            >
              {/* Live Video Feed */}
              {cameraActive && !qrVerified && (
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  className="absolute inset-0 w-full h-full object-cover"
                />
              )}

              {/* Corner Brackets */}
              <div className="absolute top-4 left-4 w-8 h-8 border-t-4 border-l-4 border-accent rounded-tl-sm z-10 pointer-events-none" />
              <div className="absolute top-4 right-4 w-8 h-8 border-t-4 border-r-4 border-accent rounded-tr-sm z-10 pointer-events-none" />
              <div className="absolute bottom-4 left-4 w-8 h-8 border-b-4 border-l-4 border-accent rounded-bl-sm z-10 pointer-events-none" />
              <div className="absolute bottom-4 right-4 w-8 h-8 border-b-4 border-r-4 border-accent rounded-br-sm z-10 pointer-events-none" />

              {!qrVerified ? (
                !cameraActive ? (
                  <div className="flex flex-col items-center gap-2 text-center px-4">
                    <div className="w-16 h-16 rounded-md border border-on-surface/25 bg-on-surface/10 flex items-center justify-center text-on-surface">
                      <QrCode className="w-8 h-8" aria-hidden="true" />
                    </div>
                    <span className="text-body-sm text-on-surface">
                      Start camera to scan classroom QR
                    </span>
                    {cameraError && (
                      <span className="text-label-sm text-warning">{cameraError}</span>
                    )}
                  </div>
                ) : (
                  <span className="absolute bottom-3 px-2.5 py-1 rounded-full bg-black/65 text-white text-label-sm z-10">
                    Scanning live camera...
                  </span>
                )
              ) : (
                <div className="flex flex-col items-center gap-2 text-center px-4">
                  <div
                    className={`w-16 h-16 rounded-full flex items-center justify-center ${
                      lastResult?.outcome === 'PENDING_REVIEW'
                        ? 'bg-warning text-on-warning'
                        : 'bg-success text-on-success'
                    }`}
                  >
                    {lastResult?.outcome === 'PENDING_REVIEW' ? (
                      <AlertTriangle className="w-8 h-8" aria-hidden="true" />
                    ) : (
                      <Check className="w-8 h-8" aria-hidden="true" />
                    )}
                  </div>
                  <span className="text-label-lg text-on-surface">
                    {lastResult?.outcome === 'PENDING_REVIEW'
                      ? 'Pending Teacher Review'
                      : 'Attendance Marked'}
                  </span>
                  <span className="text-body-sm text-on-surface-variant">
                    {lastResult?.reason ?? 'Verified by server'}
                  </span>
                </div>
              )}
            </div>

            {/* Camera Toggle + Quick Verify Buttons */}
            <div className="w-full flex flex-col sm:flex-row gap-2">
              {!qrVerified && (
                <button
                  type="button"
                  onClick={cameraActive ? stopCamera : () => void startCamera()}
                  className="flex-1 min-h-[48px] px-4 py-2 rounded-[12px] bg-surface-container-high border border-outline-variant text-on-surface text-label-md inline-flex items-center justify-center gap-2 hover:bg-surface-container-highest"
                >
                  {cameraActive ? (
                    <>
                      <CameraOff className="w-4 h-4 text-accent" aria-hidden="true" />
                      <span>Stop Camera</span>
                    </>
                  ) : (
                    <>
                      <Camera className="w-4 h-4 text-accent" aria-hidden="true" />
                      <span>Open Camera</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                disabled={qrVerified || submitting || !activeSession}
                onClick={() => void submitVerification()}
                className={`flex-1 min-h-[48px] px-4 py-2 rounded-[12px] text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  qrVerified
                    ? 'bg-success-container text-on-success-container cursor-default'
                    : 'bg-primary text-on-primary hover:bg-primary/90 active:scale-[0.98] disabled:opacity-60'
                }`}
              >
                {qrVerified ? (
                  <Check className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <ScanLine className="w-5 h-5" aria-hidden="true" />
                )}
                <span>
                  {qrVerified
                    ? `Recorded (${overallAttendance.attended} / ${overallAttendance.total})`
                    : submitting
                      ? 'Verifying...'
                      : 'Verify Active Session'}
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* 3. Manual Session Code or QR Token Fallback */}
        <section aria-labelledby="manual-code-heading">
          <article className="p-4 rounded-md bg-surface-container border border-outline-variant flex flex-col gap-2">
            <div className="flex flex-col gap-1">
              <h2 id="manual-code-heading" className="text-label-lg text-on-surface">
                Enter 6-Digit Code or QR Token
              </h2>
              <p className="text-body-sm text-on-surface-variant">
                Use the 6-digit code displayed below the faculty QR if your camera is unavailable.
              </p>
            </div>

            <form onSubmit={handleManualVerify} className="flex items-center gap-2">
              <label htmlFor="session-code" className="sr-only">
                6-digit session code or QR token
              </label>
              <input
                id="session-code"
                type="text"
                value={sessionCode}
                onChange={(e) => setSessionCode(e.target.value)}
                placeholder="e.g. 482910 or pasted QR token"
                className="flex-1 min-h-[44px] px-4 py-2 rounded-[12px] bg-surface-container-high border border-outline-variant text-label-lg text-on-surface placeholder:text-on-surface-variant tabular-nums focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
              />
              <button
                type="submit"
                disabled={qrVerified || submitting}
                className="min-h-[44px] px-4 py-2 rounded-[12px] bg-primary text-on-primary text-label-md transition-colors duration-100 hover:bg-primary/90 active:scale-95 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent shrink-0"
              >
                {submitting ? '...' : 'Verify'}
              </button>
            </form>
          </article>
        </section>
      </main>
    </>
  );
};
