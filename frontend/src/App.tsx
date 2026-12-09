/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AppShell } from './components/AppShell';
import { AppProvider, useApp } from './context/AppContext';
import { AcademicCalendarScreen } from './screens/AcademicCalendarScreen';
import { AcademicDetailsScreen } from './screens/AcademicDetailsScreen';
import { AdminPortalScreen } from './screens/AdminPortalScreen';
import { AssignmentsScreen } from './screens/AssignmentsScreen';
import { AttendanceDetailsScreen } from './screens/AttendanceDetailsScreen';
import { BiometricVerificationScreen } from './screens/BiometricVerificationScreen';
import { DigitalStudentIdScreen } from './screens/DigitalStudentIdScreen';
import { ForgotPasswordScreen } from './screens/ForgotPasswordScreen';
import { HomeDashboardScreen } from './screens/HomeDashboardScreen';
import { NotificationsScreen } from './screens/NotificationsScreen';
import { ProfileSettingsScreen } from './screens/ProfileSettingsScreen';
import { QrScannerScreen } from './screens/QrScannerScreen';
import { SignUpScreen } from './screens/SignUpScreen';
import { StudentLoginScreen } from './screens/StudentLoginScreen';
import { StudyHubScreen } from './screens/StudyHubScreen';
import { TeacherAssignmentsScreen } from './screens/TeacherAssignmentsScreen';
import { TeacherAttendanceScreen } from './screens/TeacherAttendanceScreen';
import { TeacherDashboardScreen } from './screens/TeacherDashboardScreen';
import { TeacherTimetableScreen } from './screens/TeacherTimetableScreen';
import { WeeklyTimetableScreen } from './screens/WeeklyTimetableScreen';

const ScreenRouter: React.FC = () => {
  const { screen, userRole } = useApp();

  const isAuthScreen =
    screen === 'login' ||
    screen === 'signup' ||
    screen === 'forgot-password' ||
    screen === 'biometric';
  const showBottomNav = !isAuthScreen && screen !== 'qr-scanner';

  const defaultDashboard = () =>
    userRole === 'ADMIN' ? (
      <AdminPortalScreen />
    ) : userRole === 'TEACHER' ? (
      <TeacherDashboardScreen />
    ) : (
      <HomeDashboardScreen />
    );

  const renderScreen = () => {
    switch (screen) {
      case 'login':
        return <StudentLoginScreen />;
      case 'signup':
        return <SignUpScreen />;
      case 'forgot-password':
        return <ForgotPasswordScreen />;
      case 'biometric':
        return <BiometricVerificationScreen />;
      case 'home':
        return defaultDashboard();
      case 'admin-dashboard':
        return <AdminPortalScreen />;
      case 'attendance':
        return <AttendanceDetailsScreen />;
      case 'qr-scanner':
        return <QrScannerScreen />;
      case 'calendar':
        return <AcademicCalendarScreen />;
      case 'timetable':
        return <WeeklyTimetableScreen />;
      case 'study-hub':
        return <StudyHubScreen />;
      case 'assignments':
        return userRole === 'TEACHER' ? <TeacherAssignmentsScreen /> : <AssignmentsScreen />;
      case 'notifications':
        return <NotificationsScreen />;
      case 'profile':
        return <ProfileSettingsScreen />;
      case 'digital-id':
        return <DigitalStudentIdScreen />;
      case 'academic-details':
        return <AcademicDetailsScreen />;
      case 'teacher-dashboard':
        return <TeacherDashboardScreen />;
      case 'teacher-attendance':
        return <TeacherAttendanceScreen />;
      case 'teacher-assignments':
        return <TeacherAssignmentsScreen />;
      case 'teacher-study':
        return <StudyHubScreen />;
      case 'teacher-timetable':
        return <TeacherTimetableScreen />;
      default:
        return defaultDashboard();
    }
  };

  return (
    <AppShell isAuthScreen={isAuthScreen} showBottomNav={showBottomNav}>
      {renderScreen()}
    </AppShell>
  );
};

export default function App() {
  return (
    <AppProvider>
      <ScreenRouter />
    </AppProvider>
  );
}
