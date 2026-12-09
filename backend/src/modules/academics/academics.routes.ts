import { Router } from 'express';
import { prisma } from '../../common/db/prisma';
import { Errors } from '../../common/errors/app-error';
import { authenticate, requireRole } from '../../common/middleware/auth';
import { asyncHandler, getParam } from '../../common/middleware/validate';

export const academicsRouter = Router();

// GET /api/v1/academics/offerings
academicsRouter.get(
  '/offerings',
  authenticate,
  asyncHandler(async (req, res) => {
    const { id, role } = req.user!;

    if (role === 'STUDENT') {
      const enrollments = await prisma.enrollment.findMany({
        where: { studentId: id },
        include: {
          offering: {
            include: {
              subject: { include: { semester: true } },
              classGroup: true,
              teacher: { select: { id: true, fullName: true, email: true, rollOrEmployeeId: true } },
            },
          },
        },
      });
      res.json({ data: enrollments.map((e) => e.offering) });
      return;
    }

    const offerings = await prisma.courseOffering.findMany({
      where: role === 'TEACHER' ? { teacherId: id } : undefined,
      include: {
        subject: { include: { semester: true } },
        classGroup: true,
        teacher: { select: { id: true, fullName: true, email: true, rollOrEmployeeId: true } },
        _count: { select: { enrollments: true, attendanceSessions: true, assignments: true } },
      },
      orderBy: { subject: { code: 'asc' } },
    });

    res.json({ data: offerings });
  }),
);

// GET /api/v1/academics/offerings/:id/roster
academicsRouter.get(
  '/offerings/:id/roster',
  authenticate,
  requireRole('TEACHER', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const offering = await prisma.courseOffering.findUnique({
      where: { id: getParam(req, 'id') },
      include: {
        subject: true,
        classGroup: true,
        enrollments: {
          include: {
            student: {
              select: {
                id: true,
                fullName: true,
                email: true,
                rollOrEmployeeId: true,
              },
            },
          },
          orderBy: { student: { rollOrEmployeeId: 'asc' } },
        },
      },
    });

    if (!offering) throw Errors.notFound('Course offering not found');
    if (req.user!.role === 'TEACHER' && offering.teacherId !== req.user!.id) {
      throw Errors.forbidden('You are not assigned to this course offering');
    }

    res.json({
      data: {
        offeringId: offering.id,
        subject: offering.subject,
        classGroup: offering.classGroup,
        students: offering.enrollments.map((e) => e.student),
      },
    });
  }),
);

// GET /api/v1/academics/subjects
academicsRouter.get(
  '/subjects',
  authenticate,
  asyncHandler(async (_req, res) => {
    const subjects = await prisma.subject.findMany({
      include: {
        department: true,
        semester: true,
      },
      orderBy: [{ semester: { number: 'asc' } }, { code: 'asc' }],
    });

    res.json({ data: subjects });
  }),
);

// GET /api/v1/academics/teachers (Helpful for timetable substitution dropdown)
academicsRouter.get(
  '/teachers',
  authenticate,
  requireRole('TEACHER', 'ADMIN'),
  asyncHandler(async (_req, res) => {
    const teachers = await prisma.user.findMany({
      where: { role: 'TEACHER', isActive: true },
      select: {
        id: true,
        fullName: true,
        email: true,
        rollOrEmployeeId: true,
        department: true,
      },
      orderBy: { fullName: 'asc' },
    });

    res.json({ data: teachers });
  }),
);
