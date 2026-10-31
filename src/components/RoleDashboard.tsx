import { Navigate } from "react-router-dom";
import { LoaderCircle } from "lucide-react";
import { useAuth, type Role } from "@/auth/AuthContext";

const themes: Record<Role, { title: string; subtitle: string }> = {
  admin: { title: "Admin Dashboard", subtitle: "অ্যাডমিন ড্যাশবোর্ড" },
  teacher: { title: "Teacher Dashboard", subtitle: "শিক্ষক ড্যাশবোর্ড" },
  student: { title: "Student Dashboard", subtitle: "শিক্ষার্থী ড্যাশবোর্ড" },
};

export default function RoleDashboard({ role }: { role: Role }) {
  const { user, profile, loading } = useAuth();
  if (loading) return <><LoaderCircle className="animate-spin text-[var(--accent-600)]"/></>;
  if (!user || !profile) return <Navigate to="/" replace />;
  if (profile.role !== role) return <Navigate to={`/${profile.role}`} replace />;

  const theme = themes[role];
  return <>
    <div className="mx-auto max-w-5xl"><section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6"><h1 className="text-[28px] font-semibold leading-tight">{theme.title}</h1><p lang="bn" className="mt-1 text-[14px] text-[var(--text-muted)]">{theme.subtitle}</p><p className="mt-4 text-[16px] text-[var(--text-secondary)]">Welcome, {profile.full_name || ""}</p><p className="mt-2 text-[14px] text-[var(--text-secondary)]">Welcome to the Binary Academy Portal.</p></section></div>
  </>;
}
