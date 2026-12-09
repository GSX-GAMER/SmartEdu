import { prisma } from '../../common/db/prisma';

export interface NotificationPayload {
  userId: string;
  type:
    | 'TIMETABLE_SUBSTITUTION'
    | 'ASSIGNMENT_CREATED'
    | 'SUBMISSION_CONFIRMED'
    | 'LOW_ATTENDANCE_ALERT'
    | 'ATTENDANCE_CORRECTION'
    | 'EVENT_ANNOUNCED'
    | 'STUDY_RESOURCE_ADDED'
    | 'DEVICE_RECOVERY';
  title: string;
  body: string;
  metadata?: Record<string, unknown>;
}

export async function createNotification(payload: NotificationPayload): Promise<void> {
  await prisma.notification.create({
    data: {
      userId: payload.userId,
      type: payload.type,
      title: payload.title,
      body: payload.body,
      metadataJson: JSON.stringify(payload.metadata ?? {}),
    },
  });
}

export async function createBulkNotifications(
  userIds: string[],
  data: Omit<NotificationPayload, 'userId'>,
): Promise<void> {
  const uniqueIds = Array.from(new Set(userIds));
  if (uniqueIds.length === 0) return;

  await prisma.notification.createMany({
    data: uniqueIds.map((userId) => ({
      userId,
      type: data.type,
      title: data.title,
      body: data.body,
      metadataJson: JSON.stringify(data.metadata ?? {}),
    })),
  });
}
