import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { appendAuditLog } from '../../common/audit/audit.service';
import { prisma } from '../../common/db/prisma';
import { Errors } from '../../common/errors/app-error';
import { authenticate, requireRole, signAccessToken, UserRole } from '../../common/middleware/auth';
import { asyncHandler, getParam, validateBody } from '../../common/middleware/validate';
import { env } from '../../config/env';
import { createNotification } from '../notifications/notifications.service';
import {
  buildAuthenticationOptions,
  buildRegistrationOptions,
  verifyPasskeyAuthenticationResponse,
  verifyPasskeyRegistrationResponse,
} from './webauthn.service';

export const authRouter = Router();

const authRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many authentication attempts. Please try again shortly.',
    },
  },
});

const loginSchema = z.object({
  identifier: z.string().min(2).describe('Email or Roll/Employee ID'),
  password: z.string().min(4),
  deviceLabel: z.string().max(100).optional(),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});

const registerDeviceSchema = z.object({
  credentialId: z.string().min(4).max(255),
  publicKey: z.string().min(8),
  deviceName: z.string().min(2).max(100),
});

const recoveryRequestSchema = z.object({
  reason: z.string().min(5).max(500),
});

const reviewRecoverySchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  reason: z.string().min(3).max(500).optional(),
});

const updateProfileSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  email: z.string().email().optional(),
  preferences: z
    .object({
      faceIdLogin: z.boolean().optional(),
      fingerprintLogin: z.boolean().optional(),
      classReminders: z.boolean().optional(),
      attendanceAlerts: z.boolean().optional(),
      assignmentDeadlines: z.boolean().optional(),
    })
    .optional(),
});

const registerSchema = z.object({
  fullName: z.string().min(2, 'Full name is required').max(120),
  email: z.string().email('Enter a valid campus email'),
  rollOrEmployeeId: z.string().min(3, 'Roll No. or Employee ID is required').max(40),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  role: z.enum(['STUDENT', 'TEACHER', 'ADMIN']).default('STUDENT'),
  departmentId: z.string().optional(),
  classGroupId: z.string().optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(4),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(100),
});

const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

async function issueSessionTokens(
  user: {
    id: string;
    email: string;
    role: string;
    fullName: string;
    rollOrEmployeeId: string;
  },
  deviceLabel?: string,
) {
  const accessToken = signAccessToken({
    id: user.id,
    email: user.email,
    role: user.role as UserRole,
    fullName: user.fullName,
    rollOrEmployeeId: user.rollOrEmployeeId,
  });

  const rawRefreshToken = crypto.randomBytes(40).toString('hex');
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000);

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(rawRefreshToken),
      deviceLabel: deviceLabel ?? null,
      expiresAt,
    },
  });

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  };
}

// GET /api/v1/auth/registration-options (Public metadata for Sign Up dropdowns)
authRouter.get(
  '/registration-options',
  asyncHandler(async (_req, res) => {
    const [departments, classGroups] = await Promise.all([
      prisma.department.findMany({ orderBy: { code: 'asc' } }),
      prisma.classGroup.findMany({
        include: { semester: { include: { course: true } } },
        orderBy: { name: 'asc' },
      }),
    ]);

    res.json({
      data: {
        departments,
        classGroups: classGroups.map((cg) => ({
          id: cg.id,
          name: cg.name,
          semesterNumber: cg.semester.number,
          academicYear: cg.semester.academicYear,
          courseName: cg.semester.course.name,
          departmentId: cg.semester.course.departmentId,
        })),
      },
    });
  }),
);

// POST /api/v1/auth/register (Full account creation for Student, Teacher, or Admin)
authRouter.post(
  '/register',
  authRateLimiter,
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof registerSchema>;
    const normalizedEmail = body.email.trim().toLowerCase();
    const normalizedId = body.rollOrEmployeeId.trim().toUpperCase();

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email: normalizedEmail }, { rollOrEmployeeId: normalizedId }],
      },
    });
    if (existing) {
      throw Errors.conflict('An account with this email or Roll/Employee ID already exists');
    }

    // Resolve default department & class group so newly registered users immediately get live campus data
    let departmentId = body.departmentId || null;
    if (!departmentId) {
      const firstDept = await prisma.department.findFirst();
      departmentId = firstDept?.id ?? null;
    }

    let classGroupId: string | null = null;
    if (body.role === 'STUDENT') {
      if (body.classGroupId) {
        classGroupId = body.classGroupId;
      } else {
        const firstGroup = await prisma.classGroup.findFirst();
        classGroupId = firstGroup?.id ?? null;
      }
    }

    const passwordHash = await bcrypt.hash(body.password, 10);

    const created = await prisma.user.create({
      data: {
        fullName: body.fullName.trim(),
        email: normalizedEmail,
        rollOrEmployeeId: normalizedId,
        passwordHash,
        role: body.role,
        departmentId,
        classGroupId,
      },
      include: {
        department: true,
        classGroup: { include: { semester: { include: { course: true } } } },
      },
    });

    // Auto-enroll newly registered students into their class group's active offerings
    if (created.role === 'STUDENT' && classGroupId) {
      const offerings = await prisma.courseOffering.findMany({
        where: { classGroupId },
        select: { id: true },
      });
      if (offerings.length > 0) {
        await prisma.enrollment.createMany({
          data: offerings.map((o) => ({
            studentId: created.id,
            offeringId: o.id,
          })),
        });
      }
    }

    await appendAuditLog({
      actorId: created.id,
      actorRole: created.role,
      action: 'ACCOUNT_REGISTERED',
      entityType: 'User',
      entityId: created.id,
      after: { email: created.email, role: created.role, rollOrEmployeeId: created.rollOrEmployeeId },
      ipAddress: req.ip,
    });

    await createNotification({
      userId: created.id,
      type: 'EVENT_ANNOUNCED',
      title: 'Welcome to SmartEdu!',
      body:
        created.role === 'STUDENT'
          ? 'Your student account is active and enrolled in your semester classes.'
          : created.role === 'TEACHER'
            ? 'Your faculty account is active. You can create classes, run QR sessions, and publish materials.'
            : 'Your administrator account is active with full campus oversight.',
    });

    const tokens = await issueSessionTokens(created, 'SmartEdu Web Sign Up');

    res.status(201).json({
      data: {
        ...tokens,
        user: {
          id: created.id,
          email: created.email,
          rollOrEmployeeId: created.rollOrEmployeeId,
          fullName: created.fullName,
          role: created.role,
          department: created.department,
          classGroup: created.classGroup,
          preferences: JSON.parse(created.preferencesJson),
        },
      },
    });
  }),
);

// POST /api/v1/auth/login
authRouter.post(
  '/login',
  authRateLimiter,
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { identifier, password, deviceLabel } = req.body as z.infer<typeof loginSchema>;
    const normalized = identifier.trim();

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: normalized.toLowerCase() }, { rollOrEmployeeId: normalized }],
      },
      include: {
        department: true,
        classGroup: { include: { semester: { include: { course: true } } } },
      },
    });

    if (!user || !user.isActive) {
      throw Errors.unauthorized('Invalid credentials or inactive account');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw Errors.unauthorized('Invalid credentials or inactive account');
    }

    const tokens = await issueSessionTokens(user, deviceLabel);

    res.json({
      data: {
        ...tokens,
        user: {
          id: user.id,
          email: user.email,
          rollOrEmployeeId: user.rollOrEmployeeId,
          fullName: user.fullName,
          role: user.role,
          department: user.department,
          classGroup: user.classGroup,
        },
      },
    });
  }),
);

// POST /api/v1/auth/refresh
authRouter.post(
  '/refresh',
  validateBody(refreshSchema),
  asyncHandler(async (req, res) => {
    const { refreshToken } = req.body as z.infer<typeof refreshSchema>;
    const tokenHash = hashToken(refreshToken);

    const existing = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!existing || existing.revokedAt || existing.expiresAt < new Date() || !existing.user.isActive) {
      throw Errors.unauthorized('Refresh token is invalid or expired');
    }

    await prisma.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    });

    const tokens = await issueSessionTokens(existing.user, existing.deviceLabel ?? undefined);
    res.json({ data: tokens });
  }),
);

// POST /api/v1/auth/logout
authRouter.post(
  '/logout',
  validateBody(refreshSchema),
  asyncHandler(async (req, res) => {
    const { refreshToken } = req.body as z.infer<typeof refreshSchema>;
    const tokenHash = hashToken(refreshToken);

    await prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    res.json({ data: { loggedOut: true } });
  }),
);

// GET /api/v1/auth/me
authRouter.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: {
        department: true,
        classGroup: { include: { semester: { include: { course: true } } } },
        deviceCredentials: {
          where: { status: 'ACTIVE' },
          select: { id: true, deviceName: true, status: true, registeredAt: true },
        },
      },
    });

    if (!user) throw Errors.notFound('User not found');

    res.json({
      data: {
        id: user.id,
        email: user.email,
        rollOrEmployeeId: user.rollOrEmployeeId,
        fullName: user.fullName,
        role: user.role,
        department: user.department,
        classGroup: user.classGroup,
        preferences: JSON.parse(user.preferencesJson || '{}'),
        activeDevice: user.deviceCredentials[0] ?? null,
      },
    });
  }),
);

// PATCH /api/v1/auth/me (Update own display name, email, or notification preferences)
authRouter.patch(
  '/me',
  authenticate,
  validateBody(updateProfileSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof updateProfileSchema>;
    const normalizedEmail = body.email?.trim().toLowerCase();

    if (normalizedEmail) {
      const clash = await prisma.user.findFirst({
        where: { email: normalizedEmail, NOT: { id: req.user!.id } },
      });
      if (clash) {
        throw Errors.conflict('Another account is already using this email address');
      }
    }

    let nextPreferencesJson: string | undefined;
    if (body.preferences) {
      const current = await prisma.user.findUnique({
        where: { id: req.user!.id },
        select: { preferencesJson: true },
      });
      const existingPrefs = JSON.parse(current?.preferencesJson || '{}');
      nextPreferencesJson = JSON.stringify({ ...existingPrefs, ...body.preferences });
    }

    const updated = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        ...(body.fullName ? { fullName: body.fullName.trim() } : {}),
        ...(normalizedEmail ? { email: normalizedEmail } : {}),
        ...(nextPreferencesJson ? { preferencesJson: nextPreferencesJson } : {}),
      },
      include: {
        department: true,
        classGroup: { include: { semester: { include: { course: true } } } },
      },
    });

    res.json({
      data: {
        id: updated.id,
        email: updated.email,
        rollOrEmployeeId: updated.rollOrEmployeeId,
        fullName: updated.fullName,
        role: updated.role,
        department: updated.department,
        classGroup: updated.classGroup,
        preferences: JSON.parse(updated.preferencesJson || '{}'),
      },
    });
  }),
);

// POST /api/v1/auth/change-password
authRouter.post(
  '/change-password',
  authenticate,
  validateBody(changePasswordSchema),
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body as z.infer<typeof changePasswordSchema>;
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw Errors.notFound('User not found');

    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) {
      throw Errors.unauthorized('Current password is incorrect');
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: newHash },
    });

    await appendAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: user.id,
      ipAddress: req.ip,
    });

    res.json({ data: { changed: true } });
  }),
);

// POST /api/v1/auth/forgot-password
authRouter.post(
  '/forgot-password',
  authRateLimiter,
  validateBody(forgotPasswordSchema),
  asyncHandler(async (req, res) => {
    const { email } = req.body as z.infer<typeof forgotPasswordSchema>;
    const user = await prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    if (user) {
      await appendAuditLog({
        actorId: user.id,
        actorRole: user.role,
        action: 'PASSWORD_RESET_REQUESTED',
        entityType: 'User',
        entityId: user.id,
        ipAddress: req.ip,
      });
    }
    res.json({
      data: {
        sent: true,
        message: 'If an account matches this campus email, a password reset link has been sent.',
      },
    });
  }),
);

// GET /api/v1/auth/device
authRouter.get(
  '/device',
  authenticate,
  asyncHandler(async (req, res) => {
    const devices = await prisma.deviceCredential.findMany({
      where: { userId: req.user!.id },
      orderBy: { registeredAt: 'desc' },
      select: {
        id: true,
        credentialId: true,
        deviceName: true,
        status: true,
        registeredAt: true,
        revokedAt: true,
      },
    });

    const recoveryRequests = await prisma.deviceRecoveryRequest.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      data: {
        activeDevice: devices.find((d) => d.status === 'ACTIVE') ?? null,
        history: devices,
        recoveryRequests,
      },
    });
  }),
);

// POST /api/v1/auth/device/register (Enforces 1 primary registered device per student)
authRouter.post(
  '/device/register',
  authenticate,
  requireRole('STUDENT'),
  validateBody(registerDeviceSchema),
  asyncHandler(async (req, res) => {
    const { credentialId, publicKey, deviceName } = req.body as z.infer<typeof registerDeviceSchema>;

    const activeExisting = await prisma.deviceCredential.findFirst({
      where: { userId: req.user!.id, status: 'ACTIVE' },
    });

    if (activeExisting) {
      throw Errors.conflict(
        'A primary device is already registered for this account. Submit a device recovery request to replace it.',
      );
    }

    const created = await prisma.deviceCredential.create({
      data: {
        userId: req.user!.id,
        credentialId,
        publicKey,
        deviceName,
        status: 'ACTIVE',
      },
      select: {
        id: true,
        credentialId: true,
        deviceName: true,
        status: true,
        registeredAt: true,
      },
    });

    await appendAuditLog({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'DEVICE_REGISTERED',
      entityType: 'DeviceCredential',
      entityId: created.id,
      after: { deviceName: created.deviceName, status: created.status },
      ipAddress: req.ip,
    });

    res.status(201).json({ data: created });
  }),
);

// POST /api/v1/auth/device/recovery
authRouter.post(
  '/device/recovery',
  authenticate,
  requireRole('STUDENT'),
  validateBody(recoveryRequestSchema),
  asyncHandler(async (req, res) => {
    const { reason } = req.body as z.infer<typeof recoveryRequestSchema>;

    const pending = await prisma.deviceRecoveryRequest.findFirst({
      where: { userId: req.user!.id, status: 'PENDING' },
    });
    if (pending) {
      throw Errors.conflict('You already have a pending device recovery request');
    }

    const request = await prisma.deviceRecoveryRequest.create({
      data: {
        userId: req.user!.id,
        reason,
      },
    });

    res.status(201).json({ data: request });
  }),
);

// --- WEBAUTHN / PASSKEY LOCAL BIOMETRIC ROUTES (Face ID / Fingerprint / Windows Hello) ---

// POST /api/v1/auth/passkeys/register/options
authRouter.post(
  '/passkeys/register/options',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw Errors.notFound('User not found');

    const activeDevices = await prisma.deviceCredential.findMany({
      where: { userId: user.id, status: 'ACTIVE' },
      select: { credentialId: true },
    });

    if (user.role === 'STUDENT' && activeDevices.length > 0) {
      throw Errors.conflict(
        'A primary biometric device is already enrolled. Submit a device recovery request to replace it.',
      );
    }

    const options = await buildRegistrationOptions(
      { id: user.id, email: user.email, fullName: user.fullName },
      activeDevices.map((d) => d.credentialId),
      req.headers.origin,
    );

    res.json({ data: options });
  }),
);

// POST /api/v1/auth/passkeys/register/verify
authRouter.post(
  '/passkeys/register/verify',
  authenticate,
  asyncHandler(async (req, res) => {
    const { response, deviceName } = req.body as {
      response?: unknown;
      deviceName?: string;
    };
    if (!response || typeof response !== 'object') {
      throw Errors.badRequest('Missing WebAuthn registration response');
    }

    if (req.user!.role === 'STUDENT') {
      const existing = await prisma.deviceCredential.findFirst({
        where: { userId: req.user!.id, status: 'ACTIVE' },
      });
      if (existing) {
        throw Errors.conflict('A primary biometric device is already enrolled for this account.');
      }
    }

    const verified = await verifyPasskeyRegistrationResponse(
      req.user!.id,
      response as Parameters<typeof verifyPasskeyRegistrationResponse>[1],
      req.headers.origin,
    );

    const created = await prisma.deviceCredential.create({
      data: {
        userId: req.user!.id,
        credentialId: verified.credentialId,
        publicKey: verified.publicKeyBase64Url,
        counter: verified.counter,
        deviceName: (deviceName || 'Enrolled Biometric Device').slice(0, 100),
        status: 'ACTIVE',
      },
      select: {
        id: true,
        credentialId: true,
        deviceName: true,
        status: true,
        registeredAt: true,
      },
    });

    await appendAuditLog({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'PASSKEY_REGISTERED',
      entityType: 'DeviceCredential',
      entityId: created.id,
      after: { deviceName: created.deviceName, status: created.status },
      ipAddress: req.ip,
    });

    res.status(201).json({ data: created });
  }),
);

// POST /api/v1/auth/passkeys/authenticate/options (Biometric Face/Fingerprint login challenge)
authRouter.post(
  '/passkeys/authenticate/options',
  authRateLimiter,
  asyncHandler(async (req, res) => {
    const identifier =
      typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
    if (!identifier) {
      throw Errors.badRequest('Provide campus email or Roll/Employee ID for biometric sign-in');
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: identifier.toLowerCase() }, { rollOrEmployeeId: identifier }],
        isActive: true,
      },
      include: {
        deviceCredentials: { where: { status: 'ACTIVE' } },
      },
    });

    if (!user || user.deviceCredentials.length === 0) {
      throw Errors.notFound(
        'No registered biometric passkey found for this account. Sign in with password and enroll your device in Profile Settings.',
      );
    }

    const options = await buildAuthenticationOptions(
      `login:${user.id}`,
      user.deviceCredentials.map((d) => d.credentialId),
      req.headers.origin,
    );

    res.json({
      data: {
        userId: user.id,
        fullName: user.fullName,
        options,
      },
    });
  }),
);

// POST /api/v1/auth/passkeys/authenticate/verify (Verifies Face/Fingerprint passkey & issues JWTs)
authRouter.post(
  '/passkeys/authenticate/verify',
  authRateLimiter,
  asyncHandler(async (req, res) => {
    const { userId, response, deviceLabel } = req.body as {
      userId?: string;
      response?: unknown;
      deviceLabel?: string;
    };
    if (!userId || !response || typeof response !== 'object') {
      throw Errors.badRequest('Missing userId or WebAuthn authentication response');
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        department: true,
        classGroup: { include: { semester: { include: { course: true } } } },
        deviceCredentials: { where: { status: 'ACTIVE' } },
      },
    });
    if (!user || !user.isActive) {
      throw Errors.unauthorized('Account is unavailable');
    }

    const credId = (response as { id?: string }).id;
    const credential = user.deviceCredentials.find((c) => c.credentialId === credId);
    if (!credential) {
      throw Errors.unauthorized('Device credential is not registered or has been revoked');
    }

    const result = await verifyPasskeyAuthenticationResponse(
      `login:${user.id}`,
      credential,
      response as Parameters<typeof verifyPasskeyAuthenticationResponse>[2],
      req.headers.origin,
    );

    await prisma.deviceCredential.update({
      where: { id: credential.id },
      data: { counter: result.newCounter },
    });

    const tokens = await issueSessionTokens(user, deviceLabel ?? credential.deviceName);

    res.json({
      data: {
        ...tokens,
        user: {
          id: user.id,
          email: user.email,
          rollOrEmployeeId: user.rollOrEmployeeId,
          fullName: user.fullName,
          role: user.role,
          department: user.department,
          classGroup: user.classGroup,
        },
      },
    });
  }),
);

// PATCH /api/v1/auth/device/recovery/:id (Admin approves recovery & revokes old device)
authRouter.patch(
  '/device/recovery/:id',
  authenticate,
  requireRole('ADMIN'),
  validateBody(reviewRecoverySchema),
  asyncHandler(async (req, res) => {
    const { decision, reason } = req.body as z.infer<typeof reviewRecoverySchema>;
    const recovery = await prisma.deviceRecoveryRequest.findUnique({
      where: { id: getParam(req, 'id') },
    });
    if (!recovery) throw Errors.notFound('Device recovery request not found');
    if (recovery.status !== 'PENDING') {
      throw Errors.conflict('Device recovery request has already been processed');
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (decision === 'APPROVED') {
        await tx.deviceCredential.updateMany({
          where: { userId: recovery.userId, status: 'ACTIVE' },
          data: { status: 'REVOKED', revokedAt: new Date() },
        });
      }

      return tx.deviceRecoveryRequest.update({
        where: { id: recovery.id },
        data: {
          status: decision,
          reviewedById: req.user!.id,
          reviewedAt: new Date(),
        },
      });
    });

    await appendAuditLog({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: `DEVICE_RECOVERY_${decision}`,
      entityType: 'DeviceRecoveryRequest',
      entityId: recovery.id,
      after: { status: decision, targetUserId: recovery.userId },
      reason: reason ?? recovery.reason,
      ipAddress: req.ip,
    });

    res.json({ data: updated });
  }),
);
