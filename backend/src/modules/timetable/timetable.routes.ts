import { Router } from 'express';
import { z } from 'zod';
import { appendAuditLog } from '../../common/audit/audit.service';
import { prisma } from '../../common/db/prisma';
import { Errors } from '../../common/errors/app-error';
import { authenticate, requireRole } from '../../common/middleware/auth';
import { asyncHandler, validateBody } from '../../common/middleware/validate';
import { createBulkNotifications, createNotification } from '../notifications/notifications.service';
import { getEffectiveTimetable } from './timetable.service';

export const timetableRouter = Router();

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const createExceptionSchema = z.object({
  slotId: z.string().min(1),
  effectiveDate: z.string().regex(dateRegex, 'Use YYYY-MM-DD format'),
  exceptionType: z.enum(['SUBSTITUTION', 'ROOM_CHANGE', 'RESCHEDULED', 'CANCELLED']),
  substituteTeacherId: z.string().optional(),
  newRoom: z.string().max(60).optional(),
  newStartTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  newEndTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  reason: z.string().min(3).max(400),
});

// GET /api/v1/timetable?date=YYYY-MM-DD  OR  ?from=YYYY-MM-DD&to=YYYY-MM-DD
timetableRouter.get(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const today = new Date().toISOString().slice(0, 10);
    const singleDate = typeof req.query.date === 'string' && dateRegex.test(req.query.date)
      ? req.query.date
      : undefined;

    let fromDate = singleDate ?? (typeof req.query.from === 'string' && dateRegex.test(req.query.from) ? req.query.from : today);
    let toDate = singleDate;

    if (!toDate) {
      if (typeof req.query.to === 'string' && dateRegex.test(req.query.to)) {
        toDate = req.query.to;
      } else {
        const dt = new Date(`${fromDate}T00:00:00Z`);
        dt.setUTCDate(dt.getUTCDate() + 6);
        toDate = dt.toISOString().slice(0, 10);
      }
    }

    const schedule = await getEffectiveTimetable(req.user!.id, req.user!.role, fromDate, toDate);
    res.json({
      data: {
        from: fromDate,
        to: toDate,
        classes: schedule,
      },
    });
  }),
);

// POST /api/v1/timetable/exceptions (Publish faculty substitution / room change / cancellation)
timetableRouter.post(
  '/exceptions',
  authenticate,
  requireRole('TEACHER', 'ADMIN'),
  validateBody(createExceptionSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createExceptionSchema>;

    const slot = await prisma.timetableSlot.findUnique({
      where: { id: body.slotId },
      include: {
        offering: {
          include: {
            subject: true,
            enrollments: { select: { studentId: true } },
          },
        },
      },
    });
    if (!slot) throw Errors.notFound('Timetable slot not found');

    if (req.user!.role === 'TEACHER' && slot.offering.teacherId !== req.user!.id) {
      throw Errors.forbidden('You can only update timetable slots for your assigned classes');
    }

    let substituteTeacherName: string | null = null;
    if (body.exceptionType === 'SUBSTITUTION') {
      if (!body.substituteTeacherId) {
        throw Errors.badRequest('substituteTeacherId is required for a SUBSTITUTION');
      }
      const subTeacher = await prisma.user.findFirst({
        where: { id: body.substituteTeacherId, role: 'TEACHER', isActive: true },
      });
      if (!subTeacher) throw Errors.notFound('Substitute teacher not found');
      substituteTeacherName = subTeacher.fullName;
    }

    const exception = await prisma.timetableException.upsert({
      where: {
        slotId_effectiveDate: {
          slotId: slot.id,
          effectiveDate: body.effectiveDate,
        },
      },
      create: {
        slotId: slot.id,
        effectiveDate: body.effectiveDate,
        exceptionType: body.exceptionType,
        substituteTeacherId: body.substituteTeacherId ?? null,
        newRoom: body.newRoom ?? null,
        newStartTime: body.newStartTime ?? null,
        newEndTime: body.newEndTime ?? null,
        reason: body.reason,
        updatedById: req.user!.id,
      },
      update: {
        exceptionType: body.exceptionType,
        substituteTeacherId: body.substituteTeacherId ?? null,
        newRoom: body.newRoom ?? null,
        newStartTime: body.newStartTime ?? null,
        newEndTime: body.newEndTime ?? null,
        reason: body.reason,
        updatedById: req.user!.id,
        updatedAt: new Date(),
      },
      include: {
        substituteTeacher: { select: { id: true, fullName: true } },
      },
    });

    await appendAuditLog({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: `TIMETABLE_${body.exceptionType}`,
      entityType: 'TimetableException',
      entityId: exception.id,
      after: {
        slotId: slot.id,
        effectiveDate: body.effectiveDate,
        exceptionType: body.exceptionType,
        substituteTeacherId: body.substituteTeacherId,
        newRoom: body.newRoom,
      },
      reason: body.reason,
      ipAddress: req.ip,
    });

    const summaryText =
      body.exceptionType === 'SUBSTITUTION'
        ? `${slot.offering.subject.name} on ${body.effectiveDate} will be taken by ${substituteTeacherName}.`
        : body.exceptionType === 'ROOM_CHANGE'
          ? `${slot.offering.subject.name} on ${body.effectiveDate} moved to room ${body.newRoom ?? slot.room}.`
          : body.exceptionType === 'CANCELLED'
            ? `${slot.offering.subject.name} on ${body.effectiveDate} has been cancelled.`
            : `${slot.offering.subject.name} on ${body.effectiveDate} has been rescheduled.`;

    const studentIds = slot.offering.enrollments.map((e) => e.studentId);
    await createBulkNotifications(studentIds, {
      type: 'TIMETABLE_SUBSTITUTION',
      title: `Timetable Update: ${slot.offering.subject.code}`,
      body: `${summaryText} Reason: ${body.reason}`,
      metadata: { slotId: slot.id, effectiveDate: body.effectiveDate, exceptionId: exception.id },
    });

    if (body.substituteTeacherId) {
      await createNotification({
        userId: body.substituteTeacherId,
        type: 'TIMETABLE_SUBSTITUTION',
        title: `Faculty Substitution Assigned: ${slot.offering.subject.code}`,
        body: `You have been assigned to cover ${slot.offering.subject.name} on ${body.effectiveDate} (${body.newStartTime ?? slot.startTime}–${body.newEndTime ?? slot.endTime}, Room ${body.newRoom ?? slot.room}).`,
        metadata: { slotId: slot.id, effectiveDate: body.effectiveDate },
      });
    }

    res.status(201).json({ data: exception });
  }),
);
