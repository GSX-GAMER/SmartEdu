import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { appendAuditLog } from '../../common/audit/audit.service';
import { prisma } from '../../common/db/prisma';
import { Errors } from '../../common/errors/app-error';
import { authenticate, requireRole } from '../../common/middleware/auth';
import { asyncHandler, getParam, validateBody } from '../../common/middleware/validate';

export const adminRouter = Router();

const adminCreateUserSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  rollOrEmployeeId: z.string().min(3).max(40),
  password: z.string().min(6).max(100),
  role: z.enum(['STUDENT', 'TEACHER', 'ADMIN']),
  departmentId: z.string().optional(),
  classGroupId: z.string().optional(),
});

const toggleStatusSchema = z.object({
  isActive: z.boolean(),
  reason: z.string().max(400).optional(),
});

const createOfferingSchema = z.object({
  subjectCode: z.string().min(2).max(20),
  subjectName: z.string().min(2).max(120),
  credits: z.coerce.number().int().min(1).max(8).default(3),
  classGroupId: z.string().optional(),
  teacherId: z.string().optional(),
});

// GET /api/v1/admin/users
adminRouter.get(
  '/users',
  authenticate,
  requireRole('ADMIN'),
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({
      include: {
        department: true,
        classGroup: true,
        deviceCredentials: {
          where: { status: 'ACTIVE' },
          select: { id: true, deviceName: true },
        },
      },
      orderBy: [{ role: 'asc' }, { createdAt: 'desc' }],
    });

    res.json({
      data: users.map((u) => ({
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        rollOrEmployeeId: u.rollOrEmployeeId,
        role: u.role,
        isActive: u.isActive,
        department: u.department,
        classGroup: u.classGroup,
        activeDevice: u.deviceCredentials[0] ?? null,
        createdAt: u.createdAt,
      })),
    });
  }),
);

// POST /api/v1/admin/users
adminRouter.post(
  '/users',
  authenticate,
  requireRole('ADMIN'),
  validateBody(adminCreateUserSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof adminCreateUserSchema>;
    const normalizedEmail = body.email.trim().toLowerCase();
    const normalizedId = body.rollOrEmployeeId.trim().toUpperCase();

    const clash = await prisma.user.findFirst({
      where: { OR: [{ email: normalizedEmail }, { rollOrEmployeeId: normalizedId }] },
    });
    if (clash) {
      throw Errors.conflict('An account with this email or ID already exists');
    }

    const firstDept = !body.departmentId ? await prisma.department.findFirst() : null;
    const firstGroup =
      body.role === 'STUDENT' && !body.classGroupId ? await prisma.classGroup.findFirst() : null;

    const departmentId = body.departmentId || firstDept?.id || null;
    const classGroupId =
      body.role === 'STUDENT' ? body.classGroupId || firstGroup?.id || null : null;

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
      include: { department: true, classGroup: true },
    });

    if (created.role === 'STUDENT' && classGroupId) {
      const offerings = await prisma.courseOffering.findMany({
        where: { classGroupId },
        select: { id: true },
      });
      if (offerings.length > 0) {
        await prisma.enrollment.createMany({
          data: offerings.map((o) => ({ studentId: created.id, offeringId: o.id })),
        });
      }
    }

    await appendAuditLog({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'ADMIN_USER_CREATED',
      entityType: 'User',
      entityId: created.id,
      after: { email: created.email, role: created.role, rollOrEmployeeId: created.rollOrEmployeeId },
      ipAddress: req.ip,
    });

    res.status(201).json({
      data: {
        id: created.id,
        fullName: created.fullName,
        email: created.email,
        rollOrEmployeeId: created.rollOrEmployeeId,
        role: created.role,
        isActive: created.isActive,
        department: created.department,
        classGroup: created.classGroup,
      },
    });
  }),
);

// PATCH /api/v1/admin/users/:id/status
adminRouter.patch(
  '/users/:id/status',
  authenticate,
  requireRole('ADMIN'),
  validateBody(toggleStatusSchema),
  asyncHandler(async (req, res) => {
    const targetId = getParam(req, 'id');
    const { isActive, reason } = req.body as z.infer<typeof toggleStatusSchema>;

    if (targetId === req.user!.id && !isActive) {
      throw Errors.badRequest('You cannot deactivate your own admin account');
    }

    const existing = await prisma.user.findUnique({ where: { id: targetId } });
    if (!existing) throw Errors.notFound('User not found');

    const updated = await prisma.user.update({
      where: { id: targetId },
      data: { isActive },
    });

    await appendAuditLog({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      entityType: 'User',
      entityId: targetId,
      before: { isActive: existing.isActive },
      after: { isActive: updated.isActive },
      reason,
      ipAddress: req.ip,
    });

    res.json({ data: { id: updated.id, isActive: updated.isActive } });
  }),
);

// GET /api/v1/admin/device-recoveries
adminRouter.get(
  '/device-recoveries',
  authenticate,
  requireRole('ADMIN'),
  asyncHandler(async (_req, res) => {
    const requests = await prisma.deviceRecoveryRequest.findMany({
      include: {
        user: { select: { id: true, fullName: true, email: true, rollOrEmployeeId: true } },
        reviewedBy: { select: { id: true, fullName: true } },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });

    res.json({ data: requests });
  }),
);

// GET /api/v1/admin/moderation (Teacher & Admin moderation queue for pending/flagged shared notes)
adminRouter.get(
  '/moderation',
  authenticate,
  requireRole('TEACHER', 'ADMIN'),
  asyncHandler(async (_req, res) => {
    const resources = await prisma.studyResource.findMany({
      where: { moderationStatus: { in: ['PENDING', 'FLAGGED'] } },
      include: {
        subject: true,
        uploadedBy: { select: { id: true, fullName: true, rollOrEmployeeId: true } },
        reports: {
          where: { status: 'OPEN' },
          include: { reportedBy: { select: { id: true, fullName: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      data: resources.map((r) => ({
        ...r,
        downloadUrl: `/api/v1/study-hub/resources/${r.id}/download`,
      })),
    });
  }),
);

// POST /api/v1/admin/offerings (Admin or newly registered Teacher creates a class offering & auto-enrolls class students)
adminRouter.post(
  '/offerings',
  authenticate,
  requireRole('ADMIN', 'TEACHER'),
  validateBody(createOfferingSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createOfferingSchema>;
    const classGroup = body.classGroupId
      ? await prisma.classGroup.findUnique({
          where: { id: body.classGroupId },
          include: { semester: { include: { course: true } } },
        })
      : await prisma.classGroup.findFirst({
          include: { semester: { include: { course: true } } },
        });

    if (!classGroup) throw Errors.notFound('Class group not found');

    const teacherId = req.user!.role === 'TEACHER' ? req.user!.id : body.teacherId || req.user!.id;
    const normalizedCode = body.subjectCode.trim().toUpperCase();

    const subject = await prisma.subject.upsert({
      where: { code: normalizedCode },
      create: {
        code: normalizedCode,
        name: body.subjectName.trim(),
        credits: body.credits,
        departmentId: classGroup.semester.course.departmentId,
        semesterId: classGroup.semesterId,
      },
      update: { name: body.subjectName.trim() },
    });

    const offering = await prisma.courseOffering.create({
      data: {
        subjectId: subject.id,
        classGroupId: classGroup.id,
        teacherId,
        academicYear: classGroup.semester.academicYear,
      },
      include: { subject: true, classGroup: true },
    });

    // Auto-enroll all students belonging to this class group
    const classStudents = await prisma.user.findMany({
      where: { role: 'STUDENT', classGroupId: classGroup.id, isActive: true },
      select: { id: true },
    });
    if (classStudents.length > 0) {
      await prisma.enrollment.createMany({
        data: classStudents.map((s) => ({ studentId: s.id, offeringId: offering.id })),
      });
    }

    await appendAuditLog({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'OFFERING_CREATED',
      entityType: 'CourseOffering',
      entityId: offering.id,
      after: { subjectCode: subject.code, classGroup: classGroup.name, enrolledCount: classStudents.length },
      ipAddress: req.ip,
    });

    res.status(201).json({ data: offering });
  }),
);
