import crypto from 'crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { appendAuditLog } from '../../common/audit/audit.service';
import { prisma } from '../../common/db/prisma';
import { Errors } from '../../common/errors/app-error';
import { authenticate, requireRole } from '../../common/middleware/auth';
import { asyncHandler, getParam, validateBody } from '../../common/middleware/validate';
import { env } from '../../config/env';
import {
  buildAuthenticationOptions,
  verifyPasskeyAuthenticationResponse,
} from '../auth/webauthn.service';
import { createNotification } from '../notifications/notifications.service';
import { computeStudentAttendanceSummary } from './attendance.service';
import {
  evaluateGeoFence,
  extractClientIp,
  getDefaultAllowedIps,
  isIpAllowed,
} from './network-geo';
import { mintQrChallenge, verifyQrToken } from './qr-token';

export const attendanceRouter = Router();

const scanLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many attendance verification attempts. Please wait a moment.',
    },
  },
});

const startSessionSchema = z.object({
  offeringId: z.string().min(1),
  qrTtlSeconds: z.number().int().min(10).max(180).optional(),
  lateAfterMinutes: z.number().int().min(1).max(120).optional(),
  requirePrimaryDevice: z.boolean().optional(),
  enableGeoSignals: z.boolean().optional(),
  campusLat: z.number().min(-90).max(90).optional(),
  campusLng: z.number().min(-180).max(180).optional(),
  campusRadiusMeters: z.number().min(20).max(5000).optional(),
  enableIpLock: z.boolean().optional(),
  allowedIpRanges: z.array(z.string().min(1)).optional(),
});

const verifySubmitSchema = z
  .object({
    qrToken: z.string().min(10).optional(),
    sessionCode: z.string().regex(/^\d{6}$/, 'Session code must be a 6-digit number').optional(),
    credentialId: z.string().optional(),
    localUserVerified: z.boolean().optional(),
    webauthnResponse: z.record(z.unknown()).optional(),
    location: z
      .object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        accuracyMeters: z.number().nonnegative().optional(),
      })
      .optional(),
  })
  .refine((data) => Boolean(data.qrToken || data.sessionCode), {
    message: 'Provide either qrToken or 6-digit sessionCode',
  });

function generateShortCode(): string {
  return String(crypto.randomInt(100000, 999999));
}

const manualCorrectionSchema = z.object({
  status: z.enum(['PRESENT', 'LATE', 'ABSENT', 'CORRECTED', 'PENDING_REVIEW', 'REJECTED']),
  reason: z.string().min(4, 'A clear reason is required for audited attendance corrections').max(500),
});

const disputeSchema = z.object({
  reason: z.string().min(5, 'Please explain why you are disputing this attendance record').max(500),
});

// GET /api/v1/attendance/network-context (Current observed IP + default campus geofence settings)
attendanceRouter.get(
  '/network-context',
  authenticate,
  asyncHandler(async (req, res) => {
    const observedIp = extractClientIp(req);
    const defaultAllowedIps = getDefaultAllowedIps();
    res.json({
      data: {
        observedIp,
        ipMatchesDefaultCampus: isIpAllowed(observedIp, defaultAllowedIps),
        defaultAllowedIps,
        defaultCampusLocation: {
          lat: env.CAMPUS_LAT,
          lng: env.CAMPUS_LNG,
          radiusMeters: env.CAMPUS_RADIUS_METERS,
        },
      },
    });
  }),
);

// POST /api/v1/attendance/sessions (Teacher starts an attendance session)
attendanceRouter.post(
  '/sessions',
  authenticate,
  requireRole('TEACHER', 'ADMIN'),
  validateBody(startSessionSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof startSessionSchema>;

    const offering = await prisma.courseOffering.findUnique({
      where: { id: body.offeringId },
      include: { subject: true, classGroup: true },
    });
    if (!offering) throw Errors.notFound('Course offering not found');

    if (req.user!.role === 'TEACHER' && offering.teacherId !== req.user!.id) {
      throw Errors.forbidden('You can only start attendance for your assigned classes');
    }

    // Close any lingering OPEN session for this offering so only one active QR exists
    await prisma.attendanceSession.updateMany({
      where: { offeringId: offering.id, status: 'OPEN' },
      data: { status: 'CLOSED', closedAt: new Date() },
    });

    const qrTtlSeconds = body.qrTtlSeconds ?? env.ATTENDANCE_QR_TTL_SECONDS;
    const teacherObservedIp = extractClientIp(req);
    const allowedIpRanges =
      body.allowedIpRanges && body.allowedIpRanges.length > 0
        ? body.allowedIpRanges
        : getDefaultAllowedIps();

    const policySnapshot = {
      requirePrimaryDevice: body.requirePrimaryDevice ?? env.REQUIRE_PRIMARY_DEVICE,
      enableGeoSignals: body.enableGeoSignals ?? env.ENABLE_GEO_SIGNALS,
      campusLat: body.campusLat ?? env.CAMPUS_LAT,
      campusLng: body.campusLng ?? env.CAMPUS_LNG,
      campusRadiusMeters: body.campusRadiusMeters ?? env.CAMPUS_RADIUS_METERS,
      enableIpLock: body.enableIpLock ?? env.ENABLE_IP_LOCK,
      allowedIpRanges,
      teacherObservedIp,
      qrTtlSeconds,
    };

    const shortCode = generateShortCode();
    const session = await prisma.attendanceSession.create({
      data: {
        offeringId: offering.id,
        teacherId: req.user!.id,
        status: 'OPEN',
        shortCode,
        qrTtlSeconds,
        lateAfterMinutes: body.lateAfterMinutes ?? null,
        policySnapshotJson: JSON.stringify(policySnapshot),
      },
      include: {
        offering: { include: { subject: true, classGroup: true } },
      },
    });

    const qr = await mintQrChallenge(session.id, qrTtlSeconds);

    res.status(201).json({
      data: {
        session: {
          id: session.id,
          offeringId: session.offeringId,
          status: session.status,
          shortCode: session.shortCode,
          startedAt: session.startedAt,
          qrTtlSeconds: session.qrTtlSeconds,
          policy: policySnapshot,
          subject: session.offering.subject,
          classGroup: session.offering.classGroup,
        },
        qr,
      },
    });
  }),
);

// GET /api/v1/attendance/sessions (Teacher/Admin list sessions)
attendanceRouter.get(
  '/sessions',
  authenticate,
  requireRole('TEACHER', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const offeringId = typeof req.query.offeringId === 'string' ? req.query.offeringId : undefined;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;

    const sessions = await prisma.attendanceSession.findMany({
      where: {
        ...(req.user!.role === 'TEACHER' ? { teacherId: req.user!.id } : {}),
        ...(offeringId ? { offeringId } : {}),
        ...(status ? { status } : {}),
      },
      include: {
        offering: { include: { subject: true, classGroup: true } },
        _count: { select: { records: true } },
      },
      orderBy: { startedAt: 'desc' },
      take: 30,
    });

    res.json({ data: sessions });
  }),
);

// GET /api/v1/attendance/sessions/:id/qr (Teacher refreshes rotating QR token)
attendanceRouter.get(
  '/sessions/:id/qr',
  authenticate,
  requireRole('TEACHER', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const session = await prisma.attendanceSession.findUnique({
      where: { id: getParam(req, 'id') },
    });
    if (!session) throw Errors.notFound('Attendance session not found');
    if (req.user!.role === 'TEACHER' && session.teacherId !== req.user!.id) {
      throw Errors.forbidden('Not authorized for this attendance session');
    }
    if (session.status !== 'OPEN') {
      throw Errors.conflict('Attendance session is already closed');
    }

    const qr = await mintQrChallenge(session.id, session.qrTtlSeconds);
    res.json({ data: { sessionId: session.id, qr } });
  }),
);

// POST /api/v1/attendance/sessions/:id/close (Teacher closes session & marks absent students)
attendanceRouter.post(
  '/sessions/:id/close',
  authenticate,
  requireRole('TEACHER', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const session = await prisma.attendanceSession.findUnique({
      where: { id: getParam(req, 'id') },
      include: {
        offering: {
          include: {
            subject: true,
            enrollments: { select: { studentId: true } },
          },
        },
        records: { select: { studentId: true } },
      },
    });

    if (!session) throw Errors.notFound('Attendance session not found');
    if (req.user!.role === 'TEACHER' && session.teacherId !== req.user!.id) {
      throw Errors.forbidden('Not authorized to close this session');
    }
    if (session.status !== 'OPEN') {
      throw Errors.conflict('Attendance session is already closed');
    }

    const markedStudentIds = new Set(session.records.map((r) => r.studentId));
    const missingStudentIds = session.offering.enrollments
      .map((e) => e.studentId)
      .filter((sid) => !markedStudentIds.has(sid));

    const closed = await prisma.$transaction(async (tx) => {
      if (missingStudentIds.length > 0) {
        await tx.attendanceRecord.createMany({
          data: missingStudentIds.map((studentId) => ({
            sessionId: session.id,
            studentId,
            status: 'ABSENT',
            verificationMethod: 'MANUAL',
            decisionReason: 'No verified scan before session closed',
          })),
        });
      }

      return tx.attendanceSession.update({
        where: { id: session.id },
        data: { status: 'CLOSED', closedAt: new Date() },
      });
    });

    // Notify students who dropped below the low-attendance threshold for this subject
    for (const studentId of missingStudentIds) {
      const summary = await computeStudentAttendanceSummary(studentId);
      const subjectStat = summary.subjects.find((s) => s.offeringId === session.offeringId);
      if (subjectStat && subjectStat.isLowAttendance) {
        await createNotification({
          userId: studentId,
          type: 'LOW_ATTENDANCE_ALERT',
          title: `Low Attendance Alert: ${subjectStat.subjectCode}`,
          body: `Your attendance in ${subjectStat.subjectName} is ${subjectStat.percentage}% (below ${summary.thresholdPercentage}%). ${subjectStat.guidance}`,
          metadata: { subjectId: subjectStat.subjectId, percentage: subjectStat.percentage },
        });
      }
    }

    res.json({
      data: {
        sessionId: closed.id,
        status: closed.status,
        closedAt: closed.closedAt,
        markedAbsentCount: missingStudentIds.length,
      },
    });
  }),
);

// GET /api/v1/attendance/sessions/:id/records (Teacher/Admin views session roster & flags)
attendanceRouter.get(
  '/sessions/:id/records',
  authenticate,
  requireRole('TEACHER', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const session = await prisma.attendanceSession.findUnique({
      where: { id: getParam(req, 'id') },
      include: {
        offering: {
          include: {
            subject: true,
            classGroup: true,
            enrollments: {
              include: {
                student: {
                  select: { id: true, fullName: true, rollOrEmployeeId: true, email: true },
                },
              },
              orderBy: { student: { rollOrEmployeeId: 'asc' } },
            },
          },
        },
        records: true,
      },
    });

    if (!session) throw Errors.notFound('Attendance session not found');
    if (req.user!.role === 'TEACHER' && session.teacherId !== req.user!.id) {
      throw Errors.forbidden('Not authorized to view this session');
    }

    const recordMap = new Map(session.records.map((r) => [r.studentId, r]));

    const roster = session.offering.enrollments.map((enrollment) => {
      const rec = recordMap.get(enrollment.studentId);
      return {
        student: enrollment.student,
        recordId: rec?.id ?? null,
        status: rec?.status ?? (session.status === 'OPEN' ? 'NOT_MARKED_YET' : 'ABSENT'),
        markedAt: rec?.markedAt ?? null,
        verificationMethod: rec?.verificationMethod ?? null,
        decisionReason: rec?.decisionReason ?? null,
        riskFlags: rec ? JSON.parse(rec.riskFlagsJson) : [],
        signals: rec ? JSON.parse(rec.signalsJson || '{}') : null,
        correctionReason: rec?.correctionReason ?? null,
      };
    });

    const counts = {
      totalEnrolled: roster.length,
      present: roster.filter((r) => r.status === 'PRESENT' || r.status === 'CORRECTED').length,
      late: roster.filter((r) => r.status === 'LATE').length,
      pendingReview: roster.filter((r) => r.status === 'PENDING_REVIEW').length,
      absent: roster.filter((r) => r.status === 'ABSENT').length,
      notMarkedYet: roster.filter((r) => r.status === 'NOT_MARKED_YET').length,
    };

    res.json({
      data: {
        session: {
          id: session.id,
          status: session.status,
          startedAt: session.startedAt,
          closedAt: session.closedAt,
          subject: session.offering.subject,
          classGroup: session.offering.classGroup,
        },
        counts,
        roster,
      },
    });
  }),
);

// GET /api/v1/attendance/me/active-session (Student sees active OPEN classroom session for enrolled classes)
attendanceRouter.get(
  '/me/active-session',
  authenticate,
  requireRole('STUDENT'),
  asyncHandler(async (req, res) => {
    const studentId = req.user!.id;
    const enrollments = await prisma.enrollment.findMany({
      where: { studentId },
      select: { offeringId: true },
    });
    const offeringIds = enrollments.map((e) => e.offeringId);

    const active = await prisma.attendanceSession.findFirst({
      where: {
        offeringId: { in: offeringIds },
        status: 'OPEN',
      },
      include: {
        offering: {
          include: {
            subject: true,
            classGroup: true,
            teacher: { select: { id: true, fullName: true } },
            timetableSlots: { take: 1 },
          },
        },
        records: {
          where: { studentId },
          take: 1,
        },
      },
      orderBy: { startedAt: 'desc' },
    });

    if (!active) {
      res.json({ data: null });
      return;
    }

    const myRecord = active.records[0] ?? null;
    const policy = JSON.parse(active.policySnapshotJson || '{}') as {
      requirePrimaryDevice?: boolean;
      enableGeoSignals?: boolean;
      enableIpLock?: boolean;
      campusRadiusMeters?: number;
      allowedIpRanges?: string[];
    };
    const observedIp = extractClientIp(req);
    const allowedIps = policy.allowedIpRanges ?? getDefaultAllowedIps();
    const ipAllowed = isIpAllowed(observedIp, allowedIps);

    res.json({
      data: {
        sessionId: active.id,
        offeringId: active.offeringId,
        status: active.status,
        startedAt: active.startedAt,
        subject: active.offering.subject,
        classGroup: active.offering.classGroup,
        teacher: active.offering.teacher,
        room: active.offering.timetableSlots[0]?.room ?? 'Classroom',
        policy: {
          requirePrimaryDevice: Boolean(policy.requirePrimaryDevice),
          enableGeoSignals: Boolean(policy.enableGeoSignals),
          enableIpLock: Boolean(policy.enableIpLock),
          campusRadiusMeters: policy.campusRadiusMeters ?? env.CAMPUS_RADIUS_METERS,
        },
        networkStatus: {
          observedIp,
          ipAllowed,
        },
        alreadyMarked: Boolean(
          myRecord && ['PRESENT', 'LATE', 'CORRECTED', 'PENDING_REVIEW'].includes(myRecord.status),
        ),
        myRecordStatus: myRecord?.status ?? null,
        myMarkedAt: myRecord?.markedAt ?? null,
        // Expose demo session code ONLY in local development so single-user demo flows work seamlessly
        ...(env.NODE_ENV === 'development' ? { demoSessionCode: active.shortCode } : {}),
      },
    });
  }),
);

// POST /api/v1/attendance/verify/challenge (Issue fresh WebAuthn Face/Fingerprint challenge for attendance)
attendanceRouter.post(
  '/verify/challenge',
  authenticate,
  requireRole('STUDENT'),
  asyncHandler(async (req, res) => {
    const activeDevice = await prisma.deviceCredential.findFirst({
      where: { userId: req.user!.id, status: 'ACTIVE' },
    });

    if (!activeDevice) {
      throw Errors.notFound(
        'No registered biometric passkey found. Enroll Face ID or Fingerprint in Profile Settings first.',
      );
    }

    const options = await buildAuthenticationOptions(
      `att:${req.user!.id}`,
      [activeDevice.credentialId],
      req.headers.origin,
    );

    res.json({
      data: {
        deviceName: activeDevice.deviceName,
        options,
      },
    });
  }),
);

// POST /api/v1/attendance/verify/submit (Student scans QR or enters 6-digit session code & server validates)
attendanceRouter.post(
  '/verify/submit',
  authenticate,
  requireRole('STUDENT'),
  scanLimiter,
  validateBody(verifySubmitSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof verifySubmitSchema>;
    const studentId = req.user!.id;

    let sessionIdToVerify: string;

    if (body.qrToken) {
      // 1a. Validate HMAC signature & server-side TTL
      const tokenResult = verifyQrToken(body.qrToken);
      if (!tokenResult.valid) {
        res.status(400).json({
          data: {
            outcome: 'REJECTED',
            reason: tokenResult.reason,
          },
        });
        return;
      }

      if (tokenResult.isExpired) {
        res.status(400).json({
          data: {
            outcome: 'REJECTED',
            reason: 'QR code has expired. Please scan the latest QR code on the screen.',
          },
        });
        return;
      }
      sessionIdToVerify = tokenResult.payload.sid;
    } else {
      // 1b. Validate 6-digit fallback session code against an OPEN session
      const openByCode = await prisma.attendanceSession.findFirst({
        where: { shortCode: body.sessionCode, status: 'OPEN' },
        orderBy: { startedAt: 'desc' },
      });
      if (!openByCode) {
        res.status(400).json({
          data: {
            outcome: 'REJECTED',
            reason: 'Invalid or expired 6-digit session code. Ask your teacher for the active code.',
          },
        });
        return;
      }
      sessionIdToVerify = openByCode.id;
    }

    // 2. Check session exists and is OPEN
    const session = await prisma.attendanceSession.findUnique({
      where: { id: sessionIdToVerify },
      include: { offering: { include: { subject: true } } },
    });

    if (!session || session.status !== 'OPEN') {
      res.status(400).json({
        data: {
          outcome: 'REJECTED',
          reason: 'This attendance session is no longer open.',
        },
      });
      return;
    }

    // 3. Check student enrolment
    const enrollment = await prisma.enrollment.findUnique({
      where: {
        studentId_offeringId: {
          studentId,
          offeringId: session.offeringId,
        },
      },
    });

    if (!enrollment) {
      res.status(403).json({
        data: {
          outcome: 'REJECTED',
          reason: 'You are not enrolled in this class/subject.',
        },
      });
      return;
    }

    // 4. Duplicate check (idempotent response if already marked)
    const existing = await prisma.attendanceRecord.findUnique({
      where: {
        sessionId_studentId: {
          sessionId: session.id,
          studentId,
        },
      },
    });

    if (existing && ['PRESENT', 'LATE', 'CORRECTED', 'PENDING_REVIEW'].includes(existing.status)) {
      res.json({
        data: {
          outcome: existing.status === 'PENDING_REVIEW' ? 'PENDING_REVIEW' : 'ACCEPTED',
          alreadyMarked: true,
          status: existing.status,
          reason: 'Attendance has already been recorded for this session.',
          recordId: existing.id,
          subject: session.offering.subject,
        },
      });
      return;
    }

    // 5. Evaluate biometric passkey, geofencing & campus IP lock (fairness-first)
    const policy = JSON.parse(session.policySnapshotJson || '{}') as {
      requirePrimaryDevice?: boolean;
      enableGeoSignals?: boolean;
      campusLat?: number;
      campusLng?: number;
      campusRadiusMeters?: number;
      enableIpLock?: boolean;
      allowedIpRanges?: string[];
    };

    const observedIp = extractClientIp(req);
    const riskFlags: string[] = [];
    const signals: Record<string, unknown> = {
      observedIp,
      localUserVerified: Boolean(body.localUserVerified),
      passkeyVerified: false,
    };

    let verificationMethod: 'QR_BASIC' | 'QR_PASSKEY' = 'QR_BASIC';

    // 5a. Biometric Passkey / Primary Device Verification
    const activeDevice = await prisma.deviceCredential.findFirst({
      where: { userId: studentId, status: 'ACTIVE' },
    });

    if (body.webauthnResponse && activeDevice) {
      try {
        const authResult = await verifyPasskeyAuthenticationResponse(
          `att:${studentId}`,
          activeDevice,
          body.webauthnResponse as unknown as Parameters<typeof verifyPasskeyAuthenticationResponse>[2],
          req.headers.origin,
        );
        await prisma.deviceCredential.update({
          where: { id: activeDevice.id },
          data: { counter: authResult.newCounter },
        });
        verificationMethod = 'QR_PASSKEY';
        signals.passkeyVerified = true;
        signals.deviceName = activeDevice.deviceName;
      } catch {
        riskFlags.push('PASSKEY_VERIFICATION_FAILED');
      }
    } else if (policy.requirePrimaryDevice) {
      if (!activeDevice) {
        riskFlags.push('PRIMARY_DEVICE_NOT_ENROLLED');
      } else if (body.credentialId === activeDevice.credentialId && body.localUserVerified) {
        verificationMethod = 'QR_PASSKEY';
        signals.passkeyVerified = true;
      } else {
        riskFlags.push('UNVERIFIED_PRIMARY_DEVICE');
      }
    } else if (body.credentialId && body.localUserVerified) {
      verificationMethod = 'QR_PASSKEY';
      signals.passkeyVerified = true;
    }

    // 5b. Geofencing Signal Evaluation
    if (policy.enableGeoSignals) {
      if (!body.location) {
        riskFlags.push('LOCATION_UNAVAILABLE');
        signals.geoChecked = false;
      } else {
        const geo = evaluateGeoFence(
          body.location.lat,
          body.location.lng,
          body.location.accuracyMeters,
          policy.campusLat ?? env.CAMPUS_LAT,
          policy.campusLng ?? env.CAMPUS_LNG,
          policy.campusRadiusMeters ?? env.CAMPUS_RADIUS_METERS,
        );
        signals.geoChecked = true;
        signals.withinGeofence = geo.withinFence;
        signals.distanceFromCampusMeters = geo.distanceMeters;
        signals.gpsAccuracyMeters = geo.gpsAccuracyMeters;
        signals.campusRadiusMeters = geo.radiusMeters;

        if (!geo.withinFence) {
          riskFlags.push('OUTSIDE_GEOFENCE');
        }
      }
    }

    // 5c. Campus IP Lock Evaluation (Fairness-first: flags for teacher review instead of accusing cheating)
    if (policy.enableIpLock) {
      const allowedRanges = policy.allowedIpRanges ?? getDefaultAllowedIps();
      const matched = isIpAllowed(observedIp, allowedRanges);
      signals.ipLockChecked = true;
      signals.ipMatched = matched;
      if (!matched) {
        riskFlags.push('OFF_CAMPUS_IP');
      }
    }

    // 6. Determine status (PRESENT vs LATE vs PENDING_REVIEW)
    const elapsedMinutes = (Date.now() - session.startedAt.getTime()) / 60000;
    const isLate = session.lateAfterMinutes !== null && elapsedMinutes > session.lateAfterMinutes;

    const needsReview = riskFlags.length > 0;
    const recordStatus = needsReview ? 'PENDING_REVIEW' : isLate ? 'LATE' : 'PRESENT';
    const outcome = needsReview ? 'PENDING_REVIEW' : 'ACCEPTED';
    const decisionReason = needsReview
      ? `Recorded for teacher review (${riskFlags.join(', ')}). Technical or location checks do not imply misconduct.`
      : isLate
        ? 'Verified QR scan recorded as Late.'
        : 'Attendance verified and recorded successfully.';

    const record = await prisma.attendanceRecord.upsert({
      where: {
        sessionId_studentId: { sessionId: session.id, studentId },
      },
      create: {
        sessionId: session.id,
        studentId,
        status: recordStatus,
        verificationMethod,
        decisionReason,
        signalsJson: JSON.stringify(signals),
        riskFlagsJson: JSON.stringify(riskFlags),
      },
      update: {
        status: recordStatus,
        markedAt: new Date(),
        verificationMethod,
        decisionReason,
        signalsJson: JSON.stringify(signals),
        riskFlagsJson: JSON.stringify(riskFlags),
      },
    });

    res.status(201).json({
      data: {
        outcome,
        alreadyMarked: false,
        status: record.status,
        reason: decisionReason,
        riskFlags,
        recordId: record.id,
        markedAt: record.markedAt,
        subject: session.offering.subject,
      },
    });
  }),
);

// GET /api/v1/attendance/me/summary (Student overall + subject-wise summary)
attendanceRouter.get(
  '/me/summary',
  authenticate,
  requireRole('STUDENT'),
  asyncHandler(async (req, res) => {
    const summary = await computeStudentAttendanceSummary(req.user!.id);
    res.json({ data: summary });
  }),
);

// GET /api/v1/attendance/me/subjects/:subjectId (Student subject-wise history)
attendanceRouter.get(
  '/me/subjects/:subjectId',
  authenticate,
  requireRole('STUDENT'),
  asyncHandler(async (req, res) => {
    const studentId = req.user!.id;
    const subjectId = getParam(req, 'subjectId');

    const enrollment = await prisma.enrollment.findFirst({
      where: {
        studentId,
        offering: { subjectId },
      },
      include: {
        offering: {
          include: {
            subject: true,
            teacher: { select: { id: true, fullName: true } },
            attendanceSessions: {
              where: { status: { in: ['OPEN', 'CLOSED'] } },
              orderBy: { startedAt: 'desc' },
              include: {
                records: { where: { studentId } },
              },
            },
          },
        },
      },
    });

    if (!enrollment) throw Errors.notFound('You are not enrolled in this subject');

    const history = enrollment.offering.attendanceSessions.map((session) => {
      const rec = session.records[0];
      return {
        recordId: rec?.id ?? null,
        sessionId: session.id,
        date: session.startedAt,
        sessionStatus: session.status,
        status: rec?.status ?? (session.status === 'OPEN' ? 'NOT_MARKED_YET' : 'ABSENT'),
        markedAt: rec?.markedAt ?? null,
        decisionReason: rec?.decisionReason ?? null,
        correctionReason: rec?.correctionReason ?? null,
      };
    });

    res.json({
      data: {
        subject: enrollment.offering.subject,
        teacher: enrollment.offering.teacher,
        history,
      },
    });
  }),
);

// PATCH /api/v1/attendance/records/:recordId (Authorised manual correction with audit log)
attendanceRouter.patch(
  '/records/:recordId',
  authenticate,
  requireRole('TEACHER', 'ADMIN'),
  validateBody(manualCorrectionSchema),
  asyncHandler(async (req, res) => {
    const { status, reason } = req.body as z.infer<typeof manualCorrectionSchema>;

    const record = await prisma.attendanceRecord.findUnique({
      where: { id: getParam(req, 'recordId') },
      include: {
        session: { include: { offering: { include: { subject: true } } } },
      },
    });

    if (!record) throw Errors.notFound('Attendance record not found');
    if (req.user!.role === 'TEACHER' && record.session.teacherId !== req.user!.id) {
      throw Errors.forbidden('You can only correct attendance records for your own sessions');
    }

    const previousStatus = record.status;
    const updated = await prisma.attendanceRecord.update({
      where: { id: record.id },
      data: {
        status,
        correctedById: req.user!.id,
        correctionReason: reason,
        decisionReason: `Manually updated to ${status}: ${reason}`,
      },
    });

    await appendAuditLog({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'ATTENDANCE_CORRECTED',
      entityType: 'AttendanceRecord',
      entityId: record.id,
      before: { status: previousStatus },
      after: { status: updated.status },
      reason,
      ipAddress: req.ip,
    });

    await createNotification({
      userId: record.studentId,
      type: 'ATTENDANCE_CORRECTION',
      title: `Attendance Updated: ${record.session.offering.subject.code}`,
      body: `Your attendance status was updated from ${previousStatus} to ${updated.status}. Reason: ${reason}`,
      metadata: { recordId: record.id, sessionId: record.sessionId },
    });

    res.json({ data: updated });
  }),
);

// POST /api/v1/attendance/records/:recordId/dispute (Student disputes an Absent/Rejected record)
attendanceRouter.post(
  '/records/:recordId/dispute',
  authenticate,
  requireRole('STUDENT'),
  validateBody(disputeSchema),
  asyncHandler(async (req, res) => {
    const { reason } = req.body as z.infer<typeof disputeSchema>;
    const record = await prisma.attendanceRecord.findUnique({
      where: { id: getParam(req, 'recordId') },
      include: {
        session: {
          include: {
            offering: { include: { subject: true } },
          },
        },
      },
    });

    if (!record || record.studentId !== req.user!.id) {
      throw Errors.notFound('Attendance record not found');
    }

    if (['PRESENT', 'CORRECTED'].includes(record.status)) {
      throw Errors.conflict('This record is already marked Present');
    }

    const existingFlags = JSON.parse(record.riskFlagsJson || '[]') as string[];
    const nextFlags = Array.from(new Set([...existingFlags, 'STUDENT_DISPUTE']));

    const updated = await prisma.attendanceRecord.update({
      where: { id: record.id },
      data: {
        status: 'PENDING_REVIEW',
        decisionReason: `Student dispute: ${reason}`,
        riskFlagsJson: JSON.stringify(nextFlags),
      },
    });

    await appendAuditLog({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'ATTENDANCE_DISPUTED',
      entityType: 'AttendanceRecord',
      entityId: record.id,
      before: { status: record.status },
      after: { status: 'PENDING_REVIEW' },
      reason,
      ipAddress: req.ip,
    });

    await createNotification({
      userId: record.session.teacherId,
      type: 'ATTENDANCE_CORRECTION',
      title: `Attendance Dispute: ${record.session.offering.subject.code}`,
      body: `${req.user!.fullName} disputed an attendance record. Reason: ${reason}`,
      metadata: { recordId: record.id, sessionId: record.sessionId },
    });

    res.json({ data: updated });
  }),
);
