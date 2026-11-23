import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "@/auth/AuthContext";
import { ThemeProvider } from "@/components/ThemeContext";
import RoleDashboard from "@/components/RoleDashboard";
import AppShell from "@/components/AppShell";
import AdminStudents from "@/pages/AdminStudents";
import AdminStudentCreate from "@/pages/AdminStudentCreate";
import AdminStudentDetail from "@/pages/AdminStudentDetail";
import TeacherStudents from "@/pages/TeacherStudents";
import TeacherStudentDetail from "@/pages/TeacherStudentDetail";
import StudentIndex from "@/pages/StudentIndex";
import AdminBatches from "@/pages/AdminBatches";
import AdminPayments from "@/pages/AdminPayments";
import AdminDues from "@/pages/AdminDues";
import AdminDashboard from "@/pages/AdminDashboard";
import AdminReceipt from "@/pages/AdminReceipt";
import StaffAttendance from "@/pages/StaffAttendance";
import StudentAttendance from "@/pages/StudentAttendance";
import StudentPortalLayout from "@/student/StudentPortal";
import StudentHome from "@/pages/StudentHome";
import StudentFees from "@/pages/StudentFees";
import StaffNotices from "@/pages/StaffNotices";
import StudentNotices from "@/pages/StudentNotices";
import StaffClasses from "@/pages/StaffClasses";
import StaffClassCount from "@/pages/StaffClassCount";
import StaffMaterials from "@/pages/StaffMaterials";
import StudentClasses from "@/pages/StudentClasses";
import StudentMaterials from "@/pages/StudentMaterials";
import StaffExams from "@/pages/StaffExams";
import StudentResults from "@/pages/StudentResults";
import StudentQuizzes from "@/pages/StudentQuizzes";
const StudentLeaderboard = lazy(() => import("@/pages/StudentLeaderboard"));
import StudentAchievements from "@/pages/StudentAchievements";
import StudentQuizPlay from "@/pages/StudentQuizPlay";
const StudentQuizResult = lazy(() => import("@/pages/StudentQuizResult"));
import StaffQuizzes from "@/pages/StaffQuizzes";
import StaffTopics from "@/pages/StaffTopics";
import StaffQuizResults from "@/pages/StaffQuizResults";
import StaffLeaderboard from "@/pages/StaffLeaderboard";
import Apply from "@/pages/Apply";
import AdminInquiries from "@/pages/AdminInquiries";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import ChangePassword from "@/pages/ChangePassword";
import ForcedPasswordGate from "@/components/ForcedPasswordGate";
import { BinaryLoader } from "@/components/LoadingStates";

const queryClient = new QueryClient();

function LoginRoute() {
  const { user, profile, loading } = useAuth();
  if (user?.user_metadata?.must_change_password === true) return <Navigate to="/change-password" replace/>;
  if (loading && user) return <BinaryLoader/>;
  if (user && profile) return <Navigate to={`/${profile.role}`} replace />;
  return <Index />;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner position="top-right" theme="light" />
      <BrowserRouter>
        <AuthProvider>
          <ThemeProvider>
            <AppShell>
            <ForcedPasswordGate>
          <Suspense fallback={<BinaryLoader/>}>
          <Routes>
            <Route path="/" element={<LoginRoute />} />
            <Route path="/change-password" element={<ChangePassword />} />
            <Route path="/login" element={<LoginRoute />} />
            <Route path="/apply" element={<Apply />} />
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/students" element={<AdminStudents />} />
            <Route path="/admin/students/new" element={<AdminStudentCreate />} />
            <Route path="/admin/students/:id/edit" element={<AdminStudentCreate />} />
            <Route path="/admin/students/:id" element={<AdminStudentDetail />} />
            <Route path="/admin/student-index" element={<StudentIndex />} />
            <Route path="/admin/inquiries" element={<AdminInquiries />} />
            <Route path="/admin/batches" element={<AdminBatches />} />
            <Route path="/admin/payments" element={<AdminPayments />} />
            <Route path="/admin/payments/:paymentId/receipt" element={<AdminReceipt />} />
            <Route path="/admin/dues" element={<AdminDues />} />
            <Route path="/admin/attendance" element={<StaffAttendance />} />
            <Route path="/admin/attendance/report" element={<StaffAttendance />} />
            <Route path="/admin/notices" element={<StaffNotices />} />
            <Route path="/admin/classes" element={<StaffClasses />} />
            <Route path="/admin/class-count" element={<StaffClassCount />} />
            <Route path="/admin/materials" element={<StaffMaterials />} />
            <Route path="/admin/exams" element={<StaffExams />} />
            <Route path="/admin/quizzes" element={<StaffQuizzes />} />
            <Route path="/admin/topics" element={<StaffTopics />} />
            <Route path="/admin/quizzes/:quizId/results" element={<StaffQuizResults />} />
            <Route path="/admin/leaderboard" element={<StaffLeaderboard />} />
            <Route path="/teacher" element={<RoleDashboard role="teacher" />} />
            <Route path="/teacher/students" element={<TeacherStudents />} />
            <Route path="/teacher/students/:id" element={<TeacherStudentDetail />} />
            <Route path="/teacher/student-index" element={<StudentIndex />} />
            <Route path="/teacher/attendance" element={<StaffAttendance />} />
            <Route path="/teacher/attendance/report" element={<StaffAttendance />} />
            <Route path="/teacher/notices" element={<StaffNotices />} />
            <Route path="/teacher/classes" element={<StaffClasses />} />
            <Route path="/teacher/class-count" element={<StaffClassCount />} />
            <Route path="/staff/class-count" element={<StaffClassCount />} />
            <Route path="/teacher/materials" element={<StaffMaterials />} />
            <Route path="/teacher/exams" element={<StaffExams />} />
            <Route path="/teacher/quizzes" element={<StaffQuizzes />} />
            <Route path="/teacher/topics" element={<StaffTopics />} />
            <Route path="/teacher/quizzes/:quizId/results" element={<StaffQuizResults />} />
            <Route path="/teacher/leaderboard" element={<StaffLeaderboard />} />
            <Route path="/student" element={<StudentPortalLayout />}>
              <Route index element={<StudentHome />} />
              <Route path="fees" element={<StudentFees />} />
              <Route path="attendance" element={<StudentAttendance />} />
              <Route path="notices" element={<StudentNotices />} />
              <Route path="classes" element={<StudentClasses />} />
              <Route path="materials" element={<StudentMaterials />} />
              <Route path="results" element={<StudentResults />} />
              <Route path="quizzes" element={<StudentQuizzes />} />
              <Route path="leaderboard" element={<StudentLeaderboard />} />
              <Route path="achievements" element={<StudentAchievements />} />
              <Route path="quizzes/play/:attemptId" element={<StudentQuizPlay />} />
              <Route path="quizzes/result/:quizId" element={<StudentQuizResult />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
          </ForcedPasswordGate>
                      </AppShell>
                    </ThemeProvider>
                  </AuthProvider>
                </BrowserRouter>
              </TooltipProvider>
            </QueryClientProvider>
          );

export default App;
