import { Router } from 'express';
import { prisma } from '../../common/db/prisma';
import { Errors } from '../../common/errors/app-error';
import { authenticate, requireRole } from '../../common/middleware/auth';
import { asyncHandler, getParam } from '../../common/middleware/validate';

export const notificationsRouter = Router();

// GET /api/v1/notifications
notificationsRouter.get(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const unreadOnly = req.query.unreadOnly === 'true';

    const [items, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: {
          userId: req.user!.id,
          ...(unreadOnly ? { readAt: null } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      prisma.notification.count({
        where: { userId: req.user!.id, readAt: null },
      }),
    ]);

    res.json({
      data: {
        unreadCount,
        notifications: items.map((n) => ({
          id: n.id,
          type: n.type,
          title: n.title,
          body: n.body,
          metadata: JSON.parse(n.metadataJson || '{}'),
          isRead: n.readAt !== null,
          readAt: n.readAt,
          createdAt: n.createdAt,
        })),
      },
    });
  }),
);

// PATCH /api/v1/notifications/read-all
notificationsRouter.patch(
  '/read-all',
  authenticate,
  asyncHandler(async (req, res) => {
    const result = await prisma.notification.updateMany({
      where: { userId: req.user!.id, readAt: null },
      data: { readAt: new Date() },
    });
    res.json({ data: { markedReadCount: result.count } });
  }),
);

// PATCH /api/v1/notifications/:id/read
notificationsRouter.patch(
  '/:id/read',
  authenticate,
  asyncHandler(async (req, res) => {
    const existing = await prisma.notification.findFirst({
      where: { id: getParam(req, 'id'), userId: req.user!.id },
    });
    if (!existing) throw Errors.notFound('Notification not found');

    const updated = await prisma.notification.update({
      where: { id: existing.id },
      data: { readAt: existing.readAt ?? new Date() },
    });

    res.json({ data: updated });
  }),
);

// Audit logs router (Admin)
export const auditRouter = Router();

// GET /api/v1/admin/audit-logs
auditRouter.get(
  '/audit-logs',
  authenticate,
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const entityType = typeof req.query.entityType === 'string' ? req.query.entityType : undefined;

    const logs = await prisma.auditLog.findMany({
      where: entityType ? { entityType } : undefined,
      include: {
        actor: { select: { id: true, fullName: true, email: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    res.json({
      data: logs.map((l) => ({
        id: l.id,
        action: l.action,
        entityType: l.entityType,
        entityId: l.entityId,
        before: l.beforeJson ? JSON.parse(l.beforeJson) : null,
        after: l.afterJson ? JSON.parse(l.afterJson) : null,
        reason: l.reason,
        ipAddress: l.ipAddress,
        createdAt: l.createdAt,
        actor: l.actor,
      })),
    });
  }),
);
