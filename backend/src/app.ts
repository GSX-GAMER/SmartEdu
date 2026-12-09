import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { errorHandler } from './common/middleware/error-handler';
import { corsOriginList, env } from './config/env';
import { openApiSpec } from './docs/openapi';
import { academicsRouter } from './modules/academics/academics.routes';
import { adminRouter } from './modules/admin/admin.routes';
import { assignmentsRouter } from './modules/assignments/assignments.routes';
import { attendanceRouter } from './modules/attendance/attendance.routes';
import { authRouter } from './modules/auth/auth.routes';
import { calendarRouter } from './modules/calendar/calendar.routes';
import { dashboardRouter } from './modules/dashboard/dashboard.routes';
import { auditRouter, notificationsRouter } from './modules/notifications/notifications.routes';
import { studyHubRouter } from './modules/study-hub/study-hub.routes';
import { timetableRouter } from './modules/timetable/timetable.routes';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (corsOriginList.includes('*') || corsOriginList.includes(origin)) {
          return callback(null, true);
        }
        // Allow any localhost/127.0.0.1 origin during local development for effortless frontend integration
        if (
          env.NODE_ENV === 'development' &&
          /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
        ) {
          return callback(null, true);
        }
        return callback(new Error(`CORS blocked for origin: ${origin}`));
      },
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Root Welcome Route
  app.get('/', (_req, res) => {
    res.json({
      service: 'SmartEdu Backend API',
      status: 'running',
      version: '1.0.0',
      links: {
        docs: '/docs',
        openApiSpec: '/docs.json',
        health: '/health',
        apiBase: '/api/v1',
      },
    });
  });

  // Health & Interactive API Docs
  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'smartedu-backend',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/docs.json', (_req, res) => {
    res.json(openApiSpec);
  });
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  // Versioned API v1 Routes
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/dashboard', dashboardRouter);
  app.use('/api/v1/academics', academicsRouter);
  app.use('/api/v1/attendance', attendanceRouter);
  app.use('/api/v1/timetable', timetableRouter);
  app.use('/api/v1/calendar', calendarRouter);
  app.use('/api/v1/assignments', assignmentsRouter);
  app.use('/api/v1/study-hub', studyHubRouter);
  app.use('/api/v1/notifications', notificationsRouter);
  app.use('/api/v1/admin', adminRouter);
  app.use('/api/v1/admin', auditRouter);

  // 404 Handler
  app.use((req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: `Route ${req.method} ${req.originalUrl} not found`,
      },
    });
  });

  app.use(errorHandler);
  return app;
}
