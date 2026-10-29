import { Navigate } from "react-router-dom";
import { BookOpen, LogOut } from "lucide-react";
import { useAuth, type Role } from "@/auth/AuthContext";
import AdminNavigation from "@/components/AdminNavigation";

const themes: Record<Role, { label: string; title: string; color: string; soft: string }> = {
  admin: { label: "প্রশাসক", title: "অ্যাডমিন ড্যাশবোর্ড", color: "#7552d6", soft: "#f1edff" },
  teacher: { label: "শিক্ষক", title: "শিক্ষক ড্যাশবোর্ড", color: "#07866e", soft: "#e7f8f3" },
  student: { label: "শিক্ষার্থী", title: "শিক্ষার্থী ড্যাশবোর্ড", color: "#df7921", soft: "#fff3e6" },
};

export default function RoleDashboard({ role }: { role: Role }) {
  const { user, profile, loading, signOut } = useAuth();
  if (loading) return <main className="grid min-h-screen place-items-center bg-[#f6f8fc] text-sm text-slate-500">লোড হচ্ছে…</main>;
  if (!user || !profile) return <Navigate to="/" replace />;
  if (profile.role !== role) return <Navigate to={`/${profile.role}`} replace />;

  const theme = themes[role];
  return <main className={`min-h-screen bg-[#f6f8fc] px-5 py-6 text-slate-900 sm:px-10 sm:py-9 ${role === "admin" ? "pb-24 lg:pl-72 lg:pb-9" : ""}`} style={{ "--role-color": theme.color, "--role-soft": theme.soft } as React.CSSProperties}>
    {role === "admin" && <AdminNavigation/>}
    <div className="mx-auto max-w-5xl">
      <header className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white px-4 py-3 shadow-sm sm:px-6">
        <div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--role-soft)] text-[var(--role-color)]"><BookOpen size={21}/></div><div><p className="text-sm font-bold text-slate-900">বাইনারি একাডেমি</p><p className="text-xs text-slate-500">{theme.label} পোর্টাল</p></div></div>
        <button onClick={() => void signOut()} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"><LogOut size={16}/><span className="hidden sm:inline">লগআউট</span></button>
      </header>
      <section className="mt-7 overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-100 sm:mt-10">
        <div className="h-2 bg-[var(--role-color)]" />
        <div className="px-6 py-10 sm:px-12 sm:py-14"><span className="inline-flex rounded-full bg-[var(--role-soft)] px-3 py-1 text-xs font-bold text-[var(--role-color)]">{theme.title}</span><h1 className="mt-5 text-3xl font-bold leading-tight text-slate-900 sm:text-4xl">স্বাগতম, {profile.full_name || ""}</h1><p className="mt-3 text-sm text-slate-500 sm:text-base">বাইনারি একাডেমি পোর্টালে আপনাকে স্বাগতম।</p></div>
      </section>
    </div>
  </main>;
}
