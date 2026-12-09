import fs from 'fs';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../common/db/prisma';
import { Errors } from '../../common/errors/app-error';
import { authenticate, requireRole } from '../../common/middleware/auth';
import { asyncHandler, getParam, validateBody } from '../../common/middleware/validate';
import {
  buildStorageKey,
  createUploadMiddleware,
  deleteStoredFile,
  resolveStoragePath,
} from '../../common/storage/storage.service';
import { createBulkNotifications, createNotification } from '../notifications/notifications.service';

export const assignmentsRouter = Router();

const assignmentAttachmentUpload = createUploadMiddleware('assignments');
const submissionUpload = createUploadMiddleware('submissions');

const createAssignmentSchema = z.object({
  offeringId: z.string().min(1),
  title: z.string().min(2).max(200),
  instructions: z.string().min(2).max(4000),
  dueAt: z.string().datetime(),
  maxFileSizeMb: z.coerce.number().int().min(1).max(50).default(15),
  allowResubmission: z
    .union([z.boolean(), z.string()])
    .transform((v) => (typeof v === 'boolean' ? v : v.toLowerCase() === 'true'))
    .default(true),
  allowedMimeTypes: z.union([z.array(z.string()), z.string()]).optional(),
});

const reviewSubmissionSchema = z.object({
  grade: z.string().max(40).optional(),
  feedback: z.string().max(1000).optional(),
});

// GET /api/v1/assignments
assignmentsRouter.get(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const { id: userId, role } = req.user!;
    const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId : undefined;
    const offeringId = typeof req.query.offeringId === 'string' ? req.query.offeringId : undefined;

    let allowedOfferingIds: string[] | undefined;
    if (role === 'STUDENT') {
      const enrollments = await prisma.enrollment.findMany({
        where: { studentId: userId },
        select: { offeringId: true },
      });
      allowedOfferingIds = enrollments.map((e) => e.offeringId);
    } else if (role === 'TEACHER') {
      const offerings = await prisma.courseOffering.findMany({
        where: { teacherId: userId },
        select: { id: true },
      });
      allowedOfferingIds = offerings.map((o) => o.id);
    }

    const assignments = await prisma.assignment.findMany({
      where: {
        ...(allowedOfferingIds ? { offeringId: { in: allowedOfferingIds } } : {}),
        ...(offeringId ? { offeringId } : {}),
        ...(subjectId ? { offering: { subjectId } } : {}),
      },
      include: {
        offering: {
          include: {
            subject: true,
            classGroup: true,
            _count: { select: { enrollments: true } },
          },
        },
        teacher: { select: { id: true, fullName: true } },
        submissions:
          role === 'STUDENT'
            ? { where: { studentId: userId } }
            : { select: { id: true, status: true } },
      },
      orderBy: { dueAt: 'asc' },
    });

    const formatted = assignments.map((a) => {
      const base = {
        id: a.id,
        offeringId: a.offeringId,
        title: a.title,
        instructions: a.instructions,
        attachmentName: a.attachmentName,
        hasAttachment: Boolean(a.attachmentKey),
        issuedAt: a.issuedAt,
        dueAt: a.dueAt,
        allowedMimeTypes: JSON.parse(a.allowedMimeTypesJson),
        maxFileSizeMb: a.maxFileSizeMb,
        allowResubmission: a.allowResubmission,
        subject: a.offering.subject,
        classGroup: a.offering.classGroup,
        teacher: a.teacher,
      };

      if (role === 'STUDENT') {
        const mySub = a.submissions[0] as
          | { id: string; status: string; submittedAt?: Date; originalFilename?: string; grade?: string | null; feedback?: string | null }
          | undefined;
        return {
          ...base,
          mySubmission: mySub ?? null,
          myStatus: mySub ? mySub.status : 'PENDING',
        };
      }

      const totalEnrolled = a.offering._count.enrollments;
      const submittedCount = a.submissions.filter((s) => s.status === 'SUBMITTED').length;
      const lateCount = a.submissions.filter((s) => s.status === 'LATE').length;
      return {
        ...base,
        stats: {
          totalEnrolled,
          submitted: submittedCount,
          late: lateCount,
          pending: Math.max(0, totalEnrolled - submittedCount - lateCount),
        },
      };
    });

    res.json({ data: formatted });
  }),
);

// POST /api/v1/assignments (Teacher publishes an assignment; supports JSON or multipart with optional attachment)
assignmentsRouter.post(
  '/',
  authenticate,
  requireRole('TEACHER', 'ADMIN'),
  assignmentAttachmentUpload.single('attachment'),
  asyncHandler(async (req, res) => {
    const parsed = createAssignmentSchema.parse(req.body);

    const offering = await prisma.courseOffering.findUnique({
      where: { id: parsed.offeringId },
      include: {
        subject: true,
        enrollments: { select: { studentId: true } },
      },
    });
    if (!offering) {
      if (req.file) deleteStoredFile(buildStorageKey('assignments', req.file.filename));
      throw Errors.notFound('Course offering not found');
    }
    if (req.user!.role === 'TEACHER' && offering.teacherId !== req.user!.id) {
      if (req.file) deleteStoredFile(buildStorageKey('assignments', req.file.filename));
      throw Errors.forbidden('You can only create assignments for your assigned classes');
    }

    let allowedMimeTypes: string[] | undefined;
    if (Array.isArray(parsed.allowedMimeTypes)) {
      allowedMimeTypes = parsed.allowedMimeTypes;
    } else if (typeof parsed.allowedMimeTypes === 'string' && parsed.allowedMimeTypes.trim()) {
      allowedMimeTypes = parsed.allowedMimeTypes.split(',').map((s) => s.trim());
    }

    const attachmentKey = req.file ? buildStorageKey('assignments', req.file.filename) : null;

    const created = await prisma.assignment.create({
      data: {
        offeringId: offering.id,
        teacherId: req.user!.id,
        title: parsed.title,
        instructions: parsed.instructions,
        attachmentKey,
        attachmentName: req.file?.originalname ?? null,
        dueAt: new Date(parsed.dueAt),
        maxFileSizeMb: parsed.maxFileSizeMb,
        allowResubmission: parsed.allowResubmission,
        ...(allowedMimeTypes ? { allowedMimeTypesJson: JSON.stringify(allowedMimeTypes) } : {}),
      },
      include: {
        offering: { include: { subject: true, classGroup: true } },
      },
    });

    await createBulkNotifications(
      offering.enrollments.map((e) => e.studentId),
      {
        type: 'ASSIGNMENT_CREATED',
        title: `New Assignment: ${offering.subject.code}`,
        body: `"${created.title}" is due on ${created.dueAt.toUTCString()}.`,
        metadata: { assignmentId: created.id, offeringId: offering.id },
      },
    );

    res.status(201).json({ data: created });
  }),
);

// GET /api/v1/assignments/:id
assignmentsRouter.get(
  '/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const assignment = await prisma.assignment.findUnique({
      where: { id: getParam(req, 'id') },
      include: {
        offering: { include: { subject: true, classGroup: true } },
        teacher: { select: { id: true, fullName: true, email: true } },
        submissions:
          req.user!.role === 'STUDENT' ? { where: { studentId: req.user!.id } } : false,
      },
    });

    if (!assignment) throw Errors.notFound('Assignment not found');

    if (req.user!.role === 'STUDENT') {
      const enrolled = await prisma.enrollment.findUnique({
        where: {
          studentId_offeringId: {
            studentId: req.user!.id,
            offeringId: assignment.offeringId,
          },
        },
      });
      if (!enrolled) throw Errors.forbidden('You are not enrolled in this course');
    } else if (req.user!.role === 'TEACHER' && assignment.teacherId !== req.user!.id) {
      throw Errors.forbidden('You are not assigned to this course');
    }

    res.json({
      data: {
        ...assignment,
        allowedMimeTypes: JSON.parse(assignment.allowedMimeTypesJson),
      },
    });
  }),
);

// POST /api/v1/assignments/:id/submit (Student uploads assignment submission via multipart form-data "file")
assignmentsRouter.post(
  '/:id/submit',
  authenticate,
  requireRole('STUDENT'),
  submissionUpload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw Errors.badRequest('Please attach a file using form field "file"');
    }

    const uploadedKey = buildStorageKey('submissions', req.file.filename);
    const assignment = await prisma.assignment.findUnique({
      where: { id: getParam(req, 'id') },
      include: { offering: { include: { subject: true } } },
    });

    if (!assignment) {
      deleteStoredFile(uploadedKey);
      throw Errors.notFound('Assignment not found');
    }

    const enrolled = await prisma.enrollment.findUnique({
      where: {
        studentId_offeringId: {
          studentId: req.user!.id,
          offeringId: assignment.offeringId,
        },
      },
    });
    if (!enrolled) {
      deleteStoredFile(uploadedKey);
      throw Errors.forbidden('You are not enrolled in this course');
    }

    const maxBytes = assignment.maxFileSizeMb * 1024 * 1024;
    if (req.file.size > maxBytes) {
      deleteStoredFile(uploadedKey);
      throw Errors.badRequest(`File exceeds the ${assignment.maxFileSizeMb} MB limit for this assignment`);
    }

    const existing = await prisma.assignmentSubmission.findUnique({
      where: {
        assignmentId_studentId: {
          assignmentId: assignment.id,
          studentId: req.user!.id,
        },
      },
    });

    if (existing && !assignment.allowResubmission) {
      deleteStoredFile(uploadedKey);
      throw Errors.conflict('Resubmission is disabled for this assignment');
    }

    const now = new Date();
    const status = now <= assignment.dueAt ? 'SUBMITTED' : 'LATE';

    const submission = await prisma.assignmentSubmission.upsert({
      where: {
        assignmentId_studentId: {
          assignmentId: assignment.id,
          studentId: req.user!.id,
        },
      },
      create: {
        assignmentId: assignment.id,
        studentId: req.user!.id,
        fileKey: uploadedKey,
        originalFilename: req.file.originalname,
        mimeType: req.file.mimetype,
        fileSizeBytes: req.file.size,
        status,
        submittedAt: now,
      },
      update: {
        fileKey: uploadedKey,
        originalFilename: req.file.originalname,
        mimeType: req.file.mimetype,
        fileSizeBytes: req.file.size,
        status,
        submittedAt: now,
      },
    });

    if (existing && existing.fileKey !== uploadedKey) {
      deleteStoredFile(existing.fileKey);
    }

    await createNotification({
      userId: req.user!.id,
      type: 'SUBMISSION_CONFIRMED',
      title: `Submission Received: ${assignment.offering.subject.code}`,
      body: `Your submission for "${assignment.title}" was recorded as ${status}.`,
      metadata: { assignmentId: assignment.id, submissionId: submission.id, status },
    });

    res.status(201).json({ data: submission });
  }),
);

// GET /api/v1/assignments/:id/submissions (Teacher views Submitted, Late, Pending matrix)
assignmentsRouter.get(
  '/:id/submissions',
  authenticate,
  requireRole('TEACHER', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const assignment = await prisma.assignment.findUnique({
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
        submissions: true,
      },
    });

    if (!assignment) throw Errors.notFound('Assignment not found');
    if (req.user!.role === 'TEACHER' && assignment.teacherId !== req.user!.id) {
      throw Errors.forbidden('You can only view submissions for your own assignments');
    }

    const subMap = new Map(assignment.submissions.map((s) => [s.studentId, s]));

    const roster = assignment.offering.enrollments.map((e) => {
      const sub = subMap.get(e.studentId);
      return {
        student: e.student,
        status: sub ? sub.status : 'PENDING',
        submission: sub
          ? {
              id: sub.id,
              originalFilename: sub.originalFilename,
              mimeType: sub.mimeType,
              fileSizeBytes: sub.fileSizeBytes,
              submittedAt: sub.submittedAt,
              reviewedAt: sub.reviewedAt,
              grade: sub.grade,
              feedback: sub.feedback,
              downloadUrl: `/api/v1/assignments/submissions/${sub.id}/download`,
            }
          : null,
      };
    });

    const counts = {
      totalEnrolled: roster.length,
      submitted: roster.filter((r) => r.status === 'SUBMITTED').length,
      late: roster.filter((r) => r.status === 'LATE').length,
      pending: roster.filter((r) => r.status === 'PENDING').length,
    };

    res.json({
      data: {
        assignment: {
          id: assignment.id,
          title: assignment.title,
          dueAt: assignment.dueAt,
          subject: assignment.offering.subject,
          classGroup: assignment.offering.classGroup,
        },
        counts,
        roster,
      },
    });
  }),
);

// PATCH /api/v1/assignments/submissions/:submissionId/review
assignmentsRouter.patch(
  '/submissions/:submissionId/review',
  authenticate,
  requireRole('TEACHER', 'ADMIN'),
  validateBody(reviewSubmissionSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof reviewSubmissionSchema>;
    const submission = await prisma.assignmentSubmission.findUnique({
      where: { id: getParam(req, 'submissionId') },
      include: { assignment: true },
    });
    if (!submission) throw Errors.notFound('Submission not found');
    if (req.user!.role === 'TEACHER' && submission.assignment.teacherId !== req.user!.id) {
      throw Errors.forbidden('Not authorized to review this submission');
    }

    const updated = await prisma.assignmentSubmission.update({
      where: { id: submission.id },
      data: {
        grade: body.grade ?? submission.grade,
        feedback: body.feedback ?? submission.feedback,
        reviewedAt: new Date(),
      },
    });

    res.json({ data: updated });
  }),
);

// GET /api/v1/assignments/submissions/:submissionId/download
assignmentsRouter.get(
  '/submissions/:submissionId/download',
  authenticate,
  asyncHandler(async (req, res) => {
    const submission = await prisma.assignmentSubmission.findUnique({
      where: { id: getParam(req, 'submissionId') },
      include: { assignment: true },
    });
    if (!submission) throw Errors.notFound('Submission not found');

    const isOwner = req.user!.role === 'STUDENT' && submission.studentId === req.user!.id;
    const isTeacher = req.user!.role === 'TEACHER' && submission.assignment.teacherId === req.user!.id;
    const isAdmin = req.user!.role === 'ADMIN';

    if (!isOwner && !isTeacher && !isAdmin) {
      throw Errors.forbidden('Not authorized to download this submission');
    }

    const fullPath = resolveStoragePath(submission.fileKey);
    if (!fs.existsSync(fullPath)) {
      throw Errors.notFound('Submitted file is missing from storage');
    }

    res.download(fullPath, submission.originalFilename);
  }),
);
