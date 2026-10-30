import { Navigate } from "react-router-dom";
import { LoaderCircle } from "lucide-react";
import { useAuth, type Role } from "@/auth/AuthContext";
import AdminNavigation from "@/components/AdminNavigation";
import StaffNavigation from "@/components/StaffNavigation";

const themes: Record<Role, { title: string; subtitle: string }> = {
  admin: { title: "Admin Dashboard", subtitle: "অ্যাডমিন ড্যাশবোর্ড" },
  teacher: { title: "Teacher Dashboard", subtitle: "শিক্ষক ড্যাশবোর্ড" },
  student: { title: "Student Dashboard", subtitle: "শিক্ষার্থী ড্যাশবোর্ড" },
};

export default function RoleDashboard({ role }: { role: Role }) {
  const { user, profile, loading } = useAuth();
  if (loading) return <main className="grid min-h-screen place-items-center bg-[var(--page-background)] text-[14px] text-[var(--text-secondary)]"><LoaderCircle className="animate-spin text-[var(--accent-600)]"/></main>;
  if (!user || !profile) return <Navigate to="/" replace />;
  if (profile.role !== role) return <Navigate to={`/${profile.role}`} replace />;

  const theme = themes[role];
  return <main className="min-h-screen overflow-x-clip bg-[var(--page-background)] px-4 py-5 pb-[calc(6rem+env(safe-area-inset-bottom))] text-[var(--text-primary)] sm:px-7 sm:py-8 lg:px-10 lg:pb-9">
    {role === "admin" && <AdminNavigation/>}
    {role === "teacher" && <StaffNavigation role="teacher"/>}
    <div className="mx-auto max-w-5xl"><section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6"><h1 className="text-[28px] font-semibold leading-tight">{theme.title}</h1><p lang="bn" className="mt-1 text-[14px] text-[var(--text-muted)]">{theme.subtitle}</p><p className="mt-4 text-[16px] text-[var(--text-secondary)]">Welcome, {profile.full_name || ""}</p><p className="mt-2 text-[14px] text-[var(--text-secondary)]">Welcome to the Binary Academy Portal.</p></section></div>
  </main>;
}
