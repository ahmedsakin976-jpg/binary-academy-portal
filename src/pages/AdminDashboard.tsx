import { useCallback, useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { AlertCircle, ArrowRight, RefreshCw, TrendingUp, Users } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import AdminNavigation from "@/components/AdminNavigation";
import { Badge, Button, Card, EmptyState, PageHeader, Skeleton, StatCard } from "@/components/design-system";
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

  if (authLoading) return <main className="min-h-screen bg-[var(--page-background)] p-4 md:p-8"><div className="mx-auto max-w-5xl space-y-6"><Skeleton className="h-12 w-48"/><div className="grid grid-cols-2 gap-4 md:grid-cols-3">{[0,1,2,3,4,5].map(item => <Skeleton key={item} className="h-28"/>)}</div><Skeleton className="h-72 w-full"/></div></main>;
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

  return <main className="min-h-screen overflow-x-clip bg-[var(--page-background)] pb-[calc(80px+env(safe-area-inset-bottom))] text-[var(--text-primary)] md:pb-8"><AdminNavigation/><div className="mx-auto max-w-[1120px] space-y-6 px-4 py-5 md:px-6 md:py-8 lg:px-8"><PageHeader title="Dashboard" subtitle="ড্যাশবোর্ড" actions={<Button variant="secondary" onClick={() => void refresh()} disabled={loading} loading={loading}><RefreshCw size={20} strokeWidth={1.75}/>Refresh</Button>}/>
    {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--status-danger-text)]/20 bg-[var(--status-danger-bg)] p-4 text-[14px] text-[var(--status-danger-text)]"><span className="flex items-center gap-2"><AlertCircle size={20} strokeWidth={1.75}/>{error}</span><Button variant="ghost" onClick={() => void refresh()}>Retry</Button></div>}
    <section className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">{statsCards.map(card => { const stat = <StatCard label={card.label} value={loading ? <Skeleton className="h-8 w-28"/> : card.value} helper={card.kind === "pending" && !loading ? formatMoney(stats.pending_payments_amount) : undefined}/>; return card.label === "Pending Payments" ? <Link key={card.label} to="/admin/payments?status=pending" className="rounded-xl focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]">{stat}</Link> : <div key={card.label}>{stat}</div>; })}</section>
    <div className="grid gap-6 lg:grid-cols-[1.2fr_.8fr]"><Card title="Monthly collection" action={<span className="text-[12px] text-[var(--text-secondary)]">Last 6 months · BDT</span>} className="min-w-0"><div className="mb-2 text-[12px] text-[var(--text-muted)]">Monthly totals</div>{loading ? <div className="space-y-3 pt-4">{[0,1,2,3].map(item => <Skeleton key={item} className="h-8 w-full"/>)}</div> : stats.monthly_collection.length === 0 ? <EmptyState title="No collection data available" help="Collection totals will appear here."/> : <div className="relative mt-2 h-56"><div aria-hidden="true" className="absolute inset-0 flex flex-col justify-between"><div className="border-t border-[var(--border)]"/><div className="border-t border-[var(--border)]"/><div className="border-t border-[var(--border)]"/><div className="border-t border-[var(--border)]"/></div><div className="relative z-10 flex h-full items-end gap-2 sm:gap-4">{stats.monthly_collection.map(item => { const amount = Number(item.total); const height = amount === 0 ? 3 : Math.max(8, amount / chartMax * 100); const label = monthLabel(item.month); return <div key={item.month} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2"><div className="flex h-44 w-full items-end"><div title={formatMoney(amount)} className="w-full rounded-t-md bg-[var(--accent-600)] transition-[height] duration-150" style={{ height: `${height}%` }}/></div><span className="max-w-full truncate text-[12px] text-[var(--text-secondary)]">{label}</span></div>; })}</div></div>}</Card>
      <Card title="Top dues" action={<Link to="/admin/dues" className="inline-flex min-h-10 items-center gap-1 text-[14px] font-medium text-[var(--accent-700)]">View all <ArrowRight size={20} strokeWidth={1.75}/></Link>} className="min-w-0">{loading ? <div className="space-y-3">{[0,1,2,3,4].map(item => <Skeleton key={item} className="h-14 w-full"/>)}</div> : topDues.length === 0 ? <EmptyState title="No dues to show" help="Everyone is paid up."/> : <div className="divide-y divide-[var(--border)]">{topDues.map(row => <Link key={row.student_id} to={`/admin/students?student=${encodeURIComponent(row.student_id)}`} className="flex min-h-14 items-center justify-between gap-3 py-3 hover:bg-[var(--page-background)]"><div className="min-w-0"><p className="break-words text-[14px] font-medium text-[var(--text-primary)]">{row.full_name}</p><p className="mt-1 truncate text-[12px] text-[var(--text-secondary)]">{row.course_name} · {row.batch_name}</p></div><Badge tone="danger">{formatMoney(row.due)}</Badge></Link>)}</div>}</Card></div>
  </div></main>;
}

function formatMoney(value: number) { return `৳ ${Number(value || 0).toLocaleString("en-US")}`; }
function monthLabel(value: string) { const [year, month] = value.split("-").map(Number); return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }); }
