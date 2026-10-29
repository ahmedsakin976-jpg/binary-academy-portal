import { Navigate } from "react-router-dom";
import { CalendarDays } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import AdminNavigation from "@/components/AdminNavigation";

export default function AdminBatches() {
  const { user, profile, loading } = useAuth();
  if (loading) return <main className="grid min-h-screen place-items-center text-slate-500">Loading…</main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace/>;
  return <main className="min-h-screen overflow-x-clip bg-[#f5f7fb] pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pl-64 lg:pb-8"><AdminNavigation/><div className="mx-auto max-w-7xl px-4 py-6 sm:px-7 lg:px-10"><header><p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Admin</p><h1 className="mt-1 text-2xl font-bold">Batches</h1></header><section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6"><div className="flex items-center gap-3"><div className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-blue-700"><CalendarDays size={20}/></div><p className="text-sm text-slate-600">Batch management will be available here.</p></div></section></div></main>;
}
