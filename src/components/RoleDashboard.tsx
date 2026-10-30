import { Navigate } from "react-router-dom";
import { useAuth, type Role } from "@/auth/AuthContext";
import AdminNavigation from "@/components/AdminNavigation";
import StaffNavigation from "@/components/StaffNavigation";
import { Card, PageHeader } from "@/components/design-system";

const themes: Record<Role, { title: string; subtitle: string }> = {
  admin: { title: "Admin Dashboard", subtitle: "অ্যাডমিন ড্যাশবোর্ড" },
  teacher: { title: "Teacher Dashboard", subtitle: "শিক্ষক ড্যাশবোর্ড" },
  student: { title: "Student Dashboard", subtitle: "শিক্ষার্থী ড্যাশবোর্ড" },
};

export default function RoleDashboard({ role }: { role: Role }) {
  const { user, profile, loading } = useAuth();
  if (loading) return <main className="grid min-h-screen place-items-center text-sm text-[var(--text-secondary)]">Loading…</main>;
  if (!user || !profile) return <Navigate to="/" replace />;
  if (profile.role !== role) return <Navigate to={`/${profile.role}`} replace />;

  const theme = themes[role];
  return <main className="min-h-screen overflow-x-clip bg-[var(--page-background)] px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] text-[var(--text-primary)] md:pl-[72px] md:pb-8 lg:pl-60"><>{role === "admin" ? <AdminNavigation/> : role === "teacher" ? <StaffNavigation role="teacher"/> : null}</><div className="mx-auto max-w-[1120px] px-0 py-6 sm:px-6 lg:px-8"><PageHeader title={theme.title} subtitle={theme.subtitle}/><Card><p className="text-sm text-[var(--text-secondary)]">Welcome to the Binary Academy Portal.</p><h2 className="mt-2 text-xl font-semibold text-[var(--text-primary)]">Welcome, {profile.full_name || ""}</h2></Card></div></main>;
}
