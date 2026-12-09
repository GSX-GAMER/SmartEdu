import { prisma } from '../../common/db/prisma';
import { UserRole } from '../../common/middleware/auth';

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

// Convert JS getUTCDay() (0=Sun..6=Sat) to ISO dayOfWeek (1=Mon..7=Sun)
function getIsoDayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay();
  return day === 0 ? 7 : day;
}

function enumerateDates(fromDate: string, toDate: string): string[] {
  const result: string[] = [];
  const [fy, fm, fd] = fromDate.split('-').map(Number);
  const [ty, tm, td] = toDate.split('-').map(Number);
  const cursor = new Date(Date.UTC(fy, fm - 1, fd));
  const end = new Date(Date.UTC(ty, tm - 1, td));

  let guard = 0;
  while (cursor <= end && guard < 31) {
    result.push(toIsoDate(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    guard += 1;
  }
  return result;
}

export async function getEffectiveTimetable(
  userId: string,
  role: UserRole,
  fromDate: string,
  toDate: string,
) {
  let offeringIds: string[] = [];

  if (role === 'STUDENT') {
    const enrollments = await prisma.enrollment.findMany({
      where: { studentId: userId },
      select: { offeringId: true },
    });
    offeringIds = enrollments.map((e) => e.offeringId);
  } else if (role === 'TEACHER') {
    const taught = await prisma.courseOffering.findMany({
      where: { teacherId: userId },
      select: { id: true },
    });
    const subExceptions = await prisma.timetableException.findMany({
      where: {
        substituteTeacherId: userId,
        effectiveDate: { gte: fromDate, lte: toDate },
      },
      include: { slot: { select: { offeringId: true } } },
    });
    offeringIds = Array.from(
      new Set([...taught.map((o) => o.id), ...subExceptions.map((e) => e.slot.offeringId)]),
    );
  } else {
    const all = await prisma.courseOffering.findMany({ select: { id: true } });
    offeringIds = all.map((o) => o.id);
  }

  if (offeringIds.length === 0) {
    return [];
  }

  const slots = await prisma.timetableSlot.findMany({
    where: { offeringId: { in: offeringIds } },
    include: {
      offering: {
        include: {
          subject: true,
          classGroup: true,
          teacher: { select: { id: true, fullName: true, email: true } },
        },
      },
      exceptions: {
        where: { effectiveDate: { gte: fromDate, lte: toDate } },
        include: {
          substituteTeacher: { select: { id: true, fullName: true, email: true } },
          updatedBy: { select: { id: true, fullName: true } },
        },
      },
    },
    orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
  });

  const dates = enumerateDates(fromDate, toDate);
  const items: Array<Record<string, unknown>> = [];

  for (const dateStr of dates) {
    const isoDay = getIsoDayOfWeek(dateStr);
    const matchingSlots = slots.filter((s) => s.dayOfWeek === isoDay);

    for (const slot of matchingSlots) {
      const ex = slot.exceptions.find((e) => e.effectiveDate === dateStr);
      const effectiveTeacher = ex?.substituteTeacher ?? slot.offering.teacher;
      const effectiveRoom = ex?.newRoom ?? slot.room;
      const effectiveStart = ex?.newStartTime ?? slot.startTime;
      const effectiveEnd = ex?.newEndTime ?? slot.endTime;

      items.push({
        slotId: slot.id,
        date: dateStr,
        dayOfWeek: isoDay,
        startTime: effectiveStart,
        endTime: effectiveEnd,
        room: effectiveRoom,
        isCancelled: ex?.exceptionType === 'CANCELLED',
        offeringId: slot.offeringId,
        subject: {
          id: slot.offering.subject.id,
          code: slot.offering.subject.code,
          name: slot.offering.subject.name,
        },
        classGroup: {
          id: slot.offering.classGroup.id,
          name: slot.offering.classGroup.name,
        },
        teacher: effectiveTeacher,
        changeInfo: ex
          ? {
              isModified: true,
              exceptionId: ex.id,
              exceptionType: ex.exceptionType,
              originalTeacher: slot.offering.teacher,
              substituteTeacher: ex.substituteTeacher,
              originalRoom: slot.room,
              newRoom: ex.newRoom,
              originalStartTime: slot.startTime,
              originalEndTime: slot.endTime,
              reason: ex.reason,
              updatedBy: ex.updatedBy,
              updatedAt: ex.updatedAt,
            }
          : { isModified: false },
      });
    }
  }

  return items.sort((a, b) =>
    `${a.date}T${a.startTime}`.localeCompare(`${b.date}T${b.startTime}`),
  );
}
