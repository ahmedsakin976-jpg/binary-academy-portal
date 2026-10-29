import { useCallback, useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { AlertCircle, ArrowRight, LoaderCircle, RefreshCw, TrendingUp, Users } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import AdminNavigation from "@/components/AdminNavigation";
import { supabase } from "@/lib/supabase";

type MonthCollection = { month: string; total: number };
type DashboardStats = { active_students: number; new_students_this_month: number; collected_this_month: number; total_due: number; students_with_due: number; pending_payments_count: number; pending_payments_amount: number; monthly_collection: MonthCollection[] };
type DuePreview = { student_id: string; full_name: string; phone: string; course_name: string; batch_name: string; due: number };
const emptyStats: DashboardStats = { active_students: 0, new_students_this_month: 0, collected_this_month: 0, total_due: 0, students_with_due: 0, pending_payments_count: 0, pending_payments_amount: 0, monthly_collection: [] };

export default function AdminDashboard() {
  const { user, profile, loading: authLoading } = useAuth();
  const [stats, setStats] = useState<DashboardStats>(emptyStats);
  const [topDues, setTopDues] = useState<DuePreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    const [statsResult, dueResult] = await Promise.all([
      supabase.rpc("admin_dashboard_stats"),
      supabase.from("due_list").select("student_id, full_name, phone, course_name, batch_name, due").order("due", { ascending: false }).limit(5),
    ]);
    if (statsResult.error) { setError("Could not load dashboard statistics. Please refresh and try again."); setLoading(false); return; }
    if (dueResult.error) { setError("Could not load the top dues list. Please refresh and try again."); setLoading(false); return; }
    const rpcStats = (statsResult.data ?? {}) as Partial<DashboardStats>;
    setStats({ ...emptyStats, ...rpcStats, monthly_collection: Array.isArray(rpcStats.monthly_collection) ? rpcStats.monthly_collection : [] });
    setTopDues((dueResult.data ?? []) as DuePreview[]);
    setLoading(false);
  }, []);
  useEffect(() => { if (profile?.role === "admin") void refresh(); }, [profile?.role, refresh]);

  if (authLoading) return <main className="grid min-h-screen place-items-center"><LoaderCircle className="animate-spin text-blue-600"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace/>;

  const statsCards = [
    { label: "Active Students", value: stats.active_students.toLocaleString(), kind: "count", icon: Users, tint: "blue" },
    { label: "New This Month", value: stats.new_students_this_month.toLocaleString(), kind: "count", icon: TrendingUp, tint: "violet" },
    { label: "Collected This Month", value: formatMoney(stats.collected_this_month), kind: "money", icon: null, tint: "emerald" },
    { label: "Total Due", value: formatMoney(stats.total_due), kind: "money", icon: null, tint: "rose" },
    { label: "Students With Due", value: stats.students_with_due.toLocaleString(), kind: "count", icon: null, tint: "amber" },
    { label: "Pending Payments", value: `${stats.pending_payments_count.toLocaleString()} pending`, kind: "pending", icon: null, tint: "blue" },
  ] as const;
  const chartMax = Math.max(1, ...stats.monthly_collection.map(item => Number(item.total)));

  return <main className="min-h-screen overflow-x-clip bg-[#f5f7fb] pb-[calc(6rem+env(safe-area-inset-bottom))] text-slate-900 lg:pl-64 lg:pb-8"><AdminNavigation/><div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-8 lg:px-10"><header className="mb-6 flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Admin portal</p><h1 className="mt-1 flex flex-wrap items-baseline gap-2 text-2xl font-bold sm:text-3xl">Dashboard <span className="text-sm font-medium text-slate-400">ড্যাশবোর্ড</span></h1></div><button onClick={() => void refresh()} disabled={loading} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60"><RefreshCw size={16} className={loading ? "animate-spin" : ""}/>Refresh</button></header>
    {error && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><span className="flex items-center gap-2"><AlertCircle size={17}/>{error}</span><button onClick={() => void refresh()} className="min-h-11 px-2 font-bold underline">Retry</button></div>}
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{statsCards.map((card, index) => { const Card = <div className={`h-full rounded-2xl border p-4 shadow-sm sm:p-5 ${card.tint === "emerald" ? "border-emerald-100 bg-emerald-50/80" : card.tint === "rose" ? "border-rose-100 bg-rose-50/80" : card.tint === "amber" ? "border-amber-100 bg-amber-50/80" : card.tint === "violet" ? "border-violet-100 bg-violet-50/80" : "border-blue-100 bg-blue-50/80"}`}><p className="text-sm font-semibold text-slate-600">{card.label}</p><p className="mt-3 break-words text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{loading ? <span className="inline-block h-8 w-28 animate-pulse rounded-lg bg-slate-200"/> : card.value}</p>{card.kind === "pending" && !loading && <p className="mt-1 text-sm font-semibold text-slate-600">{formatMoney(stats.pending_payments_amount)}</p>}</div>; return card.label === "Pending Payments" ? <Link key={card.label} to="/admin/payments?status=pending" className="block min-h-11 rounded-2xl focus:outline-none focus:ring-4 focus:ring-blue-200">{Card}</Link> : <div key={card.label}>{Card}</div>; })}</section>
    <div className="mt-5 grid gap-5 xl:grid-cols-[1.2fr_.8fr]"><section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"><div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Monthly collection</h2><p className="mt-1 text-sm text-slate-500">Last 6 months · BDT</p></div></div>{loading ? <div className="mt-6 h-48 animate-pulse rounded-xl bg-slate-100"/> : stats.monthly_collection.length === 0 ? <div className="grid h-48 place-items-center text-sm text-slate-500">No collection data available.</div> : <div className="mt-6 flex h-52 items-end gap-2 sm:gap-4">{stats.monthly_collection.map(item => { const amount = Number(item.total); const height = amount === 0 ? 3 : Math.max(8, amount / chartMax * 100); const label = monthLabel(item.month); return <div key={item.month} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2"><div className="flex h-40 w-full items-end"><div title={formatMoney(amount)} className="w-full rounded-t-lg bg-blue-500 transition-all" style={{ height: `${height}%` }}/></div><span className="max-w-full truncate text-[11px] font-medium text-slate-500 sm:text-xs">{label}</span></div>; })}</div>}</section>
      <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"><div className="mb-4 flex items-center justify-between gap-2"><div><h2 className="text-lg font-bold">Top Dues</h2><p className="mt-1 text-sm text-slate-500">Largest outstanding balances</p></div><Link to="/admin/dues" className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-blue-700">View all dues <ArrowRight size={15}/></Link></div>{loading ? <div className="space-y-3">{[1,2,3,4,5].map(i => <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100"/>)}</div> : topDues.length === 0 ? <div className="rounded-xl bg-emerald-50 p-5 text-center text-sm font-semibold text-emerald-800">No dues. Everyone is paid up.</div> : <div className="divide-y divide-slate-100">{topDues.map((row,index) => <Link key={`${row.student_id}-${index}`} to={`/admin/students?student=${encodeURIComponent(row.student_id)}`} className="flex min-h-14 items-center justify-between gap-3 py-3 hover:bg-slate-50"><div className="min-w-0"><p className="break-words font-semibold text-slate-800">{row.full_name}</p><p className="mt-0.5 truncate text-xs text-slate-500">{row.course_name} · {row.batch_name}</p></div><span className="shrink-0 text-sm font-bold text-red-700">{formatMoney(row.due)}</span></Link>)}</div>}</section></div>
  </div></main>;
}

function formatMoney(value: number) { return `৳ ${Number(value || 0).toLocaleString("en-US")}`; }
function monthLabel(value: string) { const [year, month] = value.split("-").map(Number); return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }); }
