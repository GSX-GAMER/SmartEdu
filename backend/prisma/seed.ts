import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { writeSampleFileIfMissing } from '../src/common/storage/storage.service';

const prisma = new PrismaClient();

function daysFromNow(days: number, hour = 10): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(hour, 0, 0, 0);
  return d;
}

function isoDateOffset(days: number): string {
  return daysFromNow(days).toISOString().slice(0, 10);
}

async function main() {
  console.log('Seeding SmartEdu database...');

  // Clean slate for deterministic re-seeding
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.resourceReport.deleteMany();
  await prisma.studyResource.deleteMany();
  await prisma.assignmentSubmission.deleteMany();
  await prisma.assignment.deleteMany();
  await prisma.personalEvent.deleteMany();
  await prisma.institutionalEvent.deleteMany();
  await prisma.timetableException.deleteMany();
  await prisma.timetableSlot.deleteMany();
  await prisma.attendanceRecord.deleteMany();
  await prisma.attendanceSession.deleteMany();
  await prisma.enrollment.deleteMany();
  await prisma.courseOffering.deleteMany();
  await prisma.deviceRecoveryRequest.deleteMany();
  await prisma.deviceCredential.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
  await prisma.subject.deleteMany();
  await prisma.classGroup.deleteMany();
  await prisma.semester.deleteMany();
  await prisma.course.deleteMany();
  await prisma.department.deleteMany();

  const passwordHash = await bcrypt.hash('SmartEdu@123', 10);

  // 1. Academic Hierarchy
  const cseDept = await prisma.department.create({
    data: { code: 'CSE', name: 'Computer Science & Engineering' },
  });

  const btechCse = await prisma.course.create({
    data: {
      code: 'BTECH-CSE',
      name: 'B.Tech Computer Science',
      departmentId: cseDept.id,
    },
  });

  const sem5 = await prisma.semester.create({
    data: {
      courseId: btechCse.id,
      number: 5,
      academicYear: '2026-2027',
      isCurrent: true,
    },
  });

  const classCseA = await prisma.classGroup.create({
    data: {
      semesterId: sem5.id,
      name: 'CSE-A',
    },
  });

  const [dsa, dbms, osSubj, cnSubj] = await Promise.all([
    prisma.subject.create({
      data: {
        code: 'CS501',
        name: 'Data Structures & Algorithms',
        credits: 4,
        departmentId: cseDept.id,
        semesterId: sem5.id,
      },
    }),
    prisma.subject.create({
      data: {
        code: 'CS502',
        name: 'Database Management Systems',
        credits: 4,
        departmentId: cseDept.id,
        semesterId: sem5.id,
      },
    }),
    prisma.subject.create({
      data: {
        code: 'CS503',
        name: 'Operating Systems',
        credits: 3,
        departmentId: cseDept.id,
        semesterId: sem5.id,
      },
    }),
    prisma.subject.create({
      data: {
        code: 'CS504',
        name: 'Computer Networks',
        credits: 3,
        departmentId: cseDept.id,
        semesterId: sem5.id,
      },
    }),
  ]);

  // 2. Demo Users (Admin, 2 Teachers, 3 Students)
  const admin = await prisma.user.create({
    data: {
      email: 'admin@smartedu.edu',
      rollOrEmployeeId: 'ADM001',
      fullName: 'Dr. Kavita Rao',
      passwordHash,
      role: 'ADMIN',
      departmentId: cseDept.id,
    },
  });

  const teacher1 = await prisma.user.create({
    data: {
      email: 'prof.sharma@smartedu.edu',
      rollOrEmployeeId: 'TCH001',
      fullName: 'Dr. Priya Sharma',
      passwordHash,
      role: 'TEACHER',
      departmentId: cseDept.id,
    },
  });

  const teacher2 = await prisma.user.create({
    data: {
      email: 'prof.mehta@smartedu.edu',
      rollOrEmployeeId: 'TCH002',
      fullName: 'Prof. Arjun Mehta',
      passwordHash,
      role: 'TEACHER',
      departmentId: cseDept.id,
    },
  });

  const [student1, student2, student3] = await Promise.all([
    prisma.user.create({
      data: {
        email: 'student1@smartedu.edu',
        rollOrEmployeeId: 'CSE2024001',
        fullName: 'Aarav Verma',
        passwordHash,
        role: 'STUDENT',
        departmentId: cseDept.id,
        classGroupId: classCseA.id,
      },
    }),
    prisma.user.create({
      data: {
        email: 'student2@smartedu.edu',
        rollOrEmployeeId: 'CSE2024002',
        fullName: 'Ananya Nair',
        passwordHash,
        role: 'STUDENT',
        departmentId: cseDept.id,
        classGroupId: classCseA.id,
      },
    }),
    prisma.user.create({
      data: {
        email: 'student3@smartedu.edu',
        rollOrEmployeeId: 'CSE2024003',
        fullName: 'Rohan Kulkarni',
        passwordHash,
        role: 'STUDENT',
        departmentId: cseDept.id,
        classGroupId: classCseA.id,
      },
    }),
  ]);

  const students = [student1, student2, student3];

  // 3. Course Offerings & Enrolments
  const [offDsa, offDbms, offOs, offCn] = await Promise.all([
    prisma.courseOffering.create({
      data: {
        subjectId: dsa.id,
        classGroupId: classCseA.id,
        teacherId: teacher1.id,
        academicYear: '2026-2027',
      },
    }),
    prisma.courseOffering.create({
      data: {
        subjectId: dbms.id,
        classGroupId: classCseA.id,
        teacherId: teacher1.id,
        academicYear: '2026-2027',
      },
    }),
    prisma.courseOffering.create({
      data: {
        subjectId: osSubj.id,
        classGroupId: classCseA.id,
        teacherId: teacher2.id,
        academicYear: '2026-2027',
      },
    }),
    prisma.courseOffering.create({
      data: {
        subjectId: cnSubj.id,
        classGroupId: classCseA.id,
        teacherId: teacher2.id,
        academicYear: '2026-2027',
      },
    }),
  ]);

  const offerings = [offDsa, offDbms, offOs, offCn];
  for (const offering of offerings) {
    for (const student of students) {
      await prisma.enrollment.create({
        data: { studentId: student.id, offeringId: offering.id },
      });
    }
  }

  // 4. Historical Attendance Sessions (gives realistic % and a low-attendance warning in OS for Student 1)
  const createPastSession = async (
    offeringId: string,
    teacherId: string,
    daysAgo: number,
    statuses: [string, string, string],
  ) => {
    const startedAt = daysFromNow(-daysAgo, 9);
    const closedAt = new Date(startedAt.getTime() + 45 * 60000);
    const session = await prisma.attendanceSession.create({
      data: {
        offeringId,
        teacherId,
        status: 'CLOSED',
        startedAt,
        closedAt,
      },
    });
    for (let i = 0; i < students.length; i++) {
      await prisma.attendanceRecord.create({
        data: {
          sessionId: session.id,
          studentId: students[i].id,
          status: statuses[i],
          markedAt: startedAt,
          verificationMethod: statuses[i] === 'ABSENT' ? 'MANUAL' : 'QR_BASIC',
          decisionReason:
            statuses[i] === 'ABSENT'
              ? 'No verified scan before session closed'
              : 'Attendance verified and recorded successfully.',
        },
      });
    }
  };

  // DSA: Student1 4/4 (100%)
  await createPastSession(offDsa.id, teacher1.id, 10, ['PRESENT', 'PRESENT', 'PRESENT']);
  await createPastSession(offDsa.id, teacher1.id, 8, ['PRESENT', 'PRESENT', 'ABSENT']);
  await createPastSession(offDsa.id, teacher1.id, 5, ['PRESENT', 'LATE', 'PRESENT']);
  await createPastSession(offDsa.id, teacher1.id, 2, ['PRESENT', 'PRESENT', 'PRESENT']);

  // DBMS: Student1 3/4 (75%)
  await createPastSession(offDbms.id, teacher1.id, 9, ['PRESENT', 'PRESENT', 'PRESENT']);
  await createPastSession(offDbms.id, teacher1.id, 6, ['ABSENT', 'PRESENT', 'PRESENT']);
  await createPastSession(offDbms.id, teacher1.id, 4, ['PRESENT', 'PRESENT', 'ABSENT']);
  await createPastSession(offDbms.id, teacher1.id, 1, ['PRESENT', 'PRESENT', 'PRESENT']);

  // OS: Student1 2/4 (50% -> triggers Low Attendance Alert!)
  await createPastSession(offOs.id, teacher2.id, 9, ['ABSENT', 'PRESENT', 'PRESENT']);
  await createPastSession(offOs.id, teacher2.id, 7, ['PRESENT', 'PRESENT', 'PRESENT']);
  await createPastSession(offOs.id, teacher2.id, 4, ['ABSENT', 'PRESENT', 'ABSENT']);
  await createPastSession(offOs.id, teacher2.id, 1, ['PRESENT', 'PRESENT', 'PRESENT']);

  // CN: Student1 3/3 (100%)
  await createPastSession(offCn.id, teacher2.id, 8, ['PRESENT', 'PRESENT', 'PRESENT']);
  await createPastSession(offCn.id, teacher2.id, 5, ['PRESENT', 'ABSENT', 'PRESENT']);
  await createPastSession(offCn.id, teacher2.id, 2, ['PRESENT', 'PRESENT', 'PRESENT']);

  // Live OPEN classroom session for demo QR / 6-digit code check-in (Code: 482910)
  await prisma.attendanceSession.create({
    data: {
      offeringId: offDsa.id,
      teacherId: teacher1.id,
      status: 'OPEN',
      shortCode: '482910',
      qrTtlSeconds: 30,
    },
  });

  // 5. Weekly Timetable (Mon=1 .. Sat=6 so today always shows classes)
  const slotDefs = [
    { offeringId: offDsa.id, days: [1, 2, 4, 6], startTime: '09:00', endTime: '10:00', room: 'CS-101' },
    { offeringId: offDbms.id, days: [1, 2, 3, 5], startTime: '10:15', endTime: '11:15', room: 'CS-102' },
    { offeringId: offOs.id, days: [1, 3, 4, 5], startTime: '11:30', endTime: '12:30', room: 'CS-204' },
    { offeringId: offCn.id, days: [2, 3, 4, 6], startTime: '14:00', endTime: '15:00', room: 'LAB-3' },
  ];

  let firstSlotId = '';
  for (const def of slotDefs) {
    for (const dayOfWeek of def.days) {
      const slot = await prisma.timetableSlot.create({
        data: {
          offeringId: def.offeringId,
          dayOfWeek,
          startTime: def.startTime,
          endTime: def.endTime,
          room: def.room,
        },
      });
      if (!firstSlotId) firstSlotId = slot.id;
    }
  }

  // Sample timetable substitution tomorrow if matching day, or next Monday
  const tomorrowIso = isoDateOffset(1);
  if (firstSlotId) {
    await prisma.timetableException.create({
      data: {
        slotId: firstSlotId,
        effectiveDate: tomorrowIso,
        exceptionType: 'SUBSTITUTION',
        substituteTeacherId: teacher2.id,
        newRoom: 'CS-105',
        reason: 'Dr. Priya Sharma attending faculty seminar',
        updatedById: admin.id,
      },
    });
  }

  // 6. Institutional & Personal Calendar Events
  await prisma.institutionalEvent.createMany({
    data: [
      {
        title: 'Mid-Semester Examinations Begin',
        description: 'Semester 5 Mid-Term exams across all CSE subjects. Carry student ID cards.',
        eventType: 'EXAM',
        startsAt: daysFromNow(12, 9),
        endsAt: daysFromNow(17, 17),
        scopeType: 'DEPARTMENT',
        scopeId: cseDept.id,
        createdById: admin.id,
      },
      {
        title: 'SmartEdu Campus Hackathon Demo Day',
        description: 'Live project showcase in Main Auditorium.',
        eventType: 'EVENT',
        startsAt: daysFromNow(5, 10),
        endsAt: daysFromNow(5, 18),
        scopeType: 'COLLEGE',
        createdById: admin.id,
      },
      {
        title: 'Winter Break Holiday',
        description: 'College remains closed for winter break.',
        eventType: 'HOLIDAY',
        startsAt: daysFromNow(20, 0),
        endsAt: daysFromNow(25, 23),
        scopeType: 'COLLEGE',
        createdById: admin.id,
      },
    ],
  });

  await prisma.personalEvent.create({
    data: {
      ownerUserId: student1.id,
      title: 'Revise B-Trees & Normalization for DBMS',
      notes: 'Private study reminder before quiz.',
      startsAt: daysFromNow(2, 18),
      reminderMinutesBefore: 30,
      isPrivate: true,
    },
  });

  // 7. Assignments
  const a1 = await prisma.assignment.create({
    data: {
      offeringId: offDsa.id,
      teacherId: teacher1.id,
      title: 'Graph Traversal & Shortest Path Implementation',
      instructions:
        'Implement BFS, DFS, and Dijkstra algorithm. Upload your report and complexity analysis as a PDF.',
      dueAt: daysFromNow(4, 23),
      maxFileSizeMb: 15,
      allowResubmission: true,
    },
  });

  await prisma.assignment.create({
    data: {
      offeringId: offDbms.id,
      teacherId: teacher1.id,
      title: 'ER Diagram & 3NF Schema Design',
      instructions: 'Design a normalized relational schema for a college library management system.',
      dueAt: daysFromNow(7, 23),
      maxFileSizeMb: 15,
      allowResubmission: true,
    },
  });

  const a3 = await prisma.assignment.create({
    data: {
      offeringId: offOs.id,
      teacherId: teacher2.id,
      title: 'CPU Scheduling Simulator',
      instructions: 'Implement Round Robin and Priority Scheduling simulator and upload PDF report.',
      dueAt: daysFromNow(-2, 23),
      maxFileSizeMb: 15,
      allowResubmission: false,
    },
  });

  const a4 = await prisma.assignment.create({
    data: {
      offeringId: offCn.id,
      teacherId: teacher2.id,
      title: 'Socket Programming Lab',
      instructions: 'Build a multi-client TCP echo server and submit packet capture analysis.',
      dueAt: daysFromNow(-5, 23),
      maxFileSizeMb: 15,
      allowResubmission: false,
    },
  });

  // Seed submitted + graded samples for student1 and student2
  const sampleSubKey = 'submissions/sample-ananya-dsa.txt';
  const sampleSubSize = writeSampleFileIfMissing(
    sampleSubKey,
    'SmartEdu Sample Assignment Submission\nStudent: Ananya Nair (CSE2024002)\nTopic: Graph Traversal & Dijkstra\n',
  );
  const sampleOsKey = 'submissions/sample-aarav-os.txt';
  const sampleOsSize = writeSampleFileIfMissing(
    sampleOsKey,
    'SmartEdu Sample OS Scheduler Submission\nStudent: Aarav Verma (CSE2024001)\n',
  );
  const sampleCnKey = 'submissions/sample-aarav-cn.txt';
  const sampleCnSize = writeSampleFileIfMissing(
    sampleCnKey,
    'SmartEdu Sample Socket Programming Submission\nStudent: Aarav Verma (CSE2024001)\n',
  );
  await prisma.assignmentSubmission.createMany({
    data: [
      {
        assignmentId: a1.id,
        studentId: student2.id,
        fileKey: sampleSubKey,
        originalFilename: 'ananya-graph-report.txt',
        mimeType: 'text/plain',
        fileSizeBytes: sampleSubSize,
        status: 'SUBMITTED',
      },
      {
        assignmentId: a3.id,
        studentId: student1.id,
        fileKey: sampleOsKey,
        originalFilename: 'os_scheduler_report.txt',
        mimeType: 'text/plain',
        fileSizeBytes: sampleOsSize,
        status: 'SUBMITTED',
        submittedAt: daysFromNow(-3, 16),
      },
      {
        assignmentId: a4.id,
        studentId: student1.id,
        fileKey: sampleCnKey,
        originalFilename: 'tcp_socket_lab.txt',
        mimeType: 'text/plain',
        fileSizeBytes: sampleCnSize,
        status: 'SUBMITTED',
        submittedAt: daysFromNow(-6, 15),
        reviewedAt: daysFromNow(-4, 11),
        grade: '19 / 20',
        feedback: 'Clean socket handling and clear Wireshark trace analysis.',
      },
    ],
  });

  // 8. Study Hub Resources (Teacher Notes, PYQs, Daily Class Notes, Student Shared Notes)
  const sampleResources = [
    {
      category: 'TEACHER_NOTE',
      title: 'Unit 2: Trees, Heaps & Priority Queues',
      description: 'Official lecture slides and complexity summary for CS501.',
      subjectId: dsa.id,
      semesterNumber: 5,
      academicYear: '2026-2027',
      topicTag: 'Trees & Heaps',
      fileKey: 'study-hub/sample-dsa-trees.txt',
      originalFilename: 'CS501-Unit2-Trees-Heaps.txt',
      content: 'CS501 Data Structures & Algorithms - Unit 2 Notes: Binary Search Trees, AVL Rotations, Min/Max Heaps.\n',
      uploadedById: teacher1.id,
    },
    {
      category: 'PYQ',
      title: 'CS502 DBMS End-Semester Question Paper (2025)',
      description: 'Previous year university exam paper with section breakdown.',
      subjectId: dbms.id,
      semesterNumber: 5,
      academicYear: '2025',
      topicTag: 'End-Sem Exam',
      fileKey: 'study-hub/sample-dbms-pyq-2025.txt',
      originalFilename: 'CS502-PYQ-2025.txt',
      content: 'CS502 DBMS 2025 Question Paper\nQ1. Explain BCNF vs 3NF with an example.\nQ2. Describe ACID properties and 2PL.\n',
      uploadedById: admin.id,
    },
    {
      category: 'DAILY_CLASS_NOTE',
      title: 'Whiteboard Capture: CPU Scheduling Algorithms',
      description: 'Saved classroom smartboard diagrams covering FCFS, SJF, and Round Robin.',
      subjectId: osSubj.id,
      semesterNumber: 5,
      classGroupId: classCseA.id,
      academicYear: '2026-2027',
      lectureDate: isoDateOffset(-1),
      topicTag: 'CPU Scheduling',
      fileKey: 'study-hub/sample-os-whiteboard.txt',
      originalFilename: `OS-Whiteboard-${isoDateOffset(-1)}.txt`,
      content: 'Classroom Whiteboard Capture - Operating Systems\nGantt charts for Round Robin (Quantum = 4ms) and SRTF.\n',
      uploadedById: teacher2.id,
    },
    {
      category: 'STUDENT_SHARED_NOTE',
      title: 'Quick Revision Cheat Sheet: TCP vs UDP & Subnetting',
      description: 'Handy exam revision sheet shared by Ananya Nair.',
      subjectId: cnSubj.id,
      semesterNumber: 5,
      academicYear: '2026-2027',
      topicTag: 'Transport Layer',
      fileKey: 'study-hub/sample-cn-shared-notes.txt',
      originalFilename: 'CN-TCP-UDP-Cheatsheet.txt',
      content: 'Computer Networks Quick Revision\nTCP: Connection-oriented, reliable, 3-way handshake.\nUDP: Connectionless, low overhead.\n',
      uploadedById: student2.id,
    },
  ];

  for (const resItem of sampleResources) {
    const size = writeSampleFileIfMissing(resItem.fileKey, resItem.content);
    await prisma.studyResource.create({
      data: {
        category: resItem.category,
        title: resItem.title,
        description: resItem.description,
        subjectId: resItem.subjectId,
        semesterNumber: resItem.semesterNumber,
        classGroupId: resItem.classGroupId ?? null,
        academicYear: resItem.academicYear,
        lectureDate: resItem.lectureDate ?? null,
        topicTag: resItem.topicTag,
        fileKey: resItem.fileKey,
        originalFilename: resItem.originalFilename,
        mimeType: 'text/plain',
        fileSizeBytes: size,
        uploadedById: resItem.uploadedById,
        moderationStatus: 'APPROVED',
      },
    });
  }

  // 9. Welcome & Sample Notifications
  await prisma.notification.createMany({
    data: [
      {
        userId: student1.id,
        type: 'LOW_ATTENDANCE_ALERT',
        title: 'Low Attendance Alert: CS503',
        body: 'Your attendance in Operating Systems is 50.0% (below 75%). Attend the next 4 consecutive class(es) to reach 75%.',
        metadataJson: JSON.stringify({ subjectId: osSubj.id }),
      },
      {
        userId: student1.id,
        type: 'ASSIGNMENT_CREATED',
        title: 'New Assignment: CS501',
        body: '"Graph Traversal & Shortest Path Implementation" is due in 4 days.',
        metadataJson: JSON.stringify({ assignmentId: a1.id }),
      },
    ],
  });

  console.log('\nSmartEdu database seeded successfully!');
  console.log('Demo Accounts (Password for all: SmartEdu@123):');
  console.log('  Student: student1@smartedu.edu (Roll: CSE2024001)');
  console.log('  Student: student2@smartedu.edu (Roll: CSE2024002)');
  console.log('  Teacher: prof.sharma@smartedu.edu (ID: TCH001)');
  console.log('  Teacher: prof.mehta@smartedu.edu  (ID: TCH002)');
  console.log('  Admin:   admin@smartedu.edu       (ID: ADM001)\n');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
