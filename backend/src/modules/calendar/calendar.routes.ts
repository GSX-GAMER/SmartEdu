import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../common/db/prisma';
import { Errors } from '../../common/errors/app-error';
import { authenticate, requireRole } from '../../common/middleware/auth';
import { asyncHandler, getParam, validateBody } from '../../common/middleware/validate';
import { createBulkNotifications } from '../notifications/notifications.service';

export const calendarRouter = Router();

const createInstitutionalEventSchema = z.object({
  title: z.string().min(2).max(160),
  description: z.string().max(1000).optional(),
  eventType: z.enum(['EXAM', 'HOLIDAY', 'EVENT', 'DEADLINE', 'ANNOUNCEMENT']),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime().optional(),
  scopeType: z.enum(['COLLEGE', 'DEPARTMENT', 'SEMESTER', 'CLASS_GROUP']).default('COLLEGE'),
  scopeId: z.string().optional(),
});

const personalEventSchema = z.object({
  title: z.string().min(1).max(160),
  notes: z.string().max(1000).optional(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime().optional(),
  reminderMinutesBefore: z.number().int().min(0).max(10080).optional(),
});

// GET /api/v1/calendar/institutional
calendarRouter.get(
  '/institutional',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { classGroup: true },
    });

    const from = typeof req.query.from === 'string' ? new Date(req.query.from) : undefined;
    const to = typeof req.query.to === 'string' ? new Date(req.query.to) : undefined;
    const eventType = typeof req.query.type === 'string' ? req.query.type : undefined;

    const events = await prisma.institutionalEvent.findMany({
      where: {
        ...(eventType ? { eventType } : {}),
        ...(from && !isNaN(from.getTime()) ? { startsAt: { gte: from } } : {}),
        ...(to && !isNaN(to.getTime()) ? { startsAt: { lte: to } } : {}),
        OR: [
          { scopeType: 'COLLEGE' },
          ...(user?.departmentId ? [{ scopeType: 'DEPARTMENT', scopeId: user.departmentId }] : []),
          ...(user?.classGroup?.semesterId
            ? [{ scopeType: 'SEMESTER', scopeId: user.classGroup.semesterId }]
            : []),
          ...(user?.classGroupId ? [{ scopeType: 'CLASS_GROUP', scopeId: user.classGroupId }] : []),
        ],
      },
      include: {
        createdBy: { select: { id: true, fullName: true, role: true } },
      },
      orderBy: { startsAt: 'asc' },
    });

    res.json({
      data: events.map((ev) => ({
        ...ev,
        source: 'INSTITUTIONAL',
        isPrivate: false,
      })),
    });
  }),
);

// POST /api/v1/calendar/institutional
calendarRouter.post(
  '/institutional',
  authenticate,
  requireRole('ADMIN', 'TEACHER'),
  validateBody(createInstitutionalEventSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createInstitutionalEventSchema>;

    const event = await prisma.institutionalEvent.create({
      data: {
        title: body.title,
        description: body.description ?? null,
        eventType: body.eventType,
        startsAt: new Date(body.startsAt),
        endsAt: body.endsAt ? new Date(body.endsAt) : null,
        scopeType: body.scopeType,
        scopeId: body.scopeId ?? null,
        createdById: req.user!.id,
      },
    });

    // Notify targeted students
    const targetUsers = await prisma.user.findMany({
      where: {
        isActive: true,
        role: 'STUDENT',
        ...(body.scopeType === 'DEPARTMENT' && body.scopeId ? { departmentId: body.scopeId } : {}),
        ...(body.scopeType === 'CLASS_GROUP' && body.scopeId ? { classGroupId: body.scopeId } : {}),
      },
      select: { id: true },
    });

    await createBulkNotifications(
      targetUsers.map((u) => u.id),
      {
        type: 'EVENT_ANNOUNCED',
        title: `${body.eventType}: ${body.title}`,
        body: body.description ?? `Scheduled for ${new Date(body.startsAt).toDateString()}.`,
        metadata: { eventId: event.id, eventType: body.eventType },
      },
    );

    res.status(201).json({ data: { ...event, source: 'INSTITUTIONAL', isPrivate: false } });
  }),
);

// --- PRIVATE PERSONAL CALENDAR (Strictly owner-isolated) ---

// GET /api/v1/calendar/personal
calendarRouter.get(
  '/personal',
  authenticate,
  asyncHandler(async (req, res) => {
    const events = await prisma.personalEvent.findMany({
      where: { ownerUserId: req.user!.id },
      orderBy: { startsAt: 'asc' },
    });

    res.json({
      data: events.map((ev) => ({
        ...ev,
        source: 'PERSONAL',
      })),
    });
  }),
);

// POST /api/v1/calendar/personal
calendarRouter.post(
  '/personal',
  authenticate,
  validateBody(personalEventSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof personalEventSchema>;
    const created = await prisma.personalEvent.create({
      data: {
        ownerUserId: req.user!.id,
        title: body.title,
        notes: body.notes ?? null,
        startsAt: new Date(body.startsAt),
        endsAt: body.endsAt ? new Date(body.endsAt) : null,
        reminderMinutesBefore: body.reminderMinutesBefore ?? null,
        isPrivate: true,
      },
    });

    res.status(201).json({ data: { ...created, source: 'PERSONAL' } });
  }),
);

// PATCH /api/v1/calendar/personal/:id
calendarRouter.patch(
  '/personal/:id',
  authenticate,
  validateBody(personalEventSchema.partial()),
  asyncHandler(async (req, res) => {
    const existing = await prisma.personalEvent.findFirst({
      where: { id: getParam(req, 'id'), ownerUserId: req.user!.id },
    });
    if (!existing) throw Errors.notFound('Personal event not found');

    const body = req.body as Partial<z.infer<typeof personalEventSchema>>;
    const updated = await prisma.personalEvent.update({
      where: { id: existing.id },
      data: {
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.notes !== undefined ? { notes: body.notes } : {}),
        ...(body.startsAt !== undefined ? { startsAt: new Date(body.startsAt) } : {}),
        ...(body.endsAt !== undefined ? { endsAt: new Date(body.endsAt) } : {}),
        ...(body.reminderMinutesBefore !== undefined
          ? { reminderMinutesBefore: body.reminderMinutesBefore }
          : {}),
      },
    });

    res.json({ data: { ...updated, source: 'PERSONAL' } });
  }),
);

// DELETE /api/v1/calendar/personal/:id
calendarRouter.delete(
  '/personal/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const existing = await prisma.personalEvent.findFirst({
      where: { id: getParam(req, 'id'), ownerUserId: req.user!.id },
    });
    if (!existing) throw Errors.notFound('Personal event not found');

    await prisma.personalEvent.delete({ where: { id: existing.id } });
    res.json({ data: { deleted: true, id: existing.id } });
  }),
);
