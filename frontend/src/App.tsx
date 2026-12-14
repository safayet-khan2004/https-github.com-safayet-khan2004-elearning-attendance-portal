import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarCheck,
  ClipboardCheck,
  History,
  LayoutDashboard,
  Send,
  Settings,
  User,
  Users,
} from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { DashboardLayout, type NavItem } from './components/DashboardLayout';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AttendanceTakePage } from './pages/admin/AttendanceTakePage';
import { AttendanceHistoryPage } from './pages/admin/AttendanceHistoryPage';
import { StudentsPage } from './pages/admin/StudentsPage';
import { AcademicsPage } from './pages/admin/AcademicsPage';
import { ReportsAndDataPage } from './pages/admin/ReportsAndDataPage';
import { OperationsPage } from './pages/admin/OperationsPage';
import { StudentDashboard } from './pages/student/StudentDashboard';
import { StudentProfileAndLeave } from './pages/student/StudentProfileAndLeave';

const ADMIN_NAV: NavItem[] = [
  { to: '/admin/dashboard', label: 'ড্যাশবোর্ড', icon: <LayoutDashboard className="w-4 h-4" /> },
  { to: '/admin/attendance', label: 'উপস্থিতি নিন', icon: <ClipboardCheck className="w-4 h-4" /> },
  { to: '/admin/attendance-history', label: 'উপস্থিতি ও অডিট লগ', icon: <History className="w-4 h-4" /> },
  { to: '/admin/students', label: 'শিক্ষার্থী ব্যবস্থাপনা', icon: <Users className="w-4 h-4" /> },
  { to: '/admin/academics', label: 'কোর্স, ব্যাচ ও ল্যাব', icon: <BookOpen className="w-4 h-4" /> },
  { to: '/admin/reports', label: 'রিপোর্ট ও ডাটা সিঙ্ক', icon: <BarChart3 className="w-4 h-4" /> },
  { to: '/admin/operations', label: 'ছুটি, রুটিন ও সেটিংস', icon: <Settings className="w-4 h-4" /> },
];

const STUDENT_NAV: NavItem[] = [
  { to: '/student/dashboard', label: 'ড্যাশবোর্ড ও ক্যালেন্ডার', icon: <CalendarCheck className="w-4 h-4" /> },
  { to: '/student/profile', label: 'প্রোফাইল ও পাসওয়ার্ড', icon: <User className="w-4 h-4" /> },
  { to: '/student/leave', label: 'ছুটির আবেদন', icon: <Send className="w-4 h-4" /> },
  { to: '/student/notifications', label: 'নোটিফিকেশন ও রুটিন', icon: <Bell className="w-4 h-4" /> },
];

function ProtectedRoute({
  allowRoles,
  children,
}: {
  allowRoles: string[];
  children: React.ReactNode;
}) {
  const { user, loading } = useApp();
  if (loading) return <div className="min-h-screen flex items-center justify-center">লোড হচ্ছে...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!allowRoles.includes(user.role)) {
    return <Navigate to={user.role === 'student' ? '/student/dashboard' : '/admin/dashboard'} replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/admin/login" element={<LoginPage />} />
          <Route path="/register/:slug" element={<RegisterPage />} />

          {/* Admin Panel */}
          <Route
            path="/admin/*"
            element={
              <ProtectedRoute allowRoles={['super_admin', 'admin', 'trainer']}>
                <DashboardLayout title="অ্যাডমিন প্যানেল" navItems={ADMIN_NAV}>
                  <Routes>
                    <Route path="dashboard" element={<AdminDashboard />} />
                    <Route path="attendance" element={<AttendanceTakePage />} />
                    <Route path="attendance-history" element={<AttendanceHistoryPage />} />
                    <Route path="students" element={<StudentsPage />} />
                    <Route path="academics" element={<AcademicsPage />} />
                    <Route path="reports" element={<ReportsAndDataPage />} />
                    <Route path="operations" element={<OperationsPage />} />
                    <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
                  </Routes>
                </DashboardLayout>
              </ProtectedRoute>
            }
          />

          {/* Student Panel */}
          <Route
            path="/student/*"
            element={
              <ProtectedRoute allowRoles={['student']}>
                <DashboardLayout title="শিক্ষার্থী প্যানেল" navItems={STUDENT_NAV}>
                  <Routes>
                    <Route path="dashboard" element={<StudentDashboard />} />
                    <Route path="profile" element={<StudentProfileAndLeave mode="profile" />} />
                    <Route path="leave" element={<StudentProfileAndLeave mode="leave" />} />
                    <Route path="notifications" element={<StudentProfileAndLeave mode="notifications" />} />
                    <Route path="*" element={<Navigate to="/student/dashboard" replace />} />
                  </Routes>
                </DashboardLayout>
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}
