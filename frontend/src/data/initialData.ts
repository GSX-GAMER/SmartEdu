import {
  AssignmentItem,
  AttendanceLogItem,
  CalendarDayEntry,
  DaySchedule,
  EnrolledCourse,
  NotificationItem,
  PastSemesterRecord,
  StudentProfile,
  StudyMaterial,
  SubjectAttendance,
  UserPreferences,
} from '../types';

export const INITIAL_STUDENT: StudentProfile = {
  name: 'Rahul Verma',
  firstName: 'Rahul',
  email: 'rahul.verma@smartedu.edu.in',
  studentId: '22CS1048',
  biometricRef: 'CS-2026-0412',
  program: 'B.Tech Computer Science',
  shortProgram: 'B.Tech CSE',
  semester: 'Sem 5',
  section: 'Sec A',
  advisor: 'Dr. Ananya Mehta',
  validThru: 'May 2026',
  cgpa: '8.6',
  creditsEarned: 98,
  creditsTotal: 160,
  standing: 'Good',
  avatarUrl:
    'https://lh3.googleusercontent.com/aida/ALJJyrDSDon_W-SGHZ-yj00jdbCY0Z9lQaSNOFRcQtGi8sdQv_7HWGBCJq6sik3-uYw3qIrLpmDp-tOiO7KVqLqcneuBved4Ia4a529mpH6YdicLUAkwZ1_zTukAEHHxoh_NKY0lLba7Nc6vxAiqW4nJn4ud99dRehP99JR9ECN31ipS4pVzHAMdolgPh7KWPcEKBsTdZFhdn-FvhZU8en2A3ELsy7-Wlhxquwactuu3EVRLocVtdwom',
  libraryBooksBorrowed: 1,
  libraryBooksLimit: 4,
};

export const INITIAL_SUBJECTS: SubjectAttendance[] = [
  {
    id: 'cs-301',
    code: 'CS-301',
    name: 'Data Structures & Algorithms',
    professor: 'Prof. Ananya Sharma',
    attended: 11,
    total: 12,
    barTone: 'accent',
  },
  {
    id: 'cs-302',
    code: 'CS-302',
    name: 'Operating Systems',
    professor: 'Dr. Vikram Mehta',
    attended: 10,
    total: 12,
    barTone: 'accent',
  },
  {
    id: 'cs-304',
    code: 'CS-304',
    name: 'Computer Networks',
    professor: 'Dr. Ritu Kulkarni',
    attended: 11,
    total: 14,
    barTone: 'primary',
  },
  {
    id: 'cs-303',
    code: 'CS-303',
    name: 'Database Management Systems',
    professor: 'Prof. Priya Nair',
    attended: 9,
    total: 12,
    barTone: 'warning',
  },
];

export const INITIAL_ATTENDANCE_LOGS: AttendanceLogItem[] = [
  {
    id: 'log-1',
    subject: 'Operating Systems',
    dateTimeMeta: 'Dec 7 · 11:15 AM · QR Scan',
    status: 'Present',
  },
  {
    id: 'log-2',
    subject: 'Data Structures & Algorithms',
    dateTimeMeta: 'Dec 7 · 09:30 AM · QR Scan',
    status: 'Present',
  },
  {
    id: 'log-3',
    subject: 'Database Management Systems',
    dateTimeMeta: 'Dec 6 · 02:00 PM · Lab B-104',
    status: 'Absent',
  },
];

export const INITIAL_CALENDAR_EVENTS: Record<number, CalendarDayEntry> = {
  8: {
    label: 'Tuesday, Dec 8',
    dotTone: 'primary',
    items: [
      {
        id: 'cal-8-1',
        title: 'Operating Systems Lecture',
        time: '09:30 AM',
        meta: 'Block A · Room 204 · Dr. R. Kapoor',
        tone: 'primary',
      },
      {
        id: 'cal-8-2',
        title: 'Database Systems Lab',
        time: '02:00 PM',
        meta: 'Lab Wing · Workstation 14',
        tone: 'accent',
      },
    ],
  },
  9: {
    label: 'Wednesday, Dec 9',
    dotTone: 'warning',
    items: [
      {
        id: 'cal-9-1',
        title: 'DBMS ER-Diagram Submission',
        time: '11:59 PM',
        meta: 'CS302 · Upload PDF in Assignments',
        tone: 'warning',
      },
    ],
  },
  10: {
    label: 'Thursday, Dec 10',
    dotTone: 'accent',
    items: [
      {
        id: 'cal-10-1',
        title: 'Computer Networks Lab',
        time: '02:00 PM',
        meta: 'Block C · Room 402',
        tone: 'accent',
      },
    ],
  },
  14: {
    label: 'Monday, Dec 14',
    dotTone: 'error',
    items: [
      {
        id: 'cal-14-1',
        title: 'End-Sem Mid-Term Practical',
        time: '10:00 AM',
        meta: 'CS301 Operating Systems · Lab 2',
        tone: 'error',
      },
      {
        id: 'cal-14-2',
        title: 'Computer Networks Mid-Sem',
        time: '10:00 AM',
        meta: 'Examination Hall B',
        tone: 'error',
      },
    ],
  },
  16: {
    label: 'Wednesday, Dec 16',
    dotTone: 'error',
    items: [
      {
        id: 'cal-16-1',
        title: 'Database Systems Mid-Term',
        time: '10:00 AM',
        meta: 'Exam Hall B · Seat 14',
        tone: 'error',
      },
    ],
  },
  18: {
    label: 'Friday, Dec 18',
    dotTone: 'warning',
    items: [
      {
        id: 'cal-18-1',
        title: 'Software Engineering Sprint Review',
        time: '04:00 PM',
        meta: 'CS304 · Team Demo',
        tone: 'warning',
      },
    ],
  },
  25: {
    label: 'Friday, Dec 25',
    dotTone: 'success',
    items: [
      {
        id: 'cal-25-1',
        title: 'Campus Holiday',
        time: 'All Day',
        meta: 'Classes & labs closed',
        tone: 'success',
      },
    ],
  },
};

export const WEEKLY_SCHEDULES: DaySchedule[] = [
  {
    key: 'mon',
    shortLabel: 'Mon',
    dayNumber: 7,
    title: 'Monday, Dec 7',
    count: '3 Lectures',
    items: [
      {
        id: 'mon-1',
        name: 'Computer Networks',
        meta: 'CS-304 · Dr. Ritu Kulkarni · Room CS-108',
        time: '09:30 AM',
        dur: '60 min',
      },
      {
        id: 'mon-2',
        name: 'Operating Systems',
        meta: 'CS-302 · Dr. Vikram Mehta · Room CS-201',
        time: '11:15 AM',
        dur: '60 min',
      },
      {
        id: 'mon-3',
        name: 'Data Structures & Algorithms',
        meta: 'CS-301 · Prof. Ananya Sharma · Room CS-304',
        time: '02:00 PM',
        dur: '60 min',
      },
    ],
  },
  {
    key: 'tue',
    shortLabel: 'Tue',
    dayNumber: 8,
    title: 'Tuesday, Dec 8',
    count: '3 Lectures',
    items: [
      {
        id: 'tue-1',
        name: 'Data Structures & Algorithms',
        meta: 'CS-301 · Prof. Ananya Sharma · Room CS-304',
        time: '09:30 AM – 10:30 AM',
        dur: '60 min',
        upNext: true,
      },
      {
        id: 'tue-2',
        name: 'Operating Systems',
        meta: 'CS-302 · Dr. Vikram Mehta · Room CS-201',
        time: '11:15 AM',
        dur: '60 min',
      },
      {
        id: 'tue-3',
        name: 'Database Management Systems',
        meta: 'CS-303 · Prof. Priya Nair · Lab B-104',
        time: '02:00 PM',
        dur: '90 min',
      },
    ],
  },
  {
    key: 'wed',
    shortLabel: 'Wed',
    dayNumber: 9,
    title: 'Wednesday, Dec 9',
    count: '2 Lectures',
    items: [
      {
        id: 'wed-1',
        name: 'Computer Networks',
        meta: 'CS-304 · Dr. Ritu Kulkarni · Room CS-108',
        time: '10:30 AM',
        dur: '60 min',
      },
      {
        id: 'wed-2',
        name: 'DSA Coding Lab',
        meta: 'CS-301 · Prof. Ananya Sharma · Lab A-202',
        time: '01:30 PM',
        dur: '120 min',
      },
    ],
  },
  {
    key: 'thu',
    shortLabel: 'Thu',
    dayNumber: 10,
    title: 'Thursday, Dec 10',
    count: '3 Lectures',
    items: [
      {
        id: 'thu-1',
        name: 'Database Management Systems',
        meta: 'CS-303 · Prof. Priya Nair · Room CS-205',
        time: '09:30 AM',
        dur: '60 min',
      },
      {
        id: 'thu-2',
        name: 'Operating Systems Lab',
        meta: 'CS-302 · Dr. Vikram Mehta · Lab B-101',
        time: '11:15 AM',
        dur: '90 min',
      },
      {
        id: 'thu-3',
        name: 'Computer Networks',
        meta: 'CS-304 · Dr. Ritu Kulkarni · Room CS-108',
        time: '03:00 PM',
        dur: '60 min',
      },
    ],
  },
  {
    key: 'fri',
    shortLabel: 'Fri',
    dayNumber: 11,
    title: 'Friday, Dec 11',
    count: '2 Lectures',
    items: [
      {
        id: 'fri-1',
        name: 'Data Structures & Algorithms',
        meta: 'CS-301 · Prof. Ananya Sharma · Room CS-304',
        time: '09:30 AM',
        dur: '60 min',
      },
      {
        id: 'fri-2',
        name: 'Database Management Systems',
        meta: 'CS-303 · Prof. Priya Nair · Room CS-205',
        time: '11:15 AM',
        dur: '60 min',
      },
    ],
  },
  {
    key: 'sat',
    shortLabel: 'Sat',
    dayNumber: 12,
    title: 'Saturday, Dec 12',
    count: '1 Session',
    items: [
      {
        id: 'sat-1',
        name: 'Project & Hackathon Mentoring',
        meta: 'CSE Dept · Innovation Lab 1',
        time: '10:00 AM',
        dur: '120 min',
      },
    ],
  },
];

export const INITIAL_STUDY_MATERIALS: StudyMaterial[] = [
  {
    id: 'mat-1',
    subject: 'CS-301',
    category: 'CS-301 · Lecture Slides',
    title: 'Trees, Heaps & Graph Traversals',
    meta: 'PDF · 4.2 MB · Updated Dec 6',
    fileName: 'Trees_Heaps_Slides.pdf',
    icon: 'file-text',
    tone: 'accent',
    summary:
      'Complete lecture deck covering AVL tree rotations, binary min/max heapify operations, BFS/DFS complexity analysis, and shortest-path edge relaxation.',
    topics: ['AVL Rotations (LL, RR, LR, RL)', 'Priority Queue & Heap Sort', 'BFS & DFS Complexity'],
  },
  {
    id: 'mat-2',
    subject: 'CS-304',
    category: 'CS-304 · Exam Prep',
    title: 'Mid-Sem Question Bank (2022–25)',
    meta: 'PDF · 3.5 MB · Solved PYQs',
    fileName: 'CN_MidSem_PYQs.pdf',
    icon: 'layers',
    tone: 'primary',
    summary:
      'Curated previous year mid-semester question papers with worked solutions on CIDR subnetting, TCP congestion control, and Go-Back-N ARQ.',
    topics: ['IPv4 Subnetting & CIDR', 'Sliding Window & ARQ', 'TCP Slow Start & Reno'],
  },
  {
    id: 'mat-3',
    subject: 'CS-302',
    category: 'CS-302 · Unit 3 Notes',
    title: 'Deadlocks & Virtual Memory',
    meta: 'PDF · 2.8 MB · Updated Dec 5',
    fileName: 'OS_Unit3_Notes.pdf',
    icon: 'file-text',
    tone: 'accent',
    summary:
      'Unit 3 study notes covering Banker’s algorithm safety checks, Coffman deadlock conditions, multi-level page tables, and Belady’s anomaly.',
    topics: ['Resource Allocation Graphs', "Banker's Algorithm", 'LRU & Optimal Page Replacement'],
  },
  {
    id: 'mat-4',
    subject: 'CS-303',
    category: 'CS-303 · Lab Reference',
    title: 'Normalization & SQL Views Guide',
    meta: 'PDF · 1.9 MB · For Lab #4',
    fileName: 'DBMS_SQL_Guide.pdf',
    icon: 'database',
    tone: 'primary',
    summary:
      'Practical reference sheet for functional dependencies, BCNF decomposition steps, and updatable materialized SQL views for Lab Assignment #4.',
    topics: ['1NF, 2NF, 3NF & BCNF Proofs', 'Lossless Join Decomposition', 'CREATE VIEW & Triggers'],
  },
];

export const INITIAL_ASSIGNMENTS: AssignmentItem[] = [
  {
    id: 'asn-1',
    title: 'DBMS Lab Assignment #4',
    courseCode: 'CS-303',
    professor: 'Prof. Priya Nair',
    details: 'Normalization & SQL Views',
    dueText: 'Dec 10, 11:59 PM',
    constraintText: 'PDF or ZIP · Max 10 MB',
    status: 'pending',
    badgeText: 'Due Soon',
    badgeTone: 'warning',
    isUrgent: true,
  },
  {
    id: 'asn-2',
    title: 'Binary Trees & AVL Lab',
    courseCode: 'CS-301',
    professor: 'Prof. Ananya Sharma',
    details: 'C++ Source & Report',
    dueText: 'Dec 13, 05:00 PM',
    constraintText: 'ZIP Archive · Max 25 MB',
    status: 'pending',
    badgeText: 'Pending',
    badgeTone: 'primary',
  },
  {
    id: 'asn-3',
    title: 'CPU Scheduling Simulator',
    courseCode: 'CS-302',
    professor: 'Dr. Vikram Mehta',
    details: 'os_scheduler.pdf (2.4 MB)',
    dueText: 'Turned in Dec 5',
    constraintText: 'Submitted',
    status: 'submitted',
    badgeText: 'Submitted',
    badgeTone: 'accent',
    submittedFileName: 'os_scheduler.pdf (2.4 MB)',
  },
  {
    id: 'asn-4',
    title: 'Socket Programming Lab',
    courseCode: 'CS-304',
    professor: 'Dr. Ritu Kulkarni',
    details: 'Graded Dec 2',
    dueText: 'Graded Dec 2',
    constraintText: 'Evaluated',
    status: 'graded',
    badgeText: 'Graded',
    badgeTone: 'success',
    scoreText: '19 / 20',
  },
];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    title: 'Attendance Reminder',
    body: 'Database Systems (CS302) is at 76%. Attend the next 2 lectures to stay above 75%.',
    timeAgo: '18 mins ago',
    unread: true,
    category: 'academic',
    tone: 'warning',
    icon: 'alert-triangle',
    targetScreen: 'attendance',
  },
  {
    id: 'notif-2',
    title: 'Assignment Graded',
    body: 'Operating Systems Lab 4 scored 19/20. Feedback is available in Study Hub.',
    timeAgo: '2 hours ago',
    unread: true,
    category: 'academic',
    tone: 'success',
    icon: 'check-circle-2',
    targetScreen: 'assignments',
  },
  {
    id: 'notif-3',
    title: 'Lab Room Updated',
    body: 'Computer Networks Lab on Thursday moved to Block C · Room 402 at 2:00 PM.',
    timeAgo: 'Yesterday',
    unread: false,
    category: 'academic',
    tone: 'primary',
    icon: 'calendar-clock',
    targetScreen: 'timetable',
  },
  {
    id: 'notif-4',
    title: 'Central Library Notice',
    body: '"Designing Data-Intensive Applications" is due for return in 3 days.',
    timeAgo: '2 days ago',
    unread: false,
    category: 'campus',
    tone: 'accent',
    icon: 'book-marked',
    targetScreen: 'digital-id',
  },
];

export const INITIAL_PREFERENCES: UserPreferences = {
  faceIdLogin: true,
  fingerprintLogin: true,
  classReminders: true,
  attendanceAlerts: true,
  assignmentDeadlines: false,
};

export const ENROLLED_COURSES: EnrolledCourse[] = [
  {
    code: 'CS301',
    name: 'Operating Systems',
    credits: 4,
    grade: 'A+',
    tone: 'success',
  },
  {
    code: 'CS302',
    name: 'Database Systems',
    credits: 4,
    grade: 'In Progress',
    tone: 'accent',
  },
  {
    code: 'CS303',
    name: 'Computer Networks',
    credits: 4,
    grade: 'A',
    tone: 'success',
  },
  {
    code: 'CS304',
    name: 'Software Engineering',
    credits: 3,
    grade: 'In Progress',
    tone: 'accent',
  },
];

export const PAST_SEMESTERS: PastSemesterRecord[] = [
  { label: 'Semester 4', sgpa: '8.9 SGPA', highlighted: true },
  { label: 'Semester 3', sgpa: '8.7 SGPA', highlighted: true },
  { label: 'Semester 2', sgpa: '8.5 SGPA' },
  { label: 'Semester 1', sgpa: '8.3 SGPA' },
];
