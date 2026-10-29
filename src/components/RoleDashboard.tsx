import { Navigate } from "react-router-dom";
import { BookOpen, LogOut } from "lucide-react";
import { useAuth, type Role } from "@/auth/AuthContext";
import AdminNavigation from "@/components/AdminNavigation";
import StaffNavigation from "@/components/StaffNavigation";

const themes: Record<Role, { label: string; title: string; subtitle: string; color: string; soft: string }> = {
  admin: { label: "Administrator", title: "Admin Dashboard", subtitle: "অ্যাডমিন ড্যাশবোর্ড", color: "#7552d6", soft: "#f1edff" },
  teacher: { label: "Teacher", title: "Teacher Dashboard", subtitle: "শিক্ষক ড্যাশবোর্ড", color: "#07866e", soft: "#e7f8f3" },
  student: { label: "Student", title: "Student Dashboard", subtitle: "শিক্ষার্থী ড্যাশবোর্ড", color: "#df7921", soft: "#fff3e6" },
};

export default function RoleDashboard({ role }: { role: Role }) {
  const { user, profile, loading, signOut } = useAuth();
  if (loading) return <main className="grid min-h-screen place-items-center bg-[#f6f8fc] text-sm text-slate-500">Loading…</main>;
  if (!user || !profile) return <Navigate to="/" replace />;
  if (profile.role !== role) return <Navigate to={`/${profile.role}`} replace />;

  const theme = themes[role];
  return <main className={`min-h-screen overflow-x-clip bg-[#f6f8fc] px-4 py-5 pb-[calc(6rem+env(safe-area-inset-bottom))] text-slate-900 sm:px-7 sm:py-8 lg:px-10 lg:pb-9 ${role === "admin" ? "lg:pl-72" : role === "teacher" ? "lg:pl-64" : ""}`} style={{ "--role-color": theme.color, "--role-soft": theme.soft } as React.CSSProperties}>
    {role === "admin" && <AdminNavigation/>}
    {role === "teacher" && <StaffNavigation role="teacher"/>}
    <div className="mx-auto max-w-5xl">
      <header className="flex min-w-0 items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-white px-3 py-3 shadow-sm sm:px-6"><div className="flex min-w-0 items-center gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--role-soft)] text-[var(--role-color)]"><BookOpen size={21}/></div><div className="min-w-0"><p className="text-sm font-bold text-slate-900">Binary Academy</p><p className="text-xs text-slate-500">{theme.label} portal</p></div></div><button onClick={() => void signOut()} className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"><LogOut size={16}/><span>Log out</span></button></header>
      <section className="mt-6 overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-100 sm:mt-9"><div className="h-2 bg-[var(--role-color)]"/><div className="break-words px-5 py-9 sm:px-10 sm:py-12"><span className="inline-flex rounded-full bg-[var(--role-soft)] px-3 py-1 text-xs font-bold text-[var(--role-color)]">{theme.title}</span><h1 className="mt-4 text-3xl font-bold leading-tight text-slate-900 sm:text-4xl">Welcome, {profile.full_name || ""}</h1><p className="mt-1 text-sm text-slate-400">{theme.subtitle}</p><p className="mt-4 text-sm text-slate-500 sm:text-base">Welcome to the Binary Academy Portal.</p></div></section>
    </div>
  </main>;
}
