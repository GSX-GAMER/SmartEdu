import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Fingerprint,
  MapPin,
  QrCode,
  RefreshCw,
  ShieldCheck,
  StopCircle,
  Wifi,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest, SmartEduApiError } from '../lib/smarteduApi';

interface QrChallenge {
  qrToken: string;
  qrCodeDataUrl: string;
  issuedAt: string;
  expiresAt: string;
  ttlSeconds: number;
}

interface LiveSession {
  id: string;
  offeringId: string;
  status: string;
  shortCode: string | null;
  startedAt: string;
  qrTtlSeconds: number;
  subject: { code: string; name: string };
  classGroup: { name: string };
  policy?: {
    requirePrimaryDevice?: boolean;
    enableGeoSignals?: boolean;
    enableIpLock?: boolean;
    campusRadiusMeters?: number;
  };
}

interface RosterRow {
  student: { id: string; fullName: string; rollOrEmployeeId: string; email: string };
  recordId: string | null;
  status: string;
  markedAt: string | null;
  verificationMethod: string | null;
  decisionReason: string | null;
  riskFlags: string[];
  signals: {
    observedIp?: string;
    ipMatched?: boolean;
    distanceFromCampusMeters?: number;
    passkeyVerified?: boolean;
  } | null;
  correctionReason: string | null;
}

interface RosterResponse {
  session: LiveSession;
  counts: {
    totalEnrolled: number;
    present: number;
    late: number;
    pendingReview: number;
    absent: number;
    notMarkedYet: number;
  };
  roster: RosterRow[];
}

export const TeacherAttendanceScreen: React.FC = () => {
  const { navigate, showToast, teacherOfferings } = useApp();

  const [selectedOfferingId, setSelectedOfferingId] = useState<string>(
    teacherOfferings[0]?.id ?? '',
  );
  const [qrTtlSeconds, setQrTtlSeconds] = useState<number>(30);
  const [requirePrimaryDevice, setRequirePrimaryDevice] = useState<boolean>(false);
  const [enableGeoSignals, setEnableGeoSignals] = useState<boolean>(true);
  const [enableIpLock, setEnableIpLock] = useState<boolean>(true);

  const [campusLat, setCampusLat] = useState<string>('28.6139');
  const [campusLng, setCampusLng] = useState<string>('77.2090');
  const [campusRadiusMeters, setCampusRadiusMeters] = useState<number>(500);
  const [observedIp, setObservedIp] = useState<string>('');
  const [allowedIpsInput, setAllowedIpsInput] = useState<string>('');

  const [activeSession, setActiveSession] = useState<LiveSession | null>(null);
  const [recentSessions, setRecentSessions] = useState<LiveSession[]>([]);
  const [qr, setQr] = useState<QrChallenge | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(30);
  const [rosterData, setRosterData] = useState<RosterResponse | null>(null);
  const [busy, setBusy] = useState<boolean>(false);

  const [correctionTarget, setCorrectionTarget] = useState<RosterRow | null>(null);
  const [correctionStatus, setCorrectionStatus] = useState<string>('CORRECTED');
  const [correctionReason, setCorrectionReason] = useState<string>('');

  useEffect(() => {
    if (!selectedOfferingId && teacherOfferings[0]?.id) {
      setSelectedOfferingId(teacherOfferings[0].id);
    }
  }, [selectedOfferingId, teacherOfferings]);

  const fetchRoster = useCallback(async (sessionId: string) => {
    try {
      const data = await apiRequest<RosterResponse>(
        `/api/v1/attendance/sessions/${sessionId}/records`,
      );
      setRosterData(data);
    } catch {
      // ignore transient poll errors
    }
  }, []);

  const refreshQrToken = useCallback(async (sessionId: string) => {
    try {
      const res = await apiRequest<{ qr: QrChallenge }>(
        `/api/v1/attendance/sessions/${sessionId}/qr`,
      );
      setQr(res.qr);
    } catch {
      // ignore if closed
    }
  }, []);

  // Fetch teacher network context & resume any already OPEN session
  useEffect(() => {
    void apiRequest<{
      observedIp: string;
      defaultAllowedIps: string[];
      defaultCampusLocation: { lat: number; lng: number; radiusMeters: number };
    }>('/api/v1/attendance/network-context')
      .then((ctx) => {
        setObservedIp(ctx.observedIp);
        setAllowedIpsInput(ctx.defaultAllowedIps.join(', '));
        setCampusLat(String(ctx.defaultCampusLocation.lat));
        setCampusLng(String(ctx.defaultCampusLocation.lng));
        setCampusRadiusMeters(ctx.defaultCampusLocation.radiusMeters);
      })
      .catch(() => undefined);

    void apiRequest<
      Array<{
        id: string;
        offeringId: string;
        status: string;
        shortCode: string | null;
        startedAt: string;
        qrTtlSeconds: number;
        offering: { subject: { code: string; name: string }; classGroup: { name: string } };
      }>
    >('/api/v1/attendance/sessions')
      .then(async (sessions) => {
        const mapped = sessions.map((s) => ({
          id: s.id,
          offeringId: s.offeringId,
          status: s.status,
          shortCode: s.shortCode,
          startedAt: s.startedAt,
          qrTtlSeconds: s.qrTtlSeconds,
          subject: s.offering.subject,
          classGroup: s.offering.classGroup,
        }));
        setRecentSessions(mapped);
        const openSession = mapped.find((s) => s.status === 'OPEN') ?? mapped[0];
        if (openSession) {
          setActiveSession(openSession);
          if (openSession.status === 'OPEN') {
            await refreshQrToken(openSession.id);
          } else {
            await fetchRoster(openSession.id);
          }
        }
      })
      .catch(() => undefined);
  }, [fetchRoster, refreshQrToken]);

  // Auto-countdown & auto-rotate QR code + live poll roster while session is OPEN
  useEffect(() => {
    if (!activeSession || activeSession.status !== 'OPEN') return;

    void fetchRoster(activeSession.id);

    const rosterTimer = window.setInterval(() => {
      void fetchRoster(activeSession.id);
    }, 4000);

    const tickTimer = window.setInterval(() => {
      if (!qr) return;
      const remaining = Math.max(
        0,
        Math.ceil((new Date(qr.expiresAt).getTime() - Date.now()) / 1000),
      );
      setSecondsLeft(remaining);
      if (remaining <= 2) {
        void refreshQrToken(activeSession.id);
      }
    }, 1000);

    return () => {
      window.clearInterval(rosterTimer);
      window.clearInterval(tickTimer);
    };
  }, [activeSession, fetchRoster, qr, refreshQrToken]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      showToast('Browser geolocation is unavailable');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCampusLat(pos.coords.latitude.toFixed(6));
        setCampusLng(pos.coords.longitude.toFixed(6));
        showToast('Classroom GPS coordinates captured');
      },
      () => showToast('Location permission denied — using default campus coordinates'),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleLockToCurrentIp = () => {
    if (!observedIp) return;
    setAllowedIpsInput(observedIp);
    setEnableIpLock(true);
    showToast(`IP Lock set to ${observedIp}`);
  };

  const handleStartSession = async () => {
    if (!selectedOfferingId) {
      showToast('Select a class offering first');
      return;
    }
    setBusy(true);
    try {
      const allowedIpRanges = allowedIpsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await apiRequest<{ session: LiveSession; qr: QrChallenge }>(
        '/api/v1/attendance/sessions',
        {
          method: 'POST',
          body: JSON.stringify({
            offeringId: selectedOfferingId,
            qrTtlSeconds,
            requirePrimaryDevice,
            enableGeoSignals,
            campusLat: Number(campusLat) || undefined,
            campusLng: Number(campusLng) || undefined,
            campusRadiusMeters,
            enableIpLock,
            ...(allowedIpRanges.length > 0 ? { allowedIpRanges } : {}),
          }),
        },
      );
      setActiveSession(res.session);
      setRecentSessions((prev) => [res.session, ...prev.filter((s) => s.id !== res.session.id)]);
      setQr(res.qr);
      setSecondsLeft(res.qr.ttlSeconds);
      await fetchRoster(res.session.id);
      showToast(`Live QR session started for ${res.session.subject.code}`);
    } catch (err) {
      showToast(err instanceof SmartEduApiError ? err.message : 'Failed to start session');
    } finally {
      setBusy(false);
    }
  };

  const handleCloseSession = async () => {
    if (!activeSession) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ markedAbsentCount: number }>(
        `/api/v1/attendance/sessions/${activeSession.id}/close`,
        { method: 'POST' },
      );
      setActiveSession((prev) => (prev ? { ...prev, status: 'CLOSED' } : null));
      await fetchRoster(activeSession.id);
      showToast(`Session closed (${res.markedAbsentCount} marked absent)`);
    } catch (err) {
      showToast(err instanceof SmartEduApiError ? err.message : 'Could not close session');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctionTarget?.recordId) {
      showToast('Student has no attendance record yet (close session or wait for scan)');
      return;
    }
    try {
      await apiRequest(`/api/v1/attendance/records/${correctionTarget.recordId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: correctionStatus,
          reason: correctionReason.trim(),
        }),
      });
      showToast(`Updated ${correctionTarget.student.fullName} (audited)`);
      setCorrectionTarget(null);
      setCorrectionReason('');
      if (activeSession) await fetchRoster(activeSession.id);
    } catch (err) {
      showToast(err instanceof SmartEduApiError ? err.message : 'Correction failed');
    }
  };

  const statusPillClass = (status: string) => {
    switch (status) {
      case 'PRESENT':
      case 'CORRECTED':
        return 'bg-success-container text-on-success-container';
      case 'LATE':
      case 'PENDING_REVIEW':
        return 'bg-warning-container text-on-warning-container';
      case 'ABSENT':
      case 'REJECTED':
        return 'bg-error-container text-on-error-container';
      default:
        return 'bg-surface-container-high text-on-surface-variant';
    }
  };

  return (
    <>
      <header className="px-4 lg:px-8 pt-4 lg:pt-6 pb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('teacher-dashboard')}
            aria-label="Back to Faculty Dashboard"
            className="w-11 h-11 rounded-full bg-surface-container border border-outline-variant text-on-surface inline-flex items-center justify-center hover:bg-surface-container-high"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <div>
            <h1 className="text-headline-md text-on-surface">SmartEdu Verify · QR Session</h1>
            <p className="text-body-sm text-on-surface-variant">
              Rotating QR · Biometrics · Geofencing · Campus IP Lock
            </p>
          </div>
        </div>
      </header>

      <main className="px-4 lg:px-8 pt-2 pb-8 flex flex-col gap-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Session Controls OR Active Rotating QR */}
          <section className="lg:col-span-5 flex flex-col gap-4">
            {/* Start New Session Configuration */}
            <article className="p-4 rounded-md bg-surface-container border border-outline-variant shadow-sm flex flex-col gap-3">
              <h2 className="text-title-md text-on-surface">Session Policy &amp; Controls</h2>

              <div className="flex flex-col gap-1">
                <label htmlFor="offering-select" className="text-label-md text-on-surface">
                  Class &amp; Subject
                </label>
                <select
                  id="offering-select"
                  value={selectedOfferingId}
                  onChange={(e) => setSelectedOfferingId(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  {teacherOfferings.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.subject.code} — {o.subject.name} ({o.classGroup.name})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="qr-ttl" className="text-label-md text-on-surface">
                  QR Rotation Lifetime
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[15, 30, 60].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setQrTtlSeconds(sec)}
                      className={`min-h-[36px] rounded-sm text-label-md border transition-colors ${
                        qrTtlSeconds === sec
                          ? 'bg-primary text-on-primary border-primary'
                          : 'bg-surface-container-high text-on-surface-variant border-outline-variant'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>

              {/* Verification Policy Toggles */}
              <div className="rounded-sm bg-surface-container-high border border-outline-variant divide-y divide-outline-variant">
                <label className="px-3 py-2.5 flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2 text-label-md text-on-surface">
                    <Fingerprint className="w-4 h-4 text-accent" aria-hidden="true" />
                    Require Biometric Passkey
                  </span>
                  <input
                    type="checkbox"
                    checked={requirePrimaryDevice}
                    onChange={(e) => setRequirePrimaryDevice(e.target.checked)}
                    className="w-4 h-4 accent-primary"
                  />
                </label>

                <div className="px-3 py-2.5 flex flex-col gap-2">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="flex items-center gap-2 text-label-md text-on-surface">
                      <MapPin className="w-4 h-4 text-accent" aria-hidden="true" />
                      Enable Geofencing
                    </span>
                    <input
                      type="checkbox"
                      checked={enableGeoSignals}
                      onChange={(e) => setEnableGeoSignals(e.target.checked)}
                      className="w-4 h-4 accent-primary"
                    />
                  </label>
                  {enableGeoSignals && (
                    <div className="flex flex-col gap-2 pt-1">
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={campusLat}
                          onChange={(e) => setCampusLat(e.target.value)}
                          placeholder="Latitude"
                          className="min-h-[36px] px-2.5 rounded-sm bg-surface-container border border-outline-variant text-body-sm text-on-surface tabular-nums"
                        />
                        <input
                          type="text"
                          value={campusLng}
                          onChange={(e) => setCampusLng(e.target.value)}
                          placeholder="Longitude"
                          className="min-h-[36px] px-2.5 rounded-sm bg-surface-container border border-outline-variant text-body-sm text-on-surface tabular-nums"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-body-sm text-on-surface-variant">
                          Radius: <strong className="text-on-surface">{campusRadiusMeters}m</strong>
                        </span>
                        <button
                          type="button"
                          onClick={handleUseMyLocation}
                          className="text-label-sm text-accent hover:underline"
                        >
                          Use Classroom GPS
                        </button>
                      </div>
                      <input
                        type="range"
                        min={50}
                        max={2000}
                        step={50}
                        value={campusRadiusMeters}
                        onChange={(e) => setCampusRadiusMeters(Number(e.target.value))}
                        className="w-full accent-primary"
                      />
                    </div>
                  )}
                </div>

                <div className="px-3 py-2.5 flex flex-col gap-2">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="flex items-center gap-2 text-label-md text-on-surface">
                      <Wifi className="w-4 h-4 text-accent" aria-hidden="true" />
                      Enable Campus IP Lock
                    </span>
                    <input
                      type="checkbox"
                      checked={enableIpLock}
                      onChange={(e) => setEnableIpLock(e.target.checked)}
                      className="w-4 h-4 accent-primary"
                    />
                  </label>
                  {enableIpLock && (
                    <div className="flex flex-col gap-1.5 pt-1">
                      <div className="flex items-center justify-between gap-2 text-body-sm">
                        <span className="text-on-surface-variant tabular-nums">
                          Your IP: <strong className="text-on-surface">{observedIp || '...'}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={handleLockToCurrentIp}
                          className="text-label-sm text-accent hover:underline"
                        >
                          Lock to My IP
                        </button>
                      </div>
                      <input
                        type="text"
                        value={allowedIpsInput}
                        onChange={(e) => setAllowedIpsInput(e.target.value)}
                        placeholder="e.g. 127.0.0.1, 192.168.1.0/24"
                        className="min-h-[36px] px-2.5 rounded-sm bg-surface-container border border-outline-variant text-body-sm text-on-surface tabular-nums"
                      />
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleStartSession}
                className="w-full min-h-[48px] px-4 py-2 rounded-[12px] bg-primary text-on-primary text-label-lg inline-flex items-center justify-center gap-2 hover:bg-primary/90 disabled:opacity-60"
              >
                <QrCode className="w-5 h-5" aria-hidden="true" />
                <span>{busy ? 'Starting...' : 'Start New QR Session'}</span>
              </button>
            </article>

            {/* Live Rotating QR Card */}
            {activeSession && activeSession.status === 'OPEN' && qr && (
              <article className="p-4 rounded-md bg-surface-container border border-primary shadow-sm flex flex-col items-center gap-3">
                <div className="w-full flex items-center justify-between gap-2">
                  <div>
                    <span className="text-label-sm text-accent">
                      LIVE · {activeSession.subject.code} ({activeSession.classGroup.name})
                    </span>
                    <h3 className="text-title-md text-on-surface">{activeSession.subject.name}</h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-success-container text-on-success-container text-label-sm tabular-nums">
                    {secondsLeft}s
                  </span>
                </div>

                {/* High-contrast white quiet zone for reliable camera scanning */}
                <div className="p-3 rounded-md bg-white border border-outline-variant">
                  <img
                    src={qr.qrCodeDataUrl}
                    alt="SmartEdu Live Rotating Attendance QR Code"
                    className="w-56 h-56 block"
                  />
                </div>

                {/* Countdown Progress Bar */}
                <div className="w-full h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
                  <div
                    className="h-full bg-accent transition-all duration-1000"
                    style={{
                      width: `${Math.min(100, Math.round((secondsLeft / qr.ttlSeconds) * 100))}%`,
                    }}
                  />
                </div>

                <div className="w-full p-3 rounded-sm bg-surface-container-high border border-outline-variant flex items-center justify-between gap-2">
                  <div>
                    <span className="block text-body-sm text-on-surface-variant">
                      6-Digit Fallback Code
                    </span>
                    <span className="text-headline-md text-accent tabular-nums tracking-widest">
                      {activeSession.shortCode ?? '------'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(qr.qrToken);
                        showToast('Signed QR token copied');
                      }}
                      className="min-h-[36px] px-2.5 py-1 rounded-sm bg-surface-container border border-outline-variant text-label-sm text-on-surface inline-flex items-center gap-1 hover:bg-surface-container-highest"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy QR</span>
                    </button>
                    <button
                      type="button"
                      aria-label="Rotate QR now"
                      onClick={() => void refreshQrToken(activeSession.id)}
                      className="w-9 h-9 rounded-sm bg-surface-container border border-outline-variant text-accent inline-flex items-center justify-center hover:bg-surface-container-highest"
                    >
                      <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCloseSession}
                  className="w-full min-h-[44px] px-4 py-2 rounded-[12px] bg-error-container text-on-error-container text-label-md inline-flex items-center justify-center gap-2 hover:bg-error-container/80"
                >
                  <StopCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Close Session &amp; Mark Unscanned Absent</span>
                </button>
              </article>
            )}
          </section>

          {/* Right: Live Student Roster & Review Queue */}
          <section className="lg:col-span-7 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-title-md text-on-surface">Live Attendance Roster &amp; Disputes</h2>
              <div className="flex items-center gap-2">
                {recentSessions.length > 0 && (
                  <select
                    aria-label="Inspect attendance session"
                    value={activeSession?.id ?? ''}
                    onChange={async (e) => {
                      const picked = recentSessions.find((s) => s.id === e.target.value);
                      if (picked) {
                        setActiveSession(picked);
                        await fetchRoster(picked.id);
                        if (picked.status === 'OPEN') {
                          await refreshQrToken(picked.id);
                        } else {
                          setQr(null);
                        }
                      }
                    }}
                    className="min-h-[34px] px-2.5 rounded-sm bg-surface-container border border-outline-variant text-body-sm text-on-surface"
                  >
                    {recentSessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.subject.code} · {new Date(s.startedAt).toLocaleDateString()} ({s.status})
                      </option>
                    ))}
                  </select>
                )}
                {activeSession && (
                  <button
                    type="button"
                    onClick={() => void fetchRoster(activeSession.id)}
                    className="text-label-sm text-accent inline-flex items-center gap-1 hover:underline"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Refresh</span>
                  </button>
                )}
              </div>
            </div>

            {rosterData ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="p-3 rounded-md bg-surface-container border border-outline-variant">
                    <span className="block text-body-sm text-on-surface-variant">Present</span>
                    <span className="text-title-lg text-success tabular-nums">
                      {rosterData.counts.present}
                    </span>
                  </div>
                  <div className="p-3 rounded-md bg-surface-container border border-outline-variant">
                    <span className="block text-body-sm text-on-surface-variant">Pending Review</span>
                    <span className="text-title-lg text-warning tabular-nums">
                      {rosterData.counts.pendingReview}
                    </span>
                  </div>
                  <div className="p-3 rounded-md bg-surface-container border border-outline-variant">
                    <span className="block text-body-sm text-on-surface-variant">Waiting</span>
                    <span className="text-title-lg text-on-surface tabular-nums">
                      {rosterData.counts.notMarkedYet}
                    </span>
                  </div>
                  <div className="p-3 rounded-md bg-surface-container border border-outline-variant">
                    <span className="block text-body-sm text-on-surface-variant">Absent</span>
                    <span className="text-title-lg text-error tabular-nums">
                      {rosterData.counts.absent}
                    </span>
                  </div>
                </div>

                <div className="rounded-md bg-surface-container border border-outline-variant divide-y divide-outline-variant">
                  {rosterData.roster.map((row) => (
                    <div
                      key={row.student.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex flex-col gap-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-label-lg text-on-surface">
                            {row.student.fullName}
                          </span>
                          <span className="text-body-sm text-on-surface-variant tabular-nums">
                            {row.student.rollOrEmployeeId}
                          </span>
                          {row.signals?.passkeyVerified && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent-container text-on-accent-container text-label-sm">
                              <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                              Biometric
                            </span>
                          )}
                        </div>

                        {row.signals && (
                          <div className="flex items-center gap-3 flex-wrap text-body-sm text-on-surface-variant tabular-nums">
                            {row.signals.observedIp && <span>IP: {row.signals.observedIp}</span>}
                            {typeof row.signals.distanceFromCampusMeters === 'number' && (
                              <span>GPS: {row.signals.distanceFromCampusMeters}m from class</span>
                            )}
                          </div>
                        )}

                        {row.riskFlags.length > 0 && (
                          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                            {row.riskFlags.map((flag) => (
                              <span
                                key={flag}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container text-label-sm"
                              >
                                <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                                {flag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`px-2.5 py-1 rounded-full text-label-sm ${statusPillClass(
                            row.status,
                          )}`}
                        >
                          {row.status}
                        </span>
                        {row.recordId && (
                          <button
                            type="button"
                            onClick={() => {
                              setCorrectionTarget(row);
                              setCorrectionStatus('CORRECTED');
                              setCorrectionReason(
                                row.status === 'PENDING_REVIEW'
                                  ? 'Verified student physically present in classroom'
                                  : '',
                              );
                            }}
                            className="min-h-[34px] px-3 py-1 rounded-sm bg-surface-container-high border border-outline-variant text-label-sm text-accent hover:bg-surface-container-highest"
                          >
                            {row.status === 'PENDING_REVIEW' ? 'Review' : 'Edit'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="p-6 rounded-md bg-surface-container border border-outline-variant text-center">
                <p className="text-body-sm text-on-surface-variant">
                  Start an attendance session on the left to display the rotating QR code and live
                  student check-ins.
                </p>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Audited Manual Correction Modal */}
      {correctionTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveCorrection}
            className="w-full max-w-md rounded-lg bg-surface-container border border-outline-variant p-5 flex flex-col gap-4 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-title-lg text-on-surface">Audited Attendance Review</h2>
                <p className="text-body-sm text-on-surface-variant">
                  {correctionTarget.student.fullName} ({correctionTarget.student.rollOrEmployeeId})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCorrectionTarget(null)}
                className="w-9 h-9 rounded-full bg-surface-container-high text-on-surface inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="corr-status" className="text-label-md text-on-surface">
                Updated Status
              </label>
              <select
                id="corr-status"
                value={correctionStatus}
                onChange={(e) => setCorrectionStatus(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
              >
                <option value="CORRECTED">CORRECTED (Approve Present)</option>
                <option value="PRESENT">PRESENT</option>
                <option value="LATE">LATE</option>
                <option value="ABSENT">ABSENT</option>
                <option value="REJECTED">REJECTED</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="corr-reason" className="text-label-md text-on-surface">
                Audit Reason (Required)
              </label>
              <textarea
                id="corr-reason"
                required
                minLength={4}
                rows={3}
                value={correctionReason}
                onChange={(e) => setCorrectionReason(e.target.value)}
                placeholder="Explain why this record is being approved or changed..."
                className="w-full px-3 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-body-md text-on-surface"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] px-4 py-2 rounded-[12px] bg-primary text-on-primary text-label-md inline-flex items-center justify-center gap-2 hover:bg-primary/90"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Save Audited Decision</span>
            </button>
          </form>
        </div>
      )}
    </>
  );
};
