import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/auth/AuthContext";
import AdminNavigation from "@/components/AdminNavigation";
import StaffNavigation from "@/components/StaffNavigation";
import StudentNavigation from "@/components/StudentNavigation";
import { ThemeToggle } from "@/components/ThemeToggle";
import { NavigationGuardContext } from "@/components/NavigationGuardContext";
import { RouteProgress } from "@/components/LoadingStates";

export default function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { profile, loading } = useAuth();
  const navigationGuard = useRef<(() => boolean) | null>(null);
  const registerNavigationGuard = useCallback((guard: (() => boolean) | null) => { navigationGuard.current = guard; }, []);
  const allowNavigation = useCallback(() => navigationGuard.current?.() ?? true, []);
  const isPublic = pathname === "/" || pathname === "/login" || pathname === "/apply";
  const isAdmin = !loading && pathname.startsWith("/admin") && profile?.role === "admin";
  const isAdminHome = isAdmin && pathname === "/admin";
  const isTeacher = !loading && (pathname.startsWith("/teacher") || pathname.startsWith("/staff")) && profile?.role === "teacher";
  const isStudent = !loading && pathname.startsWith("/student") && profile?.role === "student";
  const isQuizPlayer = pathname.startsWith("/student/quizzes/play/");

  return <NavigationGuardContext.Provider value={registerNavigationGuard}>
    <div className={`app-shell min-h-dvh bg-[var(--page-background)] text-[var(--text-primary)] ${isPublic ? "app-shell-public" : ""} ${isStudent ? "app-shell-student" : ""} ${isAdmin ? "app-shell-admin" : ""} ${isAdminHome ? "app-shell-admin-home" : ""}`}>
      <RouteProgress/>
      {isAdmin && <AdminNavigation allowNavigation={allowNavigation}/>}
      {isTeacher && <StaffNavigation allowNavigation={allowNavigation}/>}
      {isStudent && !isQuizPlayer && <StudentNavigation/>}
      <main className={`app-shell-main ${isQuizPlayer ? "!h-[100dvh] !min-h-0 !overflow-hidden !p-0" : isStudent ? "bg-[var(--page-background)] pt-0 pb-24 md:pb-8" : ""}`}><div key={pathname} className={`app-shell-content ${isQuizPlayer ? "!m-0 !h-full !max-w-none" : "content-enter"}`}>{children}</div></main>
    </div>
  </NavigationGuardContext.Provider>;
}