import { prisma } from '../../common/db/prisma';
import { env } from '../../config/env';

const ATTENDED_STATUSES = new Set(['PRESENT', 'LATE', 'CORRECTED']);

export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function classesNeededForThreshold(
  attended: number,
  held: number,
  targetPercent: number,
): number {
  if (held === 0) return 0;
  const current = (attended / held) * 100;
  if (current >= targetPercent) return 0;
  const t = targetPercent / 100;
  if (t >= 1) return 0;
  // (attended + x) / (held + x) >= t  =>  x >= (t*held - attended) / (1 - t)
  return Math.max(0, Math.ceil((t * held - attended) / (1 - t)));
}

export async function computeStudentAttendanceSummary(studentId: string) {
  const threshold = env.LOW_ATTENDANCE_THRESHOLD;

  const enrollments = await prisma.enrollment.findMany({
    where: { studentId },
    include: {
      offering: {
        include: {
          subject: true,
          teacher: { select: { id: true, fullName: true } },
          attendanceSessions: {
            where: { status: { in: ['OPEN', 'CLOSED'] } },
            select: { id: true, status: true },
          },
        },
      },
    },
  });

  const allRecords = await prisma.attendanceRecord.findMany({
    where: { studentId },
    include: {
      session: {
        include: {
          offering: {
            include: {
              subject: true,
              timetableSlots: { take: 1 },
            },
          },
        },
      },
    },
    orderBy: { markedAt: 'desc' },
  });
  const recordBySession = new Map(allRecords.map((r) => [r.sessionId, r.status]));

  let totalHeld = 0;
  let totalAttended = 0;

  const subjects = enrollments.map((enrollment) => {
    const offering = enrollment.offering;
    const closedOrMarkedSessions = offering.attendanceSessions.filter(
      (s) => s.status === 'CLOSED' || recordBySession.has(s.id),
    );

    let classesHeld = 0;
    let classesAttended = 0;
    let classesPendingReview = 0;

    for (const session of closedOrMarkedSessions) {
      classesHeld += 1;
      const status = recordBySession.get(session.id);
      if (status && ATTENDED_STATUSES.has(status)) {
        classesAttended += 1;
      } else if (status === 'PENDING_REVIEW') {
        classesPendingReview += 1;
      }
    }

    const classesMissed = Math.max(0, classesHeld - classesAttended - classesPendingReview);
    const percentage =
      classesHeld === 0 ? 100 : Number(((classesAttended / classesHeld) * 100).toFixed(1));
    const isLowAttendance = classesHeld > 0 && percentage < threshold;
    const classesNeededToRecover = classesNeededForThreshold(
      classesAttended,
      classesHeld,
      threshold,
    );

    totalHeld += classesHeld;
    totalAttended += classesAttended;

    return {
      offeringId: offering.id,
      subjectId: offering.subject.id,
      subjectCode: offering.subject.code,
      subjectName: offering.subject.name,
      teacherName: offering.teacher.fullName,
      classesHeld,
      classesAttended,
      classesMissed,
      classesPendingReview,
      percentage,
      isLowAttendance,
      classesNeededToRecover,
      guidance: isLowAttendance
        ? `Attend the next ${classesNeededToRecover} consecutive class(es) to reach ${threshold}%.`
        : `On track (>= ${threshold}%).`,
    };
  });

  const overallPercentage =
    totalHeld === 0 ? 100 : Number(((totalAttended / totalHeld) * 100).toFixed(1));

  const recentLogs = allRecords.slice(0, 15).map((r) => ({
    id: r.id,
    sessionId: r.sessionId,
    subjectId: r.session.offering.subject.id,
    subjectCode: r.session.offering.subject.code,
    subjectName: r.session.offering.subject.name,
    room: r.session.offering.timetableSlots[0]?.room ?? 'Classroom',
    status: r.status,
    verificationMethod: r.verificationMethod,
    markedAt: r.markedAt,
    decisionReason: r.decisionReason,
  }));

  return {
    thresholdPercentage: threshold,
    overall: {
      classesHeld: totalHeld,
      classesAttended: totalAttended,
      classesMissed: Math.max(0, totalHeld - totalAttended),
      percentage: overallPercentage,
      isLowAttendance: totalHeld > 0 && overallPercentage < threshold,
      classesNeededToRecover: classesNeededForThreshold(totalAttended, totalHeld, threshold),
    },
    subjects,
    recentLogs,
  };
}
