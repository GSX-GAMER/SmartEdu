import { Router } from 'express';
import { prisma } from '../../common/db/prisma';
import { authenticate, requireRole } from '../../common/middleware/auth';
import { asyncHandler } from '../../common/middleware/validate';
import { computeStudentAttendanceSummary } from '../attendance/attendance.service';
import { getEffectiveTimetable } from '../timetable/timetable.service';

export const dashboardRouter = Router();

// GET /api/v1/dashboard/student
dashboardRouter.get(
  '/student',
  authenticate,
  requireRole('STUDENT'),
  asyncHandler(async (req, res) => {
    const studentId = req.user!.id;
    const today = new Date().toISOString().slice(0, 10);
    const now = new Date();

    const [attendanceSummary, todayTimetable, enrollments, upcomingEvents, unreadNotifications, recentNotifications] =
      await Promise.all([
        computeStudentAttendanceSummary(studentId),
        getEffectiveTimetable(studentId, 'STUDENT', today, today),
        prisma.enrollment.findMany({
          where: { studentId },
          select: { offeringId: true },
        }),
        prisma.institutionalEvent.findMany({
          where: { startsAt: { gte: now } },
          orderBy: { startsAt: 'asc' },
          take: 5,
        }),
        prisma.notification.count({
          where: { userId: studentId, readAt: null },
        }),
        prisma.notification.findMany({
          where: { userId: studentId },
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
      ]);

    const offeringIds = enrollments.map((e) => e.offeringId);
    const upcomingAssignmentsRaw = await prisma.assignment.findMany({
      where: {
        offeringId: { in: offeringIds },
        dueAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) },
      },
      include: {
        offering: { include: { subject: true } },
        submissions: { where: { studentId } },
      },
      orderBy: { dueAt: 'asc' },
      take: 6,
    });

    const upcomingAssignments = upcomingAssignmentsRaw.map((a) => ({
      id: a.id,
      title: a.title,
      dueAt: a.dueAt,
      subject: a.offering.subject,
      status: a.submissions[0]?.status ?? 'PENDING',
    }));

    const lowAttendanceAlerts = attendanceSummary.subjects.filter((s) => s.isLowAttendance);

    res.json({
      data: {
        date: today,
        attendance: attendanceSummary.overall,
        lowAttendanceAlerts,
        todayTimetable,
        upcomingAssignments,
        upcomingEvents,
        unreadNotificationCount: unreadNotifications,
        recentNotifications: recentNotifications.map((n) => ({
          id: n.id,
          type: n.type,
          title: n.title,
          body: n.body,
          isRead: n.readAt !== null,
          createdAt: n.createdAt,
        })),
      },
    });
  }),
);

// GET /api/v1/dashboard/teacher
dashboardRouter.get(
  '/teacher',
  authenticate,
  requireRole('TEACHER'),
  asyncHandler(async (req, res) => {
    const teacherId = req.user!.id;
    const today = new Date().toISOString().slice(0, 10);

    const [offerings, todayTimetable, activeSessions, recentAssignments, unreadNotifications] =
      await Promise.all([
        prisma.courseOffering.findMany({
          where: { teacherId },
          include: {
            subject: true,
            classGroup: true,
            _count: { select: { enrollments: true, attendanceSessions: true, assignments: true } },
          },
        }),
        getEffectiveTimetable(teacherId, 'TEACHER', today, today),
        prisma.attendanceSession.findMany({
          where: { teacherId, status: 'OPEN' },
          include: {
            offering: { include: { subject: true, classGroup: true } },
            _count: { select: { records: true } },
          },
        }),
        prisma.assignment.findMany({
          where: { teacherId },
          include: {
            offering: {
              include: {
                subject: true,
                _count: { select: { enrollments: true } },
              },
            },
            _count: { select: { submissions: true } },
          },
          orderBy: { dueAt: 'asc' },
          take: 5,
        }),
        prisma.notification.count({
          where: { userId: teacherId, readAt: null },
        }),
      ]);

    res.json({
      data: {
        date: today,
        assignedOfferings: offerings,
        todayTimetable,
        activeAttendanceSessions: activeSessions,
        recentAssignments: recentAssignments.map((a) => ({
          id: a.id,
          title: a.title,
          dueAt: a.dueAt,
          subject: a.offering.subject,
          submittedCount: a._count.submissions,
          totalEnrolled: a.offering._count.enrollments,
        })),
        unreadNotificationCount: unreadNotifications,
      },
    });
  }),
);

// GET /api/v1/dashboard/admin
dashboardRouter.get(
  '/admin',
  authenticate,
  requireRole('ADMIN'),
  asyncHandler(async (_req, res) => {
    const [students, teachers, subjects, openSessions, pendingRecoveries, recentAuditLogs] =
      await Promise.all([
        prisma.user.count({ where: { role: 'STUDENT', isActive: true } }),
        prisma.user.count({ where: { role: 'TEACHER', isActive: true } }),
        prisma.subject.count(),
        prisma.attendanceSession.count({ where: { status: 'OPEN' } }),
        prisma.deviceRecoveryRequest.count({ where: { status: 'PENDING' } }),
        prisma.auditLog.findMany({
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: { actor: { select: { id: true, fullName: true, role: true } } },
        }),
      ]);

    res.json({
      data: {
        counts: {
          students,
          teachers,
          subjects,
          openAttendanceSessions: openSessions,
          pendingDeviceRecoveries: pendingRecoveries,
        },
        recentAuditLogs,
      },
    });
  }),
);
