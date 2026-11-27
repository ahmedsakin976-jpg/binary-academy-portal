import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { AlertCircle, ArrowRight, Calendar, Clock, CreditCard, GraduationCap, HelpCircle, LayoutList, MessageSquare, Phone, RefreshCw, Users, Wallet, X } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Button, EmptyState, Skeleton } from "@/components/design-system";
import { supabase } from "@/lib/supabase";
import { DonutChart, HorizontalBars } from "@/components/charts";
import { AdminStudentAcademicTabs } from "@/pages/AdminStudentAcademicTabs";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import "@/components/dashboard/dashboard.css";

type Branch = "muktarpara" | "satpai" | "online";
type Tab = "overview" | "finance" | "students" | "academics";

// [All Type Definitions Remain Exactly the Same]
type OverviewData = { generated_at: string; month: string; branch: Branch | null; attention: { pending_payments: number; pending_amount: number; no_login: number; password_not_changed: number; unenrolled: number; dues_30_plus: number; }; stats: { active_students: number; new_students: number; new_students_prev: number; collected: number; collected_prev: number; total_due: number; students_with_due: number; payable_total: number; paid_total: number; collection_rate: number | null; attendance_7d: number | null; attendance_prev_7d: number | null; attendance_records_7d: number | null; }; monthly_collection: { month: string; label: string; total: number }[]; top_dues: { student_id: string; name: string; phone: string; guardian_phone: string; course: string; batch: string; branch: string; due: number; overdue_amount: number; days_since: number; }[]; recent_activity: { type: string; who: string; amount: number | null; at: string; }[]; };
type TodayData = { date: string; sessions_today: { batch_id: string; batch: string; branch: string; title: string; starts_at: string; platform: string; attendance_marked: boolean; }[]; open_quizzes: { title: string; batch: string; closes_at: string; taken: number; eligible: number; }[]; followups: { overdue: number; today: number; next7: number }; };
type FinanceData = { month: string; branch: Branch | null; due_ageing: { bucket: "0-30" | "31-60" | "61+"; students: number; amount: number }[]; payment_methods: { method: "bkash" | "nagad" | "cash"; count: number; amount: number }[]; course_revenue: { course: string; collected: number; due: number; students: number }[]; branch_comparison: { branch: string; collected: number; due: number; students: number }[]; };
type AttentionChip = { label: string; count: number; href: string; tone: "amber" | "neutral" | "danger"; icon: ReactNode; };

const BRANCHES: { value: Branch | null; label: string }[] = [{ value: null, label: "All branches" }, { value: "muktarpara", label: "Muktarpara" }, { value: "satpai", label: "Satpai" }, { value: "online", label: "Online" }];
const MONTHS: { value: string; label: string }[] = (() => { const now = new Date(); const months: { value: string; label: string }[] = []; for (let i = 0; i < 12; i++) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); months.push({ value: d.toISOString().slice(0, 7) + "-01", label: d.toLocaleDateString("en-US", { month: "short", year: "numeric" }), }); } return months; })();

function formatMoney(value: number) { return `৳ ${Math.round(Number(value || 0)).toLocaleString("en-US")}`; }
function formatTimeDhaka(iso: string) { return new Date(iso).toLocaleTimeString("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit" }); }
function relativeTime(iso: string) { const d = new Date(iso).getTime(); const now = Date.now(); const diff = now - d; const minutes = Math.floor(diff / 60000); if (minutes < 1) return "just now"; if (minutes < 60) return `${minutes} min ago`; const hours = Math.floor(diff / 3600000); if (hours < 24) return `${hours} hr ago`; const days = Math.floor(diff / 86400000); return `${days} day${days > 1 ? "s" : ""} ago`; }
function logDashboardError(error: unknown) { console.error("Dashboard request failed:", error); }
const TAB_VALUES: Tab[] = ["overview", "finance", "students", "academics"];
function tabFromHash(): Tab { const value = window.location.hash.slice(1); return TAB_VALUES.includes(value as Tab) ? value as Tab : "overview"; }

function AnimatedValue({ value, format }: { value: number; format: (value: number) => string }) {
  const [shown, setShown] = useState(0);
  const animated = useRef(false);
  useEffect(() => {
    if (value === 0 || animated.current) { if (animated.current) setShown(value); return; }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(value); animated.current = true; return; }
    let frame = 0; let started = 0;
    const tick = (now: number) => { if (!started) started = now; const progress = Math.min(1, (now - started) / 600); setShown(value * (1 - Math.pow(1 - progress, 3))); if (progress < 1) frame = requestAnimationFrame(tick); else animated.current = true; };
    frame = requestAnimationFrame(tick); return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{format(shown)}</>;
}

export default function AdminDashboard() {
  const { user, profile, loading: authLoading, profileError } = useAuth();
  const { pathname, search } = useLocation();
  const [tab, setTab] = useState<Tab>(tabFromHash);
  const [branch, setBranch] = useState<Branch | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [today, setToday] = useState<TodayData | null>(null);
  const [financeData, setFinanceData] = useState<FinanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [todayLoading, setTodayLoading] = useState(true);
  const [todayError, setTodayError] = useState("");
  const [error, setError] = useState("");
  const [financeLoading, setFinanceLoading] = useState(false);
  const [financeError, setFinanceError] = useState("");
  const [liveTime, setLiveTime] = useState(new Date());
  const [refreshToken, setRefreshToken] = useState(0);
  const overviewRequest = useRef(0);
  const todayRequest = useRef(0);
  const financeRequest = useRef(0);
  const awaySince = useRef<number | null>(null);
  useEffect(() => { const timer = window.setInterval(() => setLiveTime(new Date()), 60000); return () => window.clearInterval(timer); }, []);
  useEffect(() => { const syncTab = () => setTab(tabFromHash()); window.addEventListener("hashchange", syncTab); return () => window.removeEventListener("hashchange", syncTab); }, []);

  const fetchOverview = useCallback(async () => {
    const request = ++overviewRequest.current;
    setLoading(true); setError(""); setOverview(null);
    try { const ovRes = await supabase.rpc("admin_dash_overview", { p_branch: branch ?? null, p_month: month }); if (ovRes.error) throw ovRes.error; if (request === overviewRequest.current) setOverview(ovRes.data as OverviewData); }
    catch (err: unknown) { if (request === overviewRequest.current) { logDashboardError(err); setError(err instanceof Error ? err.message : "Could not load dashboard data."); } }
    finally { if (request === overviewRequest.current) setLoading(false); }
  }, [branch, month]);

  useEffect(() => { if (profile?.role === "admin") void fetchOverview(); }, [profile?.role, fetchOverview]);

  const fetchToday = useCallback(async () => {
    const request = ++todayRequest.current;
    setTodayLoading(true); setTodayError("");
    try { const { data, error: todayError } = await supabase.rpc("staff_dash_today"); if (todayError) throw todayError; if (request === todayRequest.current) setToday(data as TodayData); }
    catch (err: unknown) { if (request === todayRequest.current) { logDashboardError(err); setToday(null); setTodayError("Could not load today's classes."); } }
    finally { if (request === todayRequest.current) setTodayLoading(false); }
  }, []);

  useEffect(() => { if (profile?.role === "admin") void fetchToday(); }, [profile?.role, fetchToday]);

  const fetchFinance = useCallback(async () => {
    const request = ++financeRequest.current;
    setFinanceLoading(true); setFinanceError(""); setFinanceData(null);
    try { const res = await supabase.rpc("admin_dash_finance", { p_branch: branch, p_month: month }); if (res.error) throw res.error; if (request === financeRequest.current) setFinanceData(res.data as FinanceData); }
    catch (err: unknown) { if (request === financeRequest.current) setFinanceError(err instanceof Error ? err.message : "Could not load finance data."); }
    finally { if (request === financeRequest.current) setFinanceLoading(false); }
  }, [branch, month]);

  useEffect(() => { if (profile?.role === "admin") void fetchFinance(); }, [profile?.role, fetchFinance]);
  const refreshDashboard = useCallback(() => {
    void fetchOverview(); void fetchToday();
    if (tab === "finance") void fetchFinance();
    if (tab === "students" || tab === "academics") setRefreshToken(value => value + 1);
  }, [fetchFinance, fetchOverview, fetchToday, tab]);
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") awaySince.current = Date.now();
      else if (awaySince.current != null) {
        const awayFor = Date.now() - awaySince.current; awaySince.current = null;
        if (awayFor > 5 * 60 * 1000 && profile?.role === "admin") refreshDashboard();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [profile?.role, refreshDashboard]);
  const selectTab = (next: Tab) => { setTab(next); window.history.replaceState(window.history.state, "", `${pathname}${search}#${next}`); };
  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, current: Tab) => {
    const currentIndex = TAB_VALUES.indexOf(current);
    const next = event.key === "ArrowRight" ? TAB_VALUES[(currentIndex + 1) % TAB_VALUES.length] : event.key === "ArrowLeft" ? TAB_VALUES[(currentIndex - 1 + TAB_VALUES.length) % TAB_VALUES.length] : event.key === "Home" ? TAB_VALUES[0] : event.key === "End" ? TAB_VALUES[TAB_VALUES.length - 1] : null;
    if (next) { event.preventDefault(); selectTab(next); document.getElementById(`dashboard-tab-${next}`)?.focus(); }
  };

  if (authLoading) return <div className="mx-auto max-w-7xl space-y-6 px-4 py-8"><Skeleton className="h-16 w-64 rounded-2xl"/><div className="grid grid-cols-2 lg:grid-cols-3 gap-6"><Skeleton className="h-40 rounded-[2rem]"/><Skeleton className="h-40 rounded-[2rem]"/><Skeleton className="h-40 rounded-[2rem]"/></div><Skeleton className="h-[400px] w-full rounded-[2.5rem]"/></div>;
  if (profileError) return <div role="alert" className="rounded-xl border border-[var(--status-danger-text)]/20 bg-[var(--status-danger-bg)] p-4 text-[var(--status-danger-text)]">{profileError}</div>;
  if (!user || !profile) return <Navigate to="/" replace />;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace />;

  const data = overview; const todayData = today; const now = new Date();
  const firstName = profile.full_name?.split(" ")[0] || "Admin";
  const updatedAgo = data?.generated_at ? relativeTime(data.generated_at) : "just now";
  const stats = data?.stats;
  const monthly = (data?.monthly_collection ?? []).map(row => ({ ...row, total: Number(row.total ?? 0) }));
  const topDues = (data?.top_dues ?? []).map(row => ({ ...row, due: Number(row.due ?? 0), overdue_amount: Number(row.overdue_amount ?? 0), days_since: Number(row.days_since ?? 0) }));
  const recentActivity = (data?.recent_activity ?? []).map(row => ({ ...row, amount: row.amount == null ? null : Number(row.amount) }));
  const attention = data?.attention;

  const collected = Number(stats?.collected ?? 0);
  const collectedPrev = Number(stats?.collected_prev ?? 0);
  const collectedDelta = collectedPrev === 0 ? null : ((collected - collectedPrev) / collectedPrev) * 100;
  const totalDue = Number(stats?.total_due ?? 0);
  const studentsWithDue = Number(stats?.students_with_due ?? 0);
  const activeStudents = Number(stats?.active_students ?? 0);
  const newStudents = Number(stats?.new_students ?? 0);
  const pendingPayments = Number(attention?.pending_payments ?? 0);
  const collectionRate = stats?.collection_rate == null ? null : Number(stats.collection_rate);
  const payableTotal = Number(stats?.payable_total ?? 0);
  const paidTotal = Number(stats?.paid_total ?? 0);

  const attentionChips = ([
    { label: "payments to approve", count: pendingPayments, href: "/admin/payments", tone: "amber", icon: <CreditCard size={14} /> },
    { label: "dues 30+ days old", count: Number(attention?.dues_30_plus ?? 0), href: "/admin/dues", tone: "danger", icon: <Calendar size={14} /> },
    { label: "follow-ups due", count: Number(todayData?.followups.overdue ?? 0) + Number(todayData?.followups.today ?? 0), href: "/admin/student-index", tone: "amber", icon: <LayoutList size={14} /> },
    { label: "quizzes closing soon", count: todayData?.open_quizzes.filter(q => new Date(q.closes_at).getTime() - now.getTime() <= 86400000).length ?? 0, href: "/admin/quizzes", tone: "amber", icon: <Clock size={14} /> },
    { label: "classes without attendance", count: todayData?.sessions_today.filter(s => !s.attendance_marked).length ?? 0, href: "/admin/attendance", tone: "danger", icon: <Calendar size={14} /> },
    { label: "without a login", count: Number(attention?.no_login ?? 0), href: "/admin/students", tone: "neutral", icon: <Users size={14} /> },
    { label: "password not changed", count: Number(attention?.password_not_changed ?? 0), href: "/admin/students", tone: "neutral", icon: <X size={14} /> },
    { label: "unenrolled students", count: Number(attention?.unenrolled ?? 0), href: "/admin/students", tone: "neutral", icon: <GraduationCap size={14} /> },
  ] satisfies AttentionChip[]).filter(c => c.count > 0);

  const tabs = [{ value: "overview", label: "Overview" }, { value: "finance", label: "Finance" }, { value: "students", label: "Students" }, { value: "academics", label: "Academics" }];

  return (
    <div className="dash-theme pb-24 overflow-x-hidden">
      <div className="dash-content space-y-5">

        {/* Modern Header */}
        <header className="dash-glass">
          <div className="dash-topline"><span className="dash-breadcrumb">Binary Academy <span aria-hidden="true">›</span> Dashboard</span><span className="dash-live"><i className="dash-live-dot"/> {liveTime.toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka", weekday: "short", day: "2-digit", month: "short" })} &nbsp;{liveTime.toLocaleTimeString("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit" })}</span><button type="button" onClick={refreshDashboard} className="grid min-h-10 min-w-10 place-items-center rounded-full border border-white bg-white/70 text-[var(--dash-muted)]" aria-label="Refresh dashboard"><RefreshCw size={17}/></button><span className="dash-profile"><span aria-hidden="true" className="dash-avatar">{firstName.slice(0, 1).toUpperCase()}</span><span><span className="dash-profile-name block">{profile.full_name || firstName}</span><span className="dash-profile-role">Administrator</span></span></span></div>
          <div className="dash-greeting"><h1>Welcome Back,<span className="dash-firstname">{firstName}</span></h1><p className="dash-subtitle">আপনার একাডেমির আজকের সারসংক্ষেপ</p>{pendingPayments > 0 && <p className="dash-status"><CreditCard size={14}/>{pendingPayments} payments pending review</p>}</div>
          <div className="dash-filterbar"><div className="dash-segment" aria-label="Branch filter">{BRANCHES.map(b => <button key={String(b.value)} type="button" aria-pressed={branch === b.value} onClick={() => setBranch(b.value)}>{b.value == null ? "All" : b.label}</button>)}</div><select aria-label="Filter by month" value={month ?? ""} onChange={e => setMonth(e.target.value || null)} className="dash-month"><option value="">Current month</option>{MONTHS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}</select></div>
        </header>

        {error && (
          <div role="alert" className="flex items-center justify-between rounded-2xl bg-red-50 p-4 border border-red-100 shadow-sm">
            <span className="flex items-center gap-2 text-sm font-bold text-red-700"><AlertCircle size={20} /> Dashboard data could not be loaded. {error}</span>
            <Button variant="ghost" onClick={() => void fetchOverview()} className="hover:bg-red-100 text-red-800">Retry</Button>
          </div>
        )}

        {/* Action Center (Urgent Chips) */}
        {attentionChips.length > 0 && (
          <section className="flex items-center gap-3 overflow-x-auto pb-4 pt-2 scrollbar-hide snap-x">
            <div className="shrink-0 snap-start text-xs font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 mr-2 flex items-center gap-2">
               Action Center <ArrowRight size={14}/>
            </div>
            {attentionChips.slice(0, 8).map((chip, idx) => {
              const toneStyles = {
                amber: "bg-amber-50/80 border-amber-200 text-amber-800 hover:bg-amber-100 shadow-amber-500/10 dark:bg-amber-500/10 dark:border-amber-500/20 dark:text-amber-300 dark:hover:bg-amber-500/15",
                danger: "bg-red-50/80 border-red-200 text-red-800 hover:bg-red-100 shadow-red-500/10 dark:bg-red-500/10 dark:border-red-500/20 dark:text-red-300 dark:hover:bg-red-500/15",
                neutral: "bg-slate-50 dark:bg-slate-800/70/80 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-100 shadow-slate-500/5",
              };
              return (
                <Link key={idx} to={chip.href} className={`shrink-0 snap-start inline-flex items-center gap-2.5 rounded-full border px-4 py-2 text-xs font-bold transition-all shadow-sm ${toneStyles[chip.tone]}`}>
                  <span className={chip.tone === 'amber' ? 'text-amber-500' : chip.tone === 'danger' ? 'text-red-500' : 'text-slate-400 dark:text-slate-500'}>{chip.icon}</span>
                  <span className="tabular-nums text-sm font-black">{chip.count}</span> {chip.label}
                </Link>
              )
            })}
          </section>
        )}

        {/* Main Navigation Tabs */}
        <nav className="dash-tabs" role="tablist" aria-label="Dashboard sections">
          {tabs.map(t => (
            <button
              key={t.value} id={`dashboard-tab-${t.value}`} type="button" role="tab" aria-selected={tab === t.value} aria-controls={`dashboard-panel-${t.value}`} tabIndex={tab === t.value ? 0 : -1}
              onClick={() => selectTab(t.value as Tab)} onKeyDown={event => handleTabKeyDown(event, t.value as Tab)}
              className={`min-h-12 px-6 rounded-2xl text-sm font-black transition-all ${
                tab === t.value ? "bg-slate-900 text-white shadow-md dark:bg-indigo-600 dark:shadow-indigo-500/10" : "bg-white dark:bg-slate-900/80 text-slate-500 dark:text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:bg-slate-800/70 hover:text-slate-900 dark:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {tab === "overview" && (
          <div id="dashboard-panel-overview" role="tabpanel" aria-labelledby="dashboard-tab-overview" tabIndex={0} className="space-y-8 animate-in fade-in duration-300">
            
            {/* KPI Grid (Executive Level) */}
            <div className="dash-main-grid"><section className="dash-kpi-grid">

              <article className="group relative overflow-hidden rounded-[2rem] bg-white dark:bg-slate-900/80 p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 dark:border-white/10 hover:shadow-xl hover:-translate-y-1 transition-all">
                <div className="absolute -right-6 -top-6 h-32 w-32 rounded-full bg-blue-500/10 group-hover:scale-150 transition-transform duration-700" />
                <div className="relative z-10 flex items-center justify-between mb-4">
                  <div className="rounded-2xl p-3 bg-blue-50 text-blue-600 shadow-inner"><Users size={20} strokeWidth={2.5}/></div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">Total Active</span>
                </div>
                <div className="relative z-10">
                  <p className="text-4xl font-black text-slate-900 dark:text-white">{error ? "—" : <AnimatedValue value={activeStudents} format={value => Math.round(value).toLocaleString("en-US")}/>}</p>
                  <p className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500">Currently enrolled students</p>
                  <p className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400">{error ? "Data unavailable" : `${newStudents >= Number(stats?.new_students_prev ?? 0) ? "+" : ""}${newStudents - Number(stats?.new_students_prev ?? 0)} new this month`}</p>
                </div>
              </article>

              <article className="group relative overflow-hidden rounded-[2rem] bg-white dark:bg-slate-900/80 p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 dark:border-white/10 hover:shadow-xl hover:-translate-y-1 transition-all">
                <div className="absolute -right-6 -top-6 h-32 w-32 rounded-full bg-emerald-500/10 group-hover:scale-150 transition-transform duration-700" />
                <div className="relative z-10 flex items-center justify-between mb-4">
                  <div className="rounded-2xl p-3 bg-emerald-50 text-emerald-600 shadow-inner"><Wallet size={20} strokeWidth={2.5}/></div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">Monthly Revenue · Paid</span>
                </div>
                <div className="relative z-10">
                  <p className="text-4xl font-black text-slate-900 dark:text-white">{error ? "—" : <AnimatedValue value={collected} format={formatMoney}/>}</p>
                  <p className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400">{error ? "Data unavailable" : `${formatMoney(totalDue)} outstanding due`}</p>
                  <p className={`mt-1 text-xs font-bold ${collectedDelta && collectedDelta >= 0 ? 'text-emerald-500' : 'text-slate-500 dark:text-slate-400 dark:text-slate-500'}`}>
                    {error || collectedDelta === null ? "First collections" : `${collectedDelta >= 0 ? "+" : ""}${collectedDelta.toFixed(0)}% vs last month`}
                  </p>
                </div>
              </article>

              <article className="group relative overflow-hidden rounded-[2rem] bg-white dark:bg-slate-900 p-6 shadow-sm border border-slate-200 dark:border-white/10 transition-all hover:-translate-y-1 hover:shadow-lg">
                <div className="relative z-10 mb-4 flex items-center justify-between"><div className="rounded-2xl bg-indigo-50 p-3 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"><Calendar size={20}/></div><span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Attendance · 7 days</span></div>
                <p className="text-4xl font-black text-slate-900 dark:text-white">{error || stats?.attendance_7d == null ? "—" : <AnimatedValue value={Number(stats.attendance_7d)} format={value => `${Math.round(value)}%`}/>}</p>
                <p className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400">{stats?.attendance_records_7d ?? 0} attendance records</p>
              </article>

              <article className="group relative overflow-hidden rounded-[2rem] bg-white dark:bg-slate-900/80 p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 dark:border-white/10 hover:shadow-xl hover:-translate-y-1 hover:border-red-200 transition-all">
                <div className="absolute -right-6 -top-6 h-32 w-32 rounded-full bg-red-500/10 group-hover:scale-150 transition-transform duration-700" />
                <div className="relative z-10 flex items-center justify-between mb-4">
                  <div className="rounded-2xl p-3 bg-red-50 text-red-600 shadow-inner"><AlertCircle size={20} strokeWidth={2.5}/></div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">Total Due</span>
                </div>
                <div className="relative z-10">
                  <p className="text-4xl font-black text-red-600">{error ? "—" : <AnimatedValue value={totalDue} format={formatMoney}/>}</p>
                  <p className="mt-1 text-xs font-bold text-red-400">{error ? "Data unavailable" : `${studentsWithDue.toLocaleString()} of ${activeStudents.toLocaleString()} students owe fees`}</p>
                </div>
              </article>


            </section><section className="dash-dark-card"><div className="flex items-center justify-between"><h2>This week</h2><span className="dash-live-label"><i/>Live</span></div><p className="mt-4 text-xs text-indigo-100">Weekly attendance series is not returned by the existing dashboard RPC.</p><div className="dash-hero-metrics"><div className="dash-hero-metric">Attendance · 7 days<strong>{stats?.attendance_7d == null ? "—" : `${Number(stats.attendance_7d).toFixed(0)}%`}</strong></div><div className="dash-hero-metric">Attendance records<strong>{stats?.attendance_records_7d ?? "—"}</strong></div></div></section></div>

            {/* Financial Charts */}
            <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="dark:bg-slate-900/80 dark:border-white/10 dark:backdrop-blur-xl bg-white dark:bg-slate-900/80 rounded-[2.5rem] border border-white/10 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6 sm:p-8">
                 <div className="mb-6">
                   <h2 className="text-xl font-black text-slate-900 dark:text-white">Revenue Collection</h2>
                   <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-1">
                     {collectedDelta === null ? "No collections recorded yet this month" : collectedDelta >= 0 ? `Up ${collectedDelta.toFixed(0)}% on last month` : `Down ${Math.abs(collectedDelta).toFixed(0)}% on last month`}
                   </p>
                 </div>
                 <div role="img" aria-label="Revenue Collection" className="relative h-[250px] w-full">
                   <ResponsiveContainer width="100%" height="100%"><AreaChart data={monthly.slice(-6)} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}><defs><linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10b981" stopOpacity={0.32}/><stop offset="95%" stopColor="#10b981" stopOpacity={0.02}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false}/><XAxis dataKey="label" tick={{ fill: "var(--text-muted)", fontSize: 11 }} axisLine={false} tickLine={false}/><YAxis tickFormatter={value => `৳${Number(value) / 1000}k`} tick={{ fill: "var(--text-muted)", fontSize: 11 }} axisLine={false} tickLine={false} width={48}/><Tooltip formatter={(value: number) => [formatMoney(value), "Collected"]} contentStyle={{ borderRadius: 14, border: "1px solid var(--border)", background: "var(--surface)" }}/><Area isAnimationActive={!window.matchMedia("(prefers-reduced-motion: reduce)").matches} type="monotone" dataKey="total" stroke="#10b981" strokeWidth={3} fill="url(#revenueFill)" activeDot={{ r: 5 }}/></AreaChart></ResponsiveContainer>
                 </div>
              </div>

              <div className="dark:bg-slate-900/80 dark:border-white/10 dark:backdrop-blur-xl bg-white dark:bg-slate-900/80 rounded-[2.5rem] border border-white/10 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6 sm:p-8 flex flex-col items-center">
                 <div className="mb-4 w-full">
                   <h2 className="text-xl font-black text-slate-900 dark:text-white">Fees Collected</h2>
                   <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-1">Current Month Status</p>
                 </div>
                 {collectionRate == null ? (
                   <div className="flex-1 flex items-center justify-center w-full bg-slate-50 dark:bg-slate-800/70 rounded-2xl"><EmptyState title="No active fees yet" help="There are no payable fees to show a collection rate." /></div>
                 ) : (
                   <div className="relative h-[260px] w-full flex flex-col items-center justify-center">
                     <DonutChart
                       data={[
                         { name: "Paid", value: paidTotal, color: "#10b981" },
                         { name: "Remaining", value: Math.max(0, payableTotal - paidTotal), color: "#f1f5f9" },
                       ]}
                       centreLabel={collectionRate.toFixed(0) + "%"}
                       centreSublabel={`${formatMoney(paidTotal)} paid of ${formatMoney(payableTotal)}`}
                       ariaLabel="Fees Collected"
                     />
                   </div>
                 )}
              </div>
            </section>

            <section className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-slate-900 sm:p-8">
              <div className="mb-5"><h2 className="text-xl font-black text-slate-900 dark:text-white">Branch Performance</h2><p className="mt-1 text-xs font-bold uppercase tracking-widest text-slate-400">Collected revenue vs outstanding dues</p></div>
              {financeError ? <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-[var(--status-danger-text)]/20 bg-[var(--status-danger-bg)] p-4 text-sm text-[var(--status-danger-text)]"><span>Branch comparison is unavailable.</span><Button variant="ghost" onClick={() => void fetchFinance()}>Retry</Button></div> : financeData?.branch_comparison.length ? <div role="img" aria-label="Branch Performance" className="h-[260px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={financeData.branch_comparison} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false}/><XAxis dataKey="branch" tickFormatter={value => String(value).split("_").join(" ")} tick={{ fill: "var(--text-muted)", fontSize: 11 }} axisLine={false} tickLine={false}/><YAxis tickFormatter={value => `৳${Number(value) / 1000}k`} tick={{ fill: "var(--text-muted)", fontSize: 11 }} axisLine={false} tickLine={false} width={48}/><Tooltip formatter={(value: number, name: string) => [formatMoney(value), name === "collected" ? "Collected" : "Due"]} contentStyle={{ borderRadius: 14, border: "1px solid var(--border)", background: "var(--surface)" }}/><Bar isAnimationActive={!window.matchMedia("(prefers-reduced-motion: reduce)").matches} dataKey="collected" name="Collected" fill="#10b981" radius={[6, 6, 0, 0]}/><Bar isAnimationActive={!window.matchMedia("(prefers-reduced-motion: reduce)").matches} dataKey="due" name="Due" fill="#6366f1" radius={[6, 6, 0, 0]}/></BarChart></ResponsiveContainer></div> : <div className="grid h-36 place-items-center text-sm text-slate-500 dark:text-slate-400">{financeLoading ? "Loading branch data…" : "No branch comparison data available."}</div>}
            </section>

            {/* Operational Lists & Quick Actions */}
            <section className="grid gap-6 lg:grid-cols-[1fr_1fr]">
              
              <div className="dark:bg-slate-900/80 dark:border-white/10 dark:backdrop-blur-xl bg-white dark:bg-slate-900/80 rounded-[2.5rem] border border-white/10 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden flex flex-col">
                <div className="bg-slate-50 dark:bg-slate-800/70/50 p-6 sm:p-8 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-black text-slate-900 dark:text-white">Top Dues</h2>
                    <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-1">Highest outstanding balances</p>
                  </div>
                  <Link to="/admin/dues" className="h-10 w-10 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 dark:text-slate-500 hover:bg-slate-50 dark:bg-slate-800/70 hover:text-blue-600 transition-colors shadow-sm"><ArrowRight size={18} strokeWidth={2.5}/></Link>
                </div>
                
                <div className="p-4 flex-1">
                  {topDues.length === 0 ? (
                    <div className="py-12 flex justify-center"><EmptyState title="All clear" help="No dues to show right now." /></div>
                  ) : (
                    <div className="space-y-2">
                      {topDues.map(row => {
                        const phoneDigits = (row.guardian_phone || row.phone || "").replace(/\D/g, "");
                        const whatsappPhone = phoneDigits.startsWith("880") ? phoneDigits : phoneDigits.startsWith("0") ? `88${phoneDigits.slice(1)}` : `88${phoneDigits}`;
                        const reminder = `Assalamu alaikum. This is a reminder from Binary Academy. ${row.name}'s fee due is ৳${row.due} for ${row.course}. Please pay via bKash/Nagad and submit the TrxID in the portal. Thank you.`;
                        return (
                        <div key={row.student_id} className="group flex items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-slate-900/80 hover:bg-slate-50 dark:bg-slate-800/70 border border-transparent hover:border-slate-100 dark:border-white/10 transition-all">
                          <div className="min-w-0">
                            <Link aria-label={`View ${row.name}`} to={`/admin/students?student=${encodeURIComponent(row.student_id)}`} className="text-sm font-bold text-slate-900 dark:text-white hover:text-blue-600 truncate block">
                              {row.name}
                            </Link>
                            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 mt-0.5 truncate">{row.course} · {row.batch}</p>
                          </div>
                          
                          <div className="flex items-center gap-3 shrink-0">
                            <div className="text-right">
                              <p className={`text-sm font-black ${row.days_since >= 60 ? "text-red-600" : row.days_since >= 30 ? "text-amber-600" : "text-slate-700 dark:text-slate-200"}`}>
                                {formatMoney(row.due)}
                              </p>
                              <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500">{row.days_since} days old</p>
                            </div>
                            <div className="top-dues-actions flex gap-1.5">
                              <a aria-label={`Call ${row.name}`} href={`tel:${phoneDigits}`} className="grid min-h-11 min-w-11 place-items-center rounded-lg bg-slate-100 text-slate-500 hover:bg-blue-100 hover:text-blue-600 transition-colors"><Phone size={14} strokeWidth={2.5}/></a>
                              <a aria-label={`WhatsApp ${row.name}`} href={`https://wa.me/${whatsappPhone}?text=${encodeURIComponent(reminder)}`} target="_blank" rel="noopener noreferrer" className="grid min-h-11 min-w-11 place-items-center rounded-lg bg-slate-100 text-slate-500 hover:bg-emerald-100 hover:text-emerald-600 transition-colors"><MessageSquare size={14} strokeWidth={2.5}/></a>
                            </div>
                          </div>
                        </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-6 flex flex-col">
                <div className="dark:bg-slate-900/80 dark:border-white/10 dark:backdrop-blur-xl bg-white dark:bg-slate-900/80 rounded-[2.5rem] border border-white/10 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
                  <div className="bg-slate-50 dark:bg-slate-800/70/50 p-6 border-b border-slate-100 dark:border-white/10">
                    <h2 className="text-xl font-black text-slate-900 dark:text-white">Today</h2>
                    <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-1">Schedule & Deadlines</p>
                  </div>
                  <div className="p-4 sm:p-6">
                    {todayLoading ? (
                      <div className="space-y-3" role="status" aria-label="Loading today's classes"><Skeleton className="h-16 w-full rounded-2xl"/><Skeleton className="h-16 w-full rounded-2xl"/></div>
                    ) : todayError ? (
                      <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-[var(--status-danger-text)]/20 bg-[var(--status-danger-bg)] p-4 text-sm text-[var(--status-danger-text)]"><span>{todayError}</span><Button variant="ghost" onClick={() => void fetchToday()}>Retry</Button></div>
                    ) : todayData?.sessions_today.length ? (
                      <div className="space-y-3">
                        {todayData.sessions_today.map(s => (
                          <div key={s.batch_id} className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-slate-100 dark:border-white/10 bg-slate-50 dark:bg-slate-800/70">
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-slate-900 dark:text-white">{s.batch}</p>
                              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500">{formatTimeDhaka(s.starts_at)} · {s.platform}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-widest ${s.attendance_marked ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20" : "bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20"}`}>
                                {s.attendance_marked ? "Marked" : "Unmarked"}
                              </span>
                              {!s.attendance_marked && (
                                <Link to="/admin/attendance" className="h-8 rounded-lg px-3 flex items-center text-xs font-bold text-blue-600 hover:bg-blue-50 transition-colors">Mark</Link>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-6 flex justify-center"><p className="text-sm font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500">No classes scheduled today.</p></div>
                    )}
                    
                    {todayData?.open_quizzes.length ? (
                      <div className="mt-6 border-t border-slate-100 dark:border-white/10 pt-6">
                        <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-3">Open Quizzes</p>
                        <div className="space-y-3">
                          {todayData.open_quizzes.map(q => (
                            <div key={q.title} className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-slate-100 dark:border-white/10 bg-white dark:bg-slate-900/80 shadow-sm">
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-slate-900 dark:text-white">{q.title}</p>
                                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500">{q.batch} · {q.taken} of {q.eligible} taken</p>
                              </div>
                              <span className="text-xs font-black text-slate-600 dark:text-slate-300">{new Date(q.closes_at).toLocaleTimeString("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit" })}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="dark:bg-slate-900/80 dark:border-white/10 dark:backdrop-blur-xl bg-white dark:bg-slate-900/80 rounded-[2.5rem] border border-white/10 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6 sm:p-8">
                  <h2 className="text-xl font-black text-slate-900 dark:text-white mb-6">Quick Actions</h2>
                  <div className="grid grid-cols-2 gap-3">
                    <Link to="/admin/students/new" className="group flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-100 dark:border-white/10 bg-slate-50 dark:bg-slate-800/70 p-4 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-600 transition-all shadow-sm">
                      <Users size={24} strokeWidth={2.5} className="text-slate-400 dark:text-slate-500 group-hover:text-blue-500" />
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200 group-hover:text-blue-700">Add Student</span>
                    </Link>
                    <Link to="/admin/payments" className="group flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-100 dark:border-white/10 bg-slate-50 dark:bg-slate-800/70 p-4 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-600 transition-all shadow-sm">
                      <CreditCard size={24} strokeWidth={2.5} className="text-slate-400 dark:text-slate-500 group-hover:text-emerald-500" />
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200 group-hover:text-emerald-700">Record Payment</span>
                    </Link>
                    <Link to="/admin/quizzes" className="group flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-100 dark:border-white/10 bg-slate-50 dark:bg-slate-800/70 p-4 hover:bg-purple-50 hover:border-purple-200 hover:text-purple-600 transition-all shadow-sm">
                      <GraduationCap size={24} strokeWidth={2.5} className="text-slate-400 dark:text-slate-500 group-hover:text-purple-500" />
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200 group-hover:text-purple-700">Create Quiz</span>
                    </Link>
                    <Link to="/admin/attendance" className="group flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-100 dark:border-white/10 bg-slate-50 dark:bg-slate-800/70 p-4 hover:bg-amber-50 hover:border-amber-200 hover:text-amber-600 transition-all shadow-sm">
                      <Calendar size={24} strokeWidth={2.5} className="text-slate-400 dark:text-slate-500 group-hover:text-amber-500" />
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200 group-hover:text-amber-700">Attendance</span>
                    </Link>
                  </div>
                </div>

              </div>
            </section>
            
            {/* Recent Activity Full Width Row */}
            <section className="dark:bg-slate-900/80 dark:border-white/10 dark:backdrop-blur-xl bg-white dark:bg-slate-900/80 rounded-[2.5rem] border border-white/10 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden flex flex-col">
                <div className="bg-slate-50 dark:bg-slate-800/70/50 p-6 sm:p-8 border-b border-slate-100 dark:border-white/10">
                  <h2 className="text-xl font-black text-slate-900 dark:text-white">Recent Activity</h2>
                  <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-1">Live Feed</p>
                </div>
                
                <div className="p-4 sm:p-6">
                  {recentActivity.length === 0 ? (
                    <div className="py-12 flex justify-center"><EmptyState title="Quiet right now" help="Activity will appear here." /></div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {recentActivity.slice(0, 6).map(item => (
                        <div key={`${item.type}-${item.at}`} className="flex items-start gap-4 p-4 rounded-2xl border border-slate-100 dark:border-white/10 bg-white dark:bg-slate-900/80 shadow-sm">
                          <div className={`mt-0.5 h-10 w-10 shrink-0 rounded-full flex items-center justify-center border-2 border-white shadow-sm ${
                            item.type.includes("approved") ? "bg-emerald-100 text-emerald-600" :
                            item.type.includes("pending") ? "bg-amber-100 text-amber-600" :
                            item.type.includes("inquiry") ? "bg-purple-100 text-purple-600" : "bg-blue-100 text-blue-600"
                          }`}>
                            {item.type.includes("payment") ? <Wallet size={16} strokeWidth={2.5}/> : item.type.includes("inquiry") ? <HelpCircle size={16} strokeWidth={2.5}/> : <Users size={16} strokeWidth={2.5}/>}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-100 leading-tight">
                              {item.type === "payment_approved" && `Payment of ${formatMoney(item.amount ?? 0)} approved for ${item.who}`}
                              {item.type === "payment_pending" && `Payment of ${formatMoney(item.amount ?? 0)} submitted by ${item.who}`}
                              {item.type === "inquiry" && `New application from ${item.who}`}
                              {item.type === "student_added" && `Student added: ${item.who}`}
                            </p>
                            <p className="text-xs font-bold text-slate-400 dark:text-slate-500 mt-1">{relativeTime(item.at)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
            </section>
          </div>
        )}

        {tab === "finance" && <div id="dashboard-panel-finance" role="tabpanel" aria-labelledby="dashboard-tab-finance" tabIndex={0}><FinanceTab data={financeData} loading={financeLoading} error={financeError} onRetry={fetchFinance} month={month} /></div>}
        {(tab === "students" || tab === "academics") && <div id={`dashboard-panel-${tab}`} role="tabpanel" aria-labelledby={`dashboard-tab-${tab}`} tabIndex={0}><AdminStudentAcademicTabs active={tab} branch={branch} refreshToken={refreshToken} /></div>}
        
      </div>
    </div>
  );
}

function FinanceTab({ data, loading, error, onRetry, month, }: { data: FinanceData | null; loading: boolean; error: string; onRetry: () => void; month: string | null; }) {
  if (loading) return <div className="mx-auto max-w-7xl space-y-6"><Skeleton className="h-12 w-48 rounded-xl" /><div className="grid grid-cols-2 gap-6 md:grid-cols-3">{[0, 1, 2, 3].map(item => <Skeleton key={item} className="h-64 rounded-[2rem]" />)}</div><Skeleton className="h-96 w-full rounded-[2.5rem]" /></div>;
  if (error) return <div role="alert" className="flex items-center justify-between rounded-2xl bg-red-50 p-4 border border-red-100 shadow-sm"><span className="flex items-center gap-2 text-sm font-bold text-red-700"><AlertCircle size={20} /> {error}</span><Button variant="ghost" onClick={() => void onRetry()} className="hover:bg-red-100 text-red-800">Retry</Button></div>;
  if (!data) return <div className="py-24 bg-white dark:bg-slate-900/80 rounded-[3rem] border border-slate-100 dark:border-white/10 shadow-sm flex justify-center"><EmptyState title="No finance data" help="Select a month to view finance details." /></div>;

  const ageingByBucket: Record<string, { students: number; amount: number }> = {};
  for (const row of data.due_ageing) ageingByBucket[row.bucket] = row;
  
  const age61 = ageingByBucket["61+"] ?? { students: 0, amount: 0 };
  const age31 = ageingByBucket["31-60"] ?? { students: 0, amount: 0 };
  const age0 = ageingByBucket["0-30"] ?? { students: 0, amount: 0 };
  const paymentMethods = data.payment_methods;
  const totalPaymentAmount = paymentMethods.reduce((sum, m) => sum + m.amount, 0);
  const topMethod = paymentMethods.reduce((a, b) => (a.amount >= b.amount ? a : b), paymentMethods[0] ?? { method: "bkash", count: 0, amount: 0 });
  const branchLabels: Record<string, string> = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      
      <section className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <div className="dark:bg-slate-900/80 dark:border-white/10 dark:backdrop-blur-xl bg-white dark:bg-slate-900/80 rounded-[2.5rem] border border-white/10 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6 sm:p-8">
          <div className="mb-6">
            <h2 className="text-xl font-black text-slate-900 dark:text-white">Dues by Age</h2>
            <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-1">61+ days: {formatMoney(age61.amount)}</p>
          </div>
          <div className="relative h-[240px] w-full">
            <HorizontalBars
              data={[
                { label: "0-30 days", value: age0.amount, color: "#94a3b8" },
                { label: "31-60 days", value: age31.amount, color: "#f59e0b" },
                { label: "61+ days", value: age61.amount, color: "#ef4444" },
              ]}
              height={240}
              ariaLabel="Dues by Age"
            />
          </div>
        </div>

        <div className="dark:bg-slate-900/80 dark:border-white/10 dark:backdrop-blur-xl bg-white dark:bg-slate-900/80 rounded-[2.5rem] border border-white/10 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6 sm:p-8 flex flex-col items-center">
          <div className="mb-4 w-full">
            <h2 className="text-xl font-black text-slate-900 dark:text-white">Payment Methods</h2>
            <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-1">
              {totalPaymentAmount === 0 ? "No approved payments this month" : `Top method: ${topMethod.method.toUpperCase()}`}
            </p>
          </div>
          {totalPaymentAmount === 0 ? (
            <div className="flex-1 flex items-center justify-center w-full bg-slate-50 dark:bg-slate-800/70 rounded-2xl"><EmptyState title="No payments yet" help="Approved payments will appear here." /></div>
          ) : (
            <div className="w-full flex flex-col gap-6">
              <div className="relative h-[220px] w-full flex justify-center">
                <DonutChart
                  data={[
                    { name: "bKash", value: paymentMethods.find(m => m.method === "bkash")?.amount ?? 0, color: "#ec4899" }, // bKash Pink
                    { name: "Nagad", value: paymentMethods.find(m => m.method === "nagad")?.amount ?? 0, color: "#f97316" }, // Nagad Orange
                    { name: "Cash", value: paymentMethods.find(m => m.method === "cash")?.amount ?? 0, color: "#cbd5e1" },
                  ]}
                  centreLabel={formatMoney(totalPaymentAmount)}
                  centreSublabel="collected"
                  ariaLabel="Payment Methods"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                {paymentMethods.map(m => (
                  <div key={m.method} className="flex flex-col items-center justify-center p-3 rounded-2xl border border-slate-100 dark:border-white/10 bg-slate-50 dark:bg-slate-800/70 text-center">
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-1">{m.method}</span>
                    <span className="text-sm font-black text-slate-900 dark:text-white">{formatMoney(m.amount)}</span>
                    <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 mt-0.5">{m.count} txns</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <div className="dark:bg-slate-900/80 dark:border-white/10 dark:backdrop-blur-xl bg-white dark:bg-slate-900/80 rounded-[2.5rem] border border-white/10 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6 sm:p-8">
          <div className="mb-6">
            <h2 className="text-xl font-black text-slate-900 dark:text-white">Revenue by Course</h2>
            <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-1">Collected & Due ({month ?? "current month"})</p>
          </div>
          <div className="relative h-[300px] w-full">
            <HorizontalBars
              data={data.course_revenue.map(c => ({
                label: `${c.course} (${c.students})`,
                value: c.collected,
                color: "#2563eb",
              }))}
              height={300}
              ariaLabel="Revenue by Course"
            />
          </div>
        </div>
        
        <div className="dark:bg-slate-900/80 dark:border-white/10 dark:backdrop-blur-xl bg-white dark:bg-slate-900/80 rounded-[2.5rem] border border-white/10 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6 sm:p-8">
          <div className="mb-6">
            <h2 className="text-xl font-black text-slate-900 dark:text-white">Branch Comparison</h2>
            <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-1">All branches</p>
          </div>
          <div className="relative h-[300px] w-full">
            <HorizontalBars
              data={data.branch_comparison.map(b => ({
                label: `${branchLabels[b.branch as Branch] ?? b.branch} (${b.students})`,
                value: b.collected,
                color: "#0f172a",
              }))}
              height={300}
              ariaLabel="Branch Comparison"
            />
          </div>
        </div>
      </section>

    </div>
  );
}