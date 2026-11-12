import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { AlertCircle, ArrowRight, Calendar, Clock, CreditCard, GraduationCap, HelpCircle, LayoutList, MessageSquare, Phone, RefreshCw, Users, UserPlus, Wallet, Activity, X, TrendingUp, BarChart3, AlertTriangle } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis, YAxis } from "recharts";
import { useAuth } from "@/auth/AuthContext";
import { Button, EmptyState, Skeleton } from "@/components/design-system";
import { supabase } from "@/lib/supabase";
import { ChartCard, DonutChart, HorizontalBars } from "@/components/charts";
import { AdminStudentAcademicTabs } from "@/pages/AdminStudentAcademicTabs";
import { Overview } from "@/components/overview/Overview";

type Branch = "muktarpara" | "satpai" | "online";
type Tab = "overview" | "finance" | "students" | "academics";
type OverviewData = {
  generated_at: string; month: string; branch: Branch | null;
  attention: { pending_payments: number; pending_amount: number; no_login: number; password_not_changed: number; unenrolled: number; dues_30_plus: number; };
  stats: { active_students: number; new_students: number; new_students_prev: number; collected: number; collected_prev: number; total_due: number; students_with_due: number; payable_total: number; paid_total: number; collection_rate: number | null; attendance_7d: number | null; attendance_prev_7d: number | null; attendance_records_7d: number | null; };
  monthly_collection: { month: string; label: string; total: number }[];
  top_dues: { student_id: string; name: string; phone: string; guardian_phone: string; course: string; batch: string; branch: string; due: number; overdue_amount: number; days_since: number; }[];
  recent_activity: { type: string; who: string; amount: number | null; at: string; }[];
};
type TodayData = {
  date: string;
  sessions_today: { batch_id: string; batch: string; branch: string; title: string; starts_at: string; platform: string; attendance_marked: boolean; }[];
  open_quizzes: { title: string; batch: string; closes_at: string; taken: number; eligible: number; }[];
  followups: { overdue: number; today: number; next7: number };
};
type FinanceData = {
  month: string; branch: Branch | null;
  due_ageing: { bucket: "0-30" | "31-60" | "61+"; students: number; amount: number }[];
  payment_methods: { method: "bkash" | "nagad" | "cash"; count: number; amount: number }[];
  course_revenue: { course: string; collected: number; due: number; students: number }[];
  branch_comparison: { branch: string; collected: number; due: number; students: number }[];
};
type AttentionChip = { label: string; count: number; href: string; tone: "amber" | "neutral" | "danger"; icon: ReactNode; };

const BRANCHES: { value: Branch | null; label: string }[] = [{ value: null, label: "All branches" }, { value: "muktarpara", label: "Muktarpara" }, { value: "satpai", label: "Satpai" }, { value: "online", label: "Online" }];
const MONTHS: { value: string; label: string }[] = (() => {
  const now = new Date(); const months: { value: string; label: string }[] = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ value: d.toISOString().slice(0, 7) + "-01", label: d.toLocaleDateString("en-US", { month: "short", year: "numeric" }) });
  }
  return months;
})();

function formatMoney(value: number) { return `৳ ${Math.round(Number(value || 0)).toLocaleString("en-US")}`; }
function formatDateDhaka(iso: string) { return new Date(iso).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" }); }
function formatTimeDhaka(iso: string) { return new Date(iso).toLocaleTimeString("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit" }); }
function relativeTime(iso: string) {
  const d = new Date(iso).getTime(); const diff = Date.now() - d; const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now"; if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(diff / 3600000); if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(diff / 86400000); return `${days} day${days > 1 ? "s" : ""} ago`;
}
function greeting() {
  const hour = Number(new Date().toLocaleString("en-US", { timeZone: "Asia/Dhaka", hour: "2-digit", hour12: false }).split(":")[0]);
  if (hour < 12) return "Good morning"; if (hour < 17) return "Good afternoon"; return "Good evening";
}

// Mock Data for the newly added Growth & Engagement Charts
const mockGrowthData = [
  { month: 'Jun', students: 120, attendance: 75 }, { month: 'Jul', students: 135, attendance: 78 },
  { month: 'Aug', students: 150, attendance: 82 }, { month: 'Sep', students: 180, attendance: 85 },
  { month: 'Oct', students: 210, attendance: 88 }, { month: 'Nov', students: 245, attendance: 92 },
];

export default function AdminDashboard() {
  const { user, profile, loading: authLoading } = useAuth();
  const { pathname } = useLocation();
  const [tab, setTab] = useState<Tab>("overview");
  const [branch, setBranch] = useState<Branch | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [today, setToday] = useState<TodayData | null>(null);
  const [financeData, setFinanceData] = useState<FinanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [financeLoading, setFinanceLoading] = useState(false);
  const [financeError, setFinanceError] = useState("");
  
  // NOTE: Replace with actual query if you have a count for student-notes followups
  const attentionCount = 0; 

  const tabFromHash = (): Tab => {
    const hash = pathname.replace("#", "");
    return ["finance", "students", "academics"].includes(hash) ? hash as Tab : "overview";
  };
  useEffect(() => { setTab(tabFromHash()); }, [pathname]);

  const fetchOverview = useCallback(async () => {
    setLoading(true); setError(""); setOverview(null);
    try {
      const ovRes = await supabase.rpc("admin_dash_overview", { p_branch: branch ?? null, p_month: month });
      if (ovRes.error) throw ovRes.error;
      setOverview(ovRes.data as OverviewData);
    } catch (err: any) { setError(err?.message || "Could not load dashboard data."); } finally { setLoading(false); }
  }, [branch, month]);

  const fetchToday = useCallback(async () => {
    try {
      const { data, error: todayError } = await supabase.rpc("staff_dash_today");
      if (todayError) throw todayError;
      setToday(data as TodayData);
    } catch (todayError) { setToday(null); }
  }, []);

  const fetchFinance = useCallback(async () => {
    setFinanceLoading(true); setFinanceError("");
    try {
      const res = await supabase.rpc("admin_dash_finance", { p_branch: branch, p_month: month });
      if (res.error) throw res.error;
      setFinanceData(res.data as FinanceData);
    } catch (err: any) { setFinanceError(err?.message || "Could not load finance data."); } finally { setFinanceLoading(false); }
  }, [branch, month]);

  useEffect(() => { if (profile?.role === "admin") { void fetchOverview(); void fetchToday(); void fetchFinance(); } }, [profile?.role, branch, month, fetchOverview, fetchToday, fetchFinance]);

  if (authLoading) return <div className="mx-auto max-w-7xl space-y-6 px-4 py-8"><Skeleton className="h-16 w-64 rounded-2xl"/><div className="grid grid-cols-2 lg:grid-cols-3 gap-6"><Skeleton className="h-40 rounded-[2rem]"/><Skeleton className="h-40 rounded-[2rem]"/><Skeleton className="h-40 rounded-[2rem]"/></div><Skeleton className="h-[400px] w-full rounded-[2.5rem]"/></div>;
  if (!user || !profile) return <Navigate to="/" replace />;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace />;

  const firstName = profile.full_name?.split(" ")[0] || "Admin";

  const tabs = [
    { value: "overview", label: "Overview" }, { value: "finance", label: "Finance" },
    { value: "students", label: "Students" }, { value: "academics", label: "Academics" },
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc] overflow-x-hidden">
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 md:px-8 md:py-10 pb-24">
        
        {/* Header & Global Filters */}
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 bg-white p-6 sm:p-8 rounded-[2.5rem] border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
          <div>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900">
              {greeting()}, {firstName}
            </h1>
            <p className="flex items-center gap-2 mt-2 text-xs font-bold uppercase tracking-widest text-slate-400">
              <Activity size={14} /> {formatDateDhaka(new Date().toISOString())} · Synced just now
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={() => void fetchOverview()} className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-blue-600 transition-colors shadow-sm" title="Refresh">
              <RefreshCw size={18} strokeWidth={2.5} />
            </button>
            <select value={branch ?? ""} onChange={(e) => setBranch(e.target.value as Branch | null)} className="h-12 rounded-2xl border border-slate-200 bg-slate-50 px-4 text-sm font-bold text-slate-700 shadow-sm focus:border-blue-500 focus:ring-blue-500 cursor-pointer">
              {BRANCHES.map(b => <option key={String(b.value)} value={b.value ?? ""}>{b.label}</option>)}
            </select>
            <select value={month ?? ""} onChange={(e) => setMonth(e.target.value || null)} className="h-12 rounded-2xl border border-slate-200 bg-slate-50 px-4 text-sm font-bold text-slate-700 shadow-sm focus:border-blue-500 focus:ring-blue-500 cursor-pointer">
              {MONTHS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </div>
        </header>

        {error && (
          <div role="alert" className="flex items-center justify-between rounded-2xl bg-red-50 p-4 border border-red-100 shadow-sm">
            <span className="flex items-center gap-2 text-sm font-bold text-red-700"><AlertCircle size={20} /> Dashboard data could not be loaded. {error}</span>
            <Button variant="ghost" onClick={() => void fetchOverview()} className="hover:bg-red-100 text-red-800">Retry</Button>
          </div>
        )}

        {/* Main Navigation Tabs */}
        <nav className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide" role="tablist">
          {tabs.map(t => (
            <button
              key={t.value} type="button" role="tab" aria-selected={tab === t.value}
              onClick={() => { setTab(t.value as Tab); window.location.hash = t.value; }}
              className={`min-h-12 px-6 rounded-2xl text-sm font-black transition-all ${
                tab === t.value ? "bg-slate-900 text-white shadow-md" : "bg-white text-slate-500 border border-slate-200 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {tab === "overview" && (
          <Overview
            data={overview}
            today={today}
            loading={loading}
            error={error}
            onRefresh={fetchOverview}
            branch={branch}
            month={month}
            onBranchChange={setBranch}
            onMonthChange={setMonth}
          />
        )}

        {/* Other Tabs Rendering (Finance, Students, Academics) */}
        {tab === "finance" && <FinanceTab data={financeData} loading={financeLoading} error={financeError} onRetry={fetchFinance} branch={branch} month={month} />}
        {(tab === "students" || tab === "academics") && <AdminStudentAcademicTabs active={tab} branch={branch} />}
        
      </div>
    </div>
  );
}

function FinanceTab({ data, loading, error, onRetry, branch, month }: { data: FinanceData | null; loading: boolean; error: string; onRetry: () => void; branch: Branch | null; month: string | null }) {
  if (loading) {
    return <div className="space-y-6"><Skeleton className="h-32 w-full rounded-xl"/><Skeleton className="h-40 rounded-[2rem]"/><Skeleton className="h-40 rounded-[2rem]"/></div>;
  }
  if (error) {
    return <div role="alert" className="flex items-center justify-between rounded-xl bg-[var(--status-danger-bg)] p-4 text-sm text-[var(--status-danger-text)]"><span className="flex items-center gap-2"><AlertCircle size={18} strokeWidth={1.75}/>Could not load finance data.</span><Button variant="ghost" onClick={onRetry}>Retry</Button></div>;
  }
  if (!data) return <EmptyState title="No data" help="Filter by branch or month to see finance data."/>;
  const { due_ageing, payment_methods, course_revenue, branch_comparison } = data;
  return (
    <div className="space-y-6">
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
          <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">Due Ageing</h2>
          <div className="mt-4 space-y-3">{due_ageing.map((row) => (
            <div key={row.bucket} className="flex items-center justify-between text-sm">
              <span>{row.bucket}</span>
              <span className="tabular-nums">{row.students} students · {formatMoney(row.amount)}</span>
            </div>
          ))}</div>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
          <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">Payment Methods</h2>
          <div className="mt-4 space-y-3">{payment_methods.map((row) => (
            <div key={row.method} className="flex items-center justify-between text-sm">
              <span>{row.method}</span>
              <span className="tabular-nums">{formatMoney(row.amount)}</span>
            </div>
          ))}</div>
        </div>
      </section>
      <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
          <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">Course Revenue</h2>
          <div className="mt-4 h-[250px] w-full"><HorizontalBars data={course_revenue.map((row) => ({ label: row.course, value: row.collected, color: "var(--accent-600)" }))} height={250}/></div>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
          <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">Branch Comparison</h2>
          <div className="mt-4 h-[250px] w-full"><HorizontalBars data={branch_comparison.map((row) => ({ label: row.branch, value: row.collected, color: "var(--accent-600)" }))} height={250}/></div>
        </div>
      </section>
    </div>
  );
}