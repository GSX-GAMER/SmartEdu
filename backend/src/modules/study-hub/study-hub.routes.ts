import fs from 'fs';
import { Router } from 'express';
import { z } from 'zod';
import { appendAuditLog } from '../../common/audit/audit.service';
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
import { env } from '../../config/env';

export const studyHubRouter = Router();

const resourceUpload = createUploadMiddleware('study-hub');

const createResourceSchema = z.object({
  category: z.enum(['TEACHER_NOTE', 'PYQ', 'STUDENT_SHARED_NOTE', 'DAILY_CLASS_NOTE']),
  title: z.string().min(2).max(200),
  description: z.string().max(1000).optional(),
  subjectId: z.string().min(1),
  semesterNumber: z.coerce.number().int().min(1).max(12).optional(),
  classGroupId: z.string().optional(),
  academicYear: z.string().max(20).optional(),
  lectureDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'lectureDate must be YYYY-MM-DD')
    .optional(),
  topicTag: z.string().max(100).optional(),
});

const reportSchema = z.object({
  reason: z.string().min(4).max(500),
});

const moderateSchema = z.object({
  moderationStatus: z.enum(['APPROVED', 'REJECTED']),
  reason: z.string().max(500).optional(),
});

// GET /api/v1/study-hub/resources
// Query: ?category=TEACHER_NOTE|PYQ|STUDENT_SHARED_NOTE|DAILY_CLASS_NOTE&subjectId=...&semester=5&academicYear=2025&lectureDate=YYYY-MM-DD&search=...
studyHubRouter.get(
  '/resources',
  authenticate,
  asyncHandler(async (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId : undefined;
    const semester = typeof req.query.semester === 'string' ? Number(req.query.semester) : undefined;
    const academicYear = typeof req.query.academicYear === 'string' ? req.query.academicYear : undefined;
    const lectureDate = typeof req.query.lectureDate === 'string' ? req.query.lectureDate : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : undefined;
    const includePending = req.query.includePending === 'true' && req.user!.role !== 'STUDENT';

    const resources = await prisma.studyResource.findMany({
      where: {
        ...(category ? { category } : {}),
        ...(subjectId ? { subjectId } : {}),
        ...(semester && !isNaN(semester) ? { semesterNumber: semester } : {}),
        ...(academicYear ? { academicYear } : {}),
        ...(lectureDate ? { lectureDate } : {}),
        ...(includePending ? {} : { moderationStatus: 'APPROVED' }),
        ...(search
          ? {
              OR: [
                { title: { contains: search } },
                { description: { contains: search } },
                { topicTag: { contains: search } },
              ],
            }
          : {}),
      },
      include: {
        subject: true,
        classGroup: true,
        uploadedBy: { select: { id: true, fullName: true, role: true } },
        _count: { select: { reports: true } },
      },
      orderBy: [{ lectureDate: 'desc' }, { createdAt: 'desc' }],
    });

    res.json({
      data: resources.map((r) => ({
        ...r,
        downloadUrl: `/api/v1/study-hub/resources/${r.id}/download`,
      })),
    });
  }),
);

// POST /api/v1/study-hub/resources (Multipart upload: field "file" + metadata)
studyHubRouter.post(
  '/resources',
  authenticate,
  resourceUpload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw Errors.badRequest('Please attach a study material file using form field "file"');
    }

    const fileKey = buildStorageKey('study-hub', req.file.filename);
    let parsed: z.infer<typeof createResourceSchema>;
    try {
      parsed = createResourceSchema.parse(req.body);
    } catch (err) {
      deleteStoredFile(fileKey);
      throw err;
    }

    const role = req.user!.role;
    if (role === 'STUDENT' && parsed.category !== 'STUDENT_SHARED_NOTE') {
      deleteStoredFile(fileKey);
      throw Errors.forbidden('Students can only upload to STUDENT_SHARED_NOTE');
    }

    if (parsed.category === 'DAILY_CLASS_NOTE' && !parsed.lectureDate) {
      deleteStoredFile(fileKey);
      throw Errors.badRequest('lectureDate (YYYY-MM-DD) is required for DAILY_CLASS_NOTE');
    }

    const subject = await prisma.subject.findUnique({
      where: { id: parsed.subjectId },
      include: { semester: true },
    });
    if (!subject) {
      deleteStoredFile(fileKey);
      throw Errors.notFound('Subject not found');
    }

    const moderationStatus =
      parsed.category === 'STUDENT_SHARED_NOTE' && env.REQUIRE_SHARED_NOTE_MODERATION
        ? 'PENDING'
        : 'APPROVED';

    const created = await prisma.studyResource.create({
      data: {
        category: parsed.category,
        title: parsed.title,
        description: parsed.description ?? null,
        subjectId: subject.id,
        semesterNumber: parsed.semesterNumber ?? subject.semester.number,
        classGroupId: parsed.classGroupId ?? null,
        academicYear: parsed.academicYear ?? subject.semester.academicYear,
        lectureDate: parsed.lectureDate ?? null,
        topicTag: parsed.topicTag ?? null,
        fileKey,
        originalFilename: req.file.originalname,
        mimeType: req.file.mimetype,
        fileSizeBytes: req.file.size,
        uploadedById: req.user!.id,
        moderationStatus,
      },
      include: {
        subject: true,
        uploadedBy: { select: { id: true, fullName: true, role: true } },
      },
    });

    res.status(201).json({
      data: {
        ...created,
        downloadUrl: `/api/v1/study-hub/resources/${created.id}/download`,
      },
    });
  }),
);

// GET /api/v1/study-hub/resources/:id/download
studyHubRouter.get(
  '/resources/:id/download',
  authenticate,
  asyncHandler(async (req, res) => {
    const resource = await prisma.studyResource.findUnique({
      where: { id: getParam(req, 'id') },
    });
    if (!resource) throw Errors.notFound('Study resource not found');

    if (
      resource.moderationStatus !== 'APPROVED' &&
      req.user!.role === 'STUDENT' &&
      resource.uploadedById !== req.user!.id
    ) {
      throw Errors.forbidden('This resource is pending moderation or unavailable');
    }

    const fullPath = resolveStoragePath(resource.fileKey);
    if (!fs.existsSync(fullPath)) {
      throw Errors.notFound('File not found in storage');
    }

    res.download(fullPath, resource.originalFilename);
  }),
);

// POST /api/v1/study-hub/resources/:id/report
studyHubRouter.post(
  '/resources/:id/report',
  authenticate,
  validateBody(reportSchema),
  asyncHandler(async (req, res) => {
    const { reason } = req.body as z.infer<typeof reportSchema>;
    const resource = await prisma.studyResource.findUnique({
      where: { id: getParam(req, 'id') },
    });
    if (!resource) throw Errors.notFound('Study resource not found');

    const report = await prisma.resourceReport.create({
      data: {
        resourceId: resource.id,
        reportedById: req.user!.id,
        reason,
      },
    });

    if (resource.category === 'STUDENT_SHARED_NOTE') {
      await prisma.studyResource.update({
        where: { id: resource.id },
        data: { moderationStatus: 'FLAGGED' },
      });
    }

    res.status(201).json({ data: report });
  }),
);

// PATCH /api/v1/study-hub/resources/:id/moderate
studyHubRouter.patch(
  '/resources/:id/moderate',
  authenticate,
  requireRole('TEACHER', 'ADMIN'),
  validateBody(moderateSchema),
  asyncHandler(async (req, res) => {
    const { moderationStatus, reason } = req.body as z.infer<typeof moderateSchema>;
    const resource = await prisma.studyResource.findUnique({
      where: { id: getParam(req, 'id') },
    });
    if (!resource) throw Errors.notFound('Study resource not found');

    const updated = await prisma.studyResource.update({
      where: { id: resource.id },
      data: { moderationStatus },
    });

    await prisma.resourceReport.updateMany({
      where: { resourceId: resource.id, status: 'OPEN' },
      data: { status: 'RESOLVED' },
    });

    await appendAuditLog({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: `STUDY_RESOURCE_${moderationStatus}`,
      entityType: 'StudyResource',
      entityId: resource.id,
      before: { moderationStatus: resource.moderationStatus },
      after: { moderationStatus: updated.moderationStatus },
      reason,
      ipAddress: req.ip,
    });

    res.json({ data: updated });
  }),
);
