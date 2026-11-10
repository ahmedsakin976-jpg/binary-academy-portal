import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { AlertCircle, ArrowRight, Calendar, ChevronDown, Clock, CreditCard, GraduationCap, HelpCircle, LayoutList, LogOut, Menu, MessageSquare, Moon, Phone, RefreshCw, Sun, Users, UserPlus, Wallet, Activity, X } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Badge, Button, Card, EmptyState, PageHeader, Skeleton, StatCard } from "@/components/design-system";
import { supabase } from "@/lib/supabase";
import { ChartCard, DonutChart, HorizontalBars, Sparkline } from "@/components/charts";
import { cn } from "@/lib/utils";

type Branch = "muktarpara" | "satpai" | "online";
type Tab = "overview" | "finance" | "students" | "academics";

type OverviewData = {
  generated_at: string;
  month: string;
  branch: Branch | null;
  attention: {
    pending_payments: number;
    pending_amount: number;
    no_login: number;
    password_not_changed: number;
    unenrolled: number;
    dues_30_plus: number;
  };
  stats: {
    active_students: number;
    new_students: number;
    new_students_prev: number;
    collected: number;
    collected_prev: number;
    total_due: number;
    students_with_due: number;
    payable_total: number;
    paid_total: number;
    collection_rate: number | null;
    attendance_7d: number | null;
    attendance_prev_7d: number | null;
    attendance_records_7d: number | null;
  };
  monthly_collection: { month: string; label: string; total: number }[];
  top_dues: {
    student_id: string;
    name: string;
    phone: string;
    guardian_phone: string;
    course: string;
    batch: string;
    branch: string;
    due: number;
    overdue_amount: number;
    days_since: number;
  }[];
  recent_activity: {
    type: string;
    who: string;
    amount: number | null;
    at: string;
  }[];
};

type TodayData = {
  date: string;
  sessions_today: {
    batch_id: string;
    batch: string;
    branch: string;
    title: string;
    starts_at: string;
    platform: string;
    attendance_marked: boolean;
  }[];
  open_quizzes: {
    title: string;
    batch: string;
    closes_at: string;
    taken: number;
    eligible: number;
  }[];
  followups: { overdue: number; today: number; next7: number };
};

type FinanceData = {
  month: string;
  branch: Branch | null;
  due_ageing: { bucket: "0-30" | "31-60" | "61+"; students: number; amount: number }[];
  payment_methods: { method: "bkash" | "nagad" | "cash"; count: number; amount: number }[];
  course_revenue: { course: string; collected: number; due: number; students: number }[];
  branch_comparison: { branch: string; collected: number; due: number; students: number }[];
};

type AttentionChip = {
  label: string;
  count: number;
  href: string;
  tone: "amber" | "neutral";
  icon: ReactNode;
};

const BRANCHES: { value: Branch | null; label: string }[] = [
  { value: null, label: "All branches" },
  { value: "muktarpara", label: "Muktarpara" },
  { value: "satpai", label: "Satpai" },
  { value: "online", label: "Online" },
];

const MONTHS: { value: string; label: string }[] = (() => {
  const now = new Date();
  const months: { value: string; label: string }[] = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      value: d.toISOString().slice(0, 7) + "-01",
      label: d.toLocaleDateString("en-US", { month: "short", year: "numeric" }),
    });
  }
  return months;
})();

function formatMoney(value: number) {
  // Rounded formatting to remove decimals (e.g., 37,800.98 -> 37,801)
  return `৳ ${Math.round(Number(value || 0)).toLocaleString("en-US")}`;
}

function formatDateDhaka(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" });
}

function formatTimeDhaka(iso: string) {
  return new Date(iso).toLocaleTimeString("en-GB", {
    timeZone: "Asia/Dhaka",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function relativeTime(iso: string) {
  const d = new Date(iso).getTime();
  const now = Date.now();
  const diff = now - d;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(diff / 3600000);
  if (hours < 24) return `${hours} hour${hours > 1 ? "s" : ""} ago`;
  const days = Math.floor(diff / 86400000);
  return `${days} day${days > 1 ? "s" : ""} ago`;
}

function greeting() {
  const h = new Date()
    .toLocaleString("en-US", { timeZone: "Asia/Dhaka", hour: "2-digit", hour12: false })
    .split(":")[0];
  const hour = Number(h);
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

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
  const [attentionLoading, setAttentionLoading] = useState(false);
  const [attentionCount, setAttentionCount] = useState<number | null>(null);
  const [attentionError, setAttentionError] = useState(false);
  const [financeLoading, setFinanceLoading] = useState(false);
  const [financeError, setFinanceError] = useState("");

  const tabFromHash = (): Tab => {
    const hash = pathname.replace("#", "");
    return ["finance", "students", "academics"].includes(hash)
      ? hash as Tab
      : "overview";
  };

  useEffect(() => {
    setTab(tabFromHash());
  }, [pathname]);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setError("");
    setOverview(null);
    try {
      const ovRes = await supabase.rpc("admin_dash_overview", {
        p_branch: branch ?? null,
        p_month: month,
      });
      if (ovRes.error) throw ovRes.error;
      setOverview(ovRes.data as OverviewData);
    } catch (err: any) {
      console.error("Could not load admin dashboard overview:", err);
      setError(err?.message || "Could not load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, [branch, month]);

  useEffect(() => {
    if (profile?.role === "admin") void fetchOverview();
  }, [profile?.role, branch, month, fetchOverview]);

  const fetchToday = useCallback(async () => {
    try {
      const { data, error: todayError } = await supabase.rpc("staff_dash_today");
      if (todayError) throw todayError;
      setToday(data as TodayData);
    } catch (todayError) {
      console.error("Could not load today's dashboard data:", todayError);
      setToday(null);
    }
  }, []);

  useEffect(() => {
    if (profile?.role === "admin") void fetchToday();
  }, [profile?.role, fetchToday]);

  const loadAttention = useCallback(async () => {
    setAttentionLoading(true);
    setAttentionError(false);
    try {
      const res = await supabase.rpc("staff_index_overview", { p_batch_id: null });
      if (res.error) throw res.error;
      const rows = res.data as {
        band: string | null;
        trend: string | null;
        change_30d: number | null;
      }[];
      const count = rows.filter(
        r => r.band === "needs_attention" || (r.trend === "down" && (r.change_30d ?? 0) <= -10)
      ).length;
      setAttentionCount(count);
    } catch {
      setAttentionError(true);
    } finally {
      setAttentionLoading(false);
    }
  }, []);

  useEffect(() => {
    if (profile?.role === "admin") {
      const t = setTimeout(loadAttention, 100);
      return () => clearTimeout(t);
    }
  }, [profile?.role, loadAttention]);

  const fetchFinance = useCallback(async () => {
    setFinanceLoading(true);
    setFinanceError("");
    try {
      const res = await supabase.rpc("admin_dash_finance", { p_branch: branch, p_month: month });
      if (res.error) throw res.error;
      setFinanceData(res.data as FinanceData);
    } catch (err: any) {
      setFinanceError(err?.message || "Could not load finance data.");
    } finally {
      setFinanceLoading(false);
    }
  }, [branch, month]);

  useEffect(() => {
    if (profile?.role === "admin") void fetchFinance();
  }, [profile?.role, branch, month, fetchFinance]);

  if (authLoading)
    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <Skeleton className="h-12 w-48" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map(item => (
            <Skeleton key={item} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    );

  if (!user || !profile) return <Navigate to="/" replace />;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace />;

  const data = overview;
  const todayData = today;
  const firstName = profile.full_name?.split(" ")[0] || "Admin";
  const now = new Date();
  const currentMonth = now.toISOString().slice(0, 7) + "-01";
  const updatedAgo = data?.generated_at ? relativeTime(data.generated_at) : "just now";

  const stats = data?.stats;
  const monthly = (data?.monthly_collection ?? []).map(row => ({
    ...row,
    total: Number(row.total ?? 0),
  }));

  const topDues = (data?.top_dues ?? []).map(row => ({
    ...row,
    due: Number(row.due ?? 0),
    overdue_amount: Number(row.overdue_amount ?? 0),
    days_since: Number(row.days_since ?? 0),
  }));

  const recentActivity = (data?.recent_activity ?? []).map(row => ({
    ...row,
    amount: row.amount == null ? null : Number(row.amount),
  }));

  const attention = data?.attention;

  const collected = Number(stats?.collected ?? 0);
  const collectedPrev = Number(stats?.collected_prev ?? 0);
  const collectedDelta =
    collectedPrev === 0
      ? null
      : ((collected - collectedPrev) / collectedPrev) * 100;

  const totalDue = Number(stats?.total_due ?? 0);
  const studentsWithDue = Number(stats?.students_with_due ?? 0);
  const activeStudents = Number(stats?.active_students ?? 0);
  const newStudents = Number(stats?.new_students ?? 0);
  const newStudentsDelta = newStudents - Number(stats?.new_students_prev ?? 0);

  const pendingPayments = Number(attention?.pending_payments ?? 0);
  const pendingAmount = Number(attention?.pending_amount ?? 0);

  const attendance7d = stats?.attendance_7d == null ? null : Number(stats.attendance_7d);
  const attendancePrev7d = stats?.attendance_prev_7d == null ? null : Number(stats.attendance_prev_7d);
  const attendanceRecords = Number(stats?.attendance_records_7d ?? 0);
  const collectionRate = stats?.collection_rate == null ? null : Number(stats.collection_rate);
  const payableTotal = Number(stats?.payable_total ?? 0);
  const paidTotal = Number(stats?.paid_total ?? 0);

  // Build attention chips
  const attentionChips: AttentionChip[] = [
    {
      label: "payments to approve",
      count: pendingPayments,
      href: "/admin/payments",
      tone: "amber" as const,
      icon: <CreditCard size={16} strokeWidth={1.5} />,
    },
    {
      label: "dues older than 30 days",
      count: Number(attention?.dues_30_plus ?? 0),
      href: "/admin/dues",
      tone: "amber" as const,
      icon: <Calendar size={16} strokeWidth={1.5} />,
    },
    {
      label: "students without a login",
      count: Number(attention?.no_login ?? 0),
      href: "/admin/students",
      tone: "neutral" as const,
      icon: <Users size={16} strokeWidth={1.5} />,
    },
    {
      label: "have not changed their password",
      count: Number(attention?.password_not_changed ?? 0),
      href: "/admin/students",
      tone: "neutral" as const,
      icon: <X size={16} strokeWidth={1.5} />,
    },
    {
      label: "not enrolled in a batch",
      count: Number(attention?.unenrolled ?? 0),
      href: "/admin/students",
      tone: "neutral" as const,
      icon: <GraduationCap size={16} strokeWidth={1.5} />,
    },
    {
      label: "follow-ups due",
      count: attentionCount ?? 0,
      href: "/admin/student-index",
      tone: "amber" as const,
      icon: <LayoutList size={16} strokeWidth={1.5} />,
    },
    {
      label: "quiz closing within 24 hours",
      count:
        todayData?.open_quizzes.filter(
          q =>
            new Date(q.closes_at).getTime() - now.getTime() <= 86400000
        ).length ?? 0,
      href: "/admin/quizzes",
      tone: "amber" as const,
      icon: <Clock size={16} strokeWidth={1.5} />,
    },
    {
      label: "classes today without attendance",
      count:
        todayData?.sessions_today.filter(s => !s.attendance_marked).length ?? 0,
      href: "/admin/attendance",
      tone: "amber" as const,
      icon: <Calendar size={16} strokeWidth={1.5} />,
    },
  ].filter(c => c.count > 0);

  const visibleChips = attentionChips.slice(0, 8);

  const tabs = [
    { value: "overview", label: "Overview" },
    { value: "finance", label: "Finance" },
    { value: "students", label: "Students" },
    { value: "academics", label: "Academics" },
  ];

  return (
    <>
      <div className="mx-auto max-w-[1120px] space-y-6 px-4 py-5 md:px-6 md:py-8 lg:px-8">
        <header className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-[20px] font-semibold leading-tight text-[var(--text-primary)]">
              {greeting()}, {firstName}
            </h1>
            <p className="text-[13px] text-[var(--text-muted)]">
              {formatDateDhaka(now.toISOString())} · Updated {updatedAgo}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => void fetchOverview()}
              className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"
              title="Refresh"
            >
              <RefreshCw size={18} strokeWidth={1.75} />
            </button>
            <select
              value={branch ?? ""}
              onChange={(e) => setBranch(e.target.value as Branch | null)}
              className="form-input text-[13px]"
            >
              {BRANCHES.map(b => (
                <option key={String(b.value)} value={b.value ?? ""}>
                  {b.label}
                </option>
              ))}
            </select>
            <select
              value={month ?? ""}
              onChange={(e) => setMonth(e.target.value || null)}
              className="form-input text-[13px]"
            >
              {MONTHS.map(m => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </header>

        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--status-danger-text)]/20 bg-[var(--status-danger-bg)] p-4 text-[14px] text-[var(--status-danger-text)]">
            <span className="flex items-center gap-2">
              <AlertCircle size={20} strokeWidth={1.75} />
              Dashboard data could not be loaded. {error}
            </span>
            <Button variant="ghost" onClick={() => void fetchOverview()}>
              Retry
            </Button>
          </div>
        )}

        <nav
          className="flex gap-1 overflow-x-auto pb-1 scrollbar-hide"
          role="tablist"
        >
          {tabs.map(t => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={tab === t.value}
              onClick={() => {
                setTab(t.value as Tab);
                window.location.hash = t.value;
              }}
              className={
                `${tab === t.value
                  ? "min-h-10 px-3 py-1.5 rounded-lg text-[13px] font-medium bg-[var(--accent-50)] text-[var(--accent-700)]"
                  : "min-h-10 px-3 py-1.5 rounded-lg text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"}`}
              >
              {t.label}
            </button>
          ))}
        </nav>

        {tab === "overview" && (
          <>
            {/* 3x2 Grid layout for exactly 6 stat cards */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              
              {/* Card 1: Active Students */}
              <Card className="p-4 hover:border-[var(--accent-300)] transition-colors">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[13px] font-medium text-[var(--text-secondary)]">Active Students</p>
                    <p className="text-[10px] text-[var(--text-muted)]">সক্রিয় শিক্ষার্থী</p>
                  </div>
                  <div className="rounded-full p-2 bg-[var(--accent-50)] text-[var(--accent-700)]">
                    <Users size={16} strokeWidth={1.75} />
                  </div>
                </div>
                <p className="mt-3 tabular-nums text-[28px] font-semibold leading-tight text-[var(--text-primary)]">
                  {error ? "—" : activeStudents.toLocaleString()}
                </p>
                <div className="mt-2 text-[12px] text-[var(--text-muted)]">
                  Current total active accounts
                </div>
              </Card>

              {/* Card 2: New This Month */}
              <Card className="p-4 hover:border-[var(--accent-300)] transition-colors">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[13px] font-medium text-[var(--text-secondary)]">New This Month</p>
                    <p className="text-[10px] text-[var(--text-muted)]">নতুন ভর্তি</p>
                  </div>
                  <div className="rounded-full p-2 bg-[var(--accent-50)] text-[var(--accent-700)]">
                    <UserPlus size={16} strokeWidth={1.75} />
                  </div>
                </div>
                <p className="mt-3 tabular-nums text-[28px] font-semibold leading-tight text-[var(--text-primary)]">
                  {error ? "—" : newStudents.toLocaleString()}
                </p>
                <p className={`mt-2 text-[12px] font-medium ${newStudentsDelta >= 0 ? "text-[var(--status-success-text)]" : "text-[var(--text-muted)]"}`}>
                  {error ? "Data unavailable" : `${newStudentsDelta >= 0 ? "+" : ""}${newStudentsDelta} vs last month`}
                </p>
              </Card>

              {/* Card 3: Collected This Month */}
              <Card className="p-4 hover:border-[var(--accent-300)] transition-colors">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[13px] font-medium text-[var(--text-secondary)]">Collected This Month</p>
                    <p className="text-[10px] text-[var(--text-muted)]">মাসিক আয়</p>
                  </div>
                  <div className="rounded-full p-2 bg-[var(--accent-50)] text-[var(--accent-700)]">
                    <Wallet size={16} strokeWidth={1.75} />
                  </div>
                </div>
                <p className="mt-3 tabular-nums text-[28px] font-semibold leading-tight text-[var(--accent-700)]">
                  {error ? "—" : formatMoney(collected)}
                </p>
                {error ? (
                  <p className="mt-2 text-[12px] text-[var(--text-muted)]">Data unavailable</p>
                ) : collectedDelta === null ? (
                  <p className="mt-2 text-[12px] text-[var(--text-muted)]">First collections</p>
                ) : (
                  <p className={`mt-2 text-[12px] font-medium ${collectedDelta >= 0 ? "text-[var(--status-success-text)]" : "text-[var(--text-muted)]"}`}>
                    {collectedDelta >= 0 ? "+" : ""}{collectedDelta.toFixed(0)}% vs last month
                  </p>
                )}
              </Card>

              {/* Card 4: Total Due */}
              <Card className="p-4 hover:border-[var(--status-danger-text)] transition-colors">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[13px] font-medium text-[var(--text-secondary)]">Total Due</p>
                    <p className="text-[10px] text-[var(--text-muted)]">মোট বকেয়া</p>
                  </div>
                  <div className="rounded-full p-2 bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]">
                    <AlertCircle size={16} strokeWidth={1.75} />
                  </div>
                </div>
                <p className="mt-3 tabular-nums text-[28px] font-semibold leading-tight text-[var(--status-danger-text)]">
                  {error ? "—" : formatMoney(totalDue)}
                </p>
                <div className="mt-2 text-[12px] text-[var(--text-muted)]">
                  Total outstanding fees
                </div>
              </Card>

              {/* Card 5: Students With Due */}
              <Card className="p-4 hover:border-[var(--status-warning-text)] transition-colors">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[13px] font-medium text-[var(--text-secondary)]">Students With Due</p>
                    <p className="text-[10px] text-[var(--text-muted)]">বকেয়া শিক্ষার্থী</p>
                  </div>
                  <div className="rounded-full p-2 bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]">
                    <Activity size={16} strokeWidth={1.75} />
                  </div>
                </div>
                <p className="mt-3 tabular-nums text-[28px] font-semibold leading-tight text-[var(--text-primary)]">
                  {error ? "—" : studentsWithDue.toLocaleString()}
                </p>
                <Link to="/admin/dues" className="mt-2 inline-flex items-center gap-1 text-[12px] font-medium text-[var(--accent-700)]">
                  View full list <ArrowRight size={14} strokeWidth={1.75} />
                </Link>
              </Card>

              {/* Card 6: Pending Approvals */}
              <Card className="p-4 hover:border-[var(--accent-300)] transition-colors">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[13px] font-medium text-[var(--text-secondary)]">Pending Approvals</p>
                    <p className="text-[10px] text-[var(--text-muted)]">অপেক্ষমাণ পেমেন্ট</p>
                  </div>
                  <div className="rounded-full p-2 bg-blue-50 text-blue-600">
                    <Clock size={16} strokeWidth={1.75} />
                  </div>
                </div>
                <p className="mt-3 tabular-nums text-[28px] font-semibold leading-tight text-[var(--text-primary)]">
                  {error ? "—" : formatMoney(pendingAmount)}
                </p>
                <p className="mt-2 text-[12px] text-[var(--text-muted)]">
                  {error ? "Data unavailable" : `${pendingPayments} payment requests pending`}
                </p>
              </Card>
            </section>

            <section className="grid gap-6 lg:grid-cols-[1.2fr_.8fr] mt-6">
              <ChartCard
                title="Collection, last 6 months"
                headline={
                  collectedDelta === null
                    ? "No collections recorded yet this month"
                    : collectedDelta >= 0
                    ? `Collection is up ${collectedDelta.toFixed(0)}% on last month`
                    : `Collection is down ${Math.abs(collectedDelta).toFixed(0)}% on last month`
                }
              >
                <div className="relative h-[240px] w-full">
                  <HorizontalBars
                    data={monthly.map((m, i) => ({
                      label: m.label,
                      value: m.total,
                      color: i === monthly.length - 1 ? "var(--accent-700)" : "var(--accent-300)",
                    }))}
                    height={240}
                  />
                </div>
              </ChartCard>

              <Card className="p-4">
  <h2 className="text-[14px] font-medium text-[var(--text-secondary)] uppercase tracking-wider">
    Fees collected
  </h2>
  {collectionRate == null ? (
    <EmptyState
      title="No active fees yet"
      help="There are no payable fees to show a collection rate."
    />
  ) : (
    // FIX: Added 'relative h-[240px] w-full' to force the chart rings to render
    <div className="mt-4 relative h-[240px] w-full flex flex-col items-center justify-center">
      <DonutChart
        data={[
          { name: "Paid", value: paidTotal, color: "var(--accent-600)" },
          {
            name: "Remaining",
            value: Math.max(0, payableTotal - paidTotal),
            color: "var(--border-strong)",
          },
        ]}
        centreLabel={collectionRate.toFixed(0) + "%"}
        centreSublabel={`${formatMoney(paidTotal)} paid of ${formatMoney(payableTotal)}`}
      />
    </div>
  )}
</Card>
            </section>

            <section className="grid gap-6 lg:grid-cols-[1fr_1fr] mt-6">
              <ChartCard
                title="Top dues"
                action={
                  <Link
                    to="/admin/dues"
                    className="inline-flex min-h-9 items-center gap-1 text-[12px] font-medium text-[var(--accent-700)]"
                  >
                    View all <ArrowRight size={16} strokeWidth={1.75} />
                  </Link>
                }
              >
                {topDues.length === 0 ? (
                  <EmptyState title="No dues to show" help="Everyone is paid up." />
                ) : (
                  <div className="divide-y divide-[var(--border)]">
                    {topDues.map(row => (
                      <Link
                        key={row.student_id}
                        to={`/admin/students?student=${encodeURIComponent(row.student_id)}`}
                        className="flex min-h-14 items-center justify-between gap-3 py-3 hover:bg-[var(--page-background)]"
                      >
                        <div className="min-w-0">
                          <p className="text-[14px] font-medium text-[var(--text-primary)]">
                            {row.name}
                          </p>
                          <p className="mt-1 truncate text-[12px] text-[var(--text-secondary)]">
                            {row.course} · {row.batch}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge
                            tone={
                              row.days_since >= 60
                                ? "danger"
                                : row.days_since >= 30
                                ? "warning"
                                : "neutral"
                            }
                          >
                            {formatMoney(row.due)}
                          </Badge>
                          <span className={`text-[11px] font-medium ${row.days_since >= 60 ? "text-[var(--status-danger-text)]" : row.days_since >= 30 ? "text-[var(--status-warning-text)]" : "text-[var(--text-muted)]"}`}>
                            {row.days_since} days
                          </span>
                          <a
                            href={`tel:${row.guardian_phone || row.phone}`}
                            className="grid min-h-9 min-w-9 place-items-center rounded-lg bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:bg-[var(--border-strong)]"
                            title="Call"
                          >
                            <Phone size={16} strokeWidth={1.75} />
                          </a>
                          <a
                            href={
                              `https://wa.me/88${(row.phone || "").replace(/\D/g, "")}?text=${encodeURIComponent(
                                `Assalamu alaikum. This is a reminder from Binary Academy. ${row.name}'s fee due is ৳${row.due.toLocaleString()} for ${row.course}. Please pay via bKash/Nagad and submit the TrxID in the portal. Thank you.`
                              )}`
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="grid min-h-9 min-w-9 place-items-center rounded-lg bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:bg-[var(--border-strong)]"
                            title="WhatsApp"
                          >
                            <MessageSquare size={16} strokeWidth={1.75} />
                          </a>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </ChartCard>

              <Card className="p-4">
                <h2 className="text-[14px] font-medium text-[var(--text-secondary)] uppercase tracking-wider">
                  Today
                </h2>
                <div className="mt-4 space-y-3">
                  {todayData?.sessions_today.length ? (
                    todayData.sessions_today.map(s => (
                      <div
                        key={s.batch_id}
                        className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]"
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-[var(--text-primary)]">
                            {s.batch}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {formatTimeDhaka(s.starts_at)} · {s.platform}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${s.attendance_marked ? "bg-[var(--status-success-bg)] text-[var(--status-success-text)]" : "bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]"}`}
                          >
                            {s.attendance_marked ? "Attendance marked" : "Attendance not marked"}
                          </span>
                          {!s.attendance_marked && (
                            <Link
                              to="/admin/attendance"
                              className="min-h-9 rounded-lg px-2 text-[11px] font-medium text-[var(--accent-700)] hover:bg-[var(--accent-50)]"
                            >
                              Mark attendance
                            </Link>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-[13px] text-[var(--text-muted)]">
                      No classes scheduled today.
                    </p>
                  )}

                  {todayData?.open_quizzes.length ? (
                    <div className="mt-3 border-t border-[var(--border)] pt-3">
                      <p className="text-[12px] font-medium text-[var(--text-secondary)] uppercase tracking-wider">
                        Open quizzes
                      </p>
                      <div className="mt-2 space-y-2">
                        {todayData.open_quizzes.map(q => (
                          <div
                            key={q.title}
                            className="flex items-center justify-between gap-2 p-2 rounded-lg border border-[var(--border)] bg-[var(--surface)]"
                          >
                            <div className="min-w-0">
                              <p className="text-[12px] font-medium text-[var(--text-primary)]">
                                {q.title}
                              </p>
                              <p className="text-[10px] text-[var(--text-muted)]">
                                {q.batch} · {q.taken} of {q.eligible} taken
                              </p>
                            </div>
                            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                              {new Date(q.closes_at).toLocaleTimeString(
                                "en-GB",
                                { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit" }
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              </Card>
            </section>

            <section className="grid gap-6 lg:grid-cols-[1fr_1fr] mt-6">
              <ChartCard
                title="Recent activity"
                headline="Recent activity is shown for all branches."
              >
                <div className="divide-y divide-[var(--border)]">
                  {recentActivity.length === 0 ? (
                    <EmptyState title="No recent activity" help="Activity will appear here." />
                  ) : (
                    recentActivity.slice(0, 5).map(item => (
                      <div
                        key={`${item.type}-${item.at}`}
                        className="flex items-start gap-3 py-3"
                      >
                        <div className="mt-1.5 rounded-full p-1 bg-[var(--surface-subtle)]">
                          {item.type === "payment_approved" && (
                            <AlertCircle size={14} strokeWidth={1.75} />
                          )}
                          {item.type === "payment_pending" && (
                            <Clock size={14} strokeWidth={1.75} />
                          )}
                          {item.type === "inquiry" && (
                            <HelpCircle size={14} strokeWidth={1.75} />
                          )}
                          {item.type === "student_added" && (
                            <Users size={14} strokeWidth={1.75} />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] text-[var(--text-primary)]">
                            {item.type === "payment_approved" && `Payment of ${formatMoney(item.amount ?? 0)} approved for ${item.who}`}
                            {item.type === "payment_pending" && `Payment of ${formatMoney(item.amount ?? 0)} submitted by ${item.who}`}
                            {item.type === "inquiry" && `New application from ${item.who}`}
                            {item.type === "student_added" && `Student added: ${item.who}`}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                            {relativeTime(item.at)}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </ChartCard>

              <Card className="p-4">
                <h2 className="text-[14px] font-medium text-[var(--text-secondary)] uppercase tracking-wider">
                  Quick actions
                </h2>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <Link
                    to="/admin/students"
                    className="flex flex-col items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-center hover:bg-[var(--surface-subtle)]"
                  >
                    <Users size={20} strokeWidth={1.75} />
                    <span className="text-[12px] font-medium">Add student</span>
                  </Link>
                  <Link
                    to="/admin/payments"
                    className="flex flex-col items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-center hover:bg-[var(--surface-subtle)]"
                  >
                    <CreditCard size={20} strokeWidth={1.75} />
                    <span className="text-[12px] font-medium">Record payment</span>
                  </Link>
                  <Link
                    to="/admin/quizzes"
                    className="flex flex-col items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-center hover:bg-[var(--surface-subtle)]"
                  >
                    <GraduationCap size={20} strokeWidth={1.75} />
                    <span className="text-[12px] font-medium">Create quiz</span>
                  </Link>
                  <Link
                    to="/admin/attendance"
                    className="flex flex-col items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-center hover:bg-[var(--surface-subtle)]"
                  >
                    <Calendar size={20} strokeWidth={1.75} />
                    <span className="text-[12px] font-medium">Mark attendance</span>
                  </Link>
                </div>
              </Card>
            </section>

            <section className="mt-6">
              <h2 className="text-[14px] font-medium text-[var(--text-secondary)] uppercase tracking-wider mb-3">
                Needs your attention
              </h2>
              {visibleChips.length === 0 ? (
                <p className="text-[13px] text-[var(--text-muted)]">
                  All clear. Nothing needs your attention.
                </p>
              ) : (
                <div
                  className="flex flex-wrap gap-2 sm:flex-nowrap sm:overflow-x-auto sm:pb-2 scrollbar-hide"
                >
                  {visibleChips.map(chip => (
                    <Link
                      key={chip.label}
                      to={chip.href}
                      className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[12px] font-medium whitespace-nowrap hover:bg-[var(--surface-subtle)]"
                    >
                      <span className={`text-[var(--text-secondary)] ${chip.tone === "amber" ? "text-[var(--status-warning-text)]" : ""}`}>
                        {chip.icon}
                      </span>
                      <span className="tabular-nums">{chip.count}</span> {chip.label}
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {tab === "finance" && (
          <FinanceTab
            data={financeData}
            loading={financeLoading}
            error={financeError}
            onRetry={fetchFinance}
            branch={branch}
            month={month}
          />
        )}

        {tab !== "overview" && tab !== "finance" && (
          <div className="flex flex-col items-center justify-center min-h-[400px] text-center">
            <EmptyState
              title="Coming next"
              help={`The ${tab} tab is under construction.`}
            />
          </div>
        )}
      </div>
    </>
  );
}

function FinanceTab({
  data,
  loading,
  error,
  onRetry,
  branch,
  month,
}: {
  data: FinanceData | null;
  loading: boolean;
  error: string;
  onRetry: () => void;
  branch: Branch | null;
  month: string | null;
}) {
  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <Skeleton className="h-12 w-48" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {[0, 1, 2, 3].map(item => <Skeleton key={item} className="h-48" />)}
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--status-danger-text)]/20 bg-[var(--status-danger-bg)] p-4 text-[14px] text-[var(--status-danger-text)]">
        <span className="flex items-center gap-2">
          <AlertCircle size={20} strokeWidth={1.75} /> {error}
        </span>
        <Button variant="ghost" onClick={() => void onRetry()}>
          Retry
        </Button>
      </div>
    );
  }

  if (!data) {
    return <EmptyState title="No finance data" help="Select a month to view finance details." />;
  }

  const ageingByBucket: Record<string, { students: number; amount: number }> = {};
  for (const row of data.due_ageing) {
    ageingByBucket[row.bucket] = row;
  }
  const age61 = ageingByBucket["61+"] ?? { students: 0, amount: 0 };
  const age31 = ageingByBucket["31-60"] ?? { students: 0, amount: 0 };
  const age0 = ageingByBucket["0-30"] ?? { students: 0, amount: 0 };

  const paymentMethods = data.payment_methods;
  const totalPaymentAmount = paymentMethods.reduce((sum, m) => sum + m.amount, 0);
  const topMethod = paymentMethods.reduce((a, b) => (a.amount >= b.amount ? a : b), paymentMethods[0] ?? { method: "bkash", count: 0, amount: 0 });
  const branchLabels: Record<string, string> = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };

  return (
    <div className="mx-auto max-w-[1120px] space-y-6 px-4 py-5 md:px-6 md:py-8 lg:px-8">
      <PageHeader title="Finance" subtitle="আর্থিক" />

      <section className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <ChartCard
          title="Dues by age"
          headline={`61+ day dues total ${formatMoney(age61.amount)} (${age61.students} student${age61.students !== 1 ? "s" : ""})`}
        >
          <div className="relative h-[200px] w-full">
            <HorizontalBars
              data={[
                { label: "0-30 days", value: age0.amount, color: "var(--neutral-600)" },
                { label: "31-60 days", value: age31.amount, color: "var(--amber-600)" },
                { label: "61+ days", value: age61.amount, color: "var(--danger-600)" },
              ]}
              height={200}
            />
          </div>
          <p className="mt-2 text-[11px] text-[var(--text-muted)]">
            Days since the last payment (or since enrolment if none was made).
          </p>
        </ChartCard>

        <ChartCard
          title="How students paid this month"
          headline={
            totalPaymentAmount === 0
              ? "No approved payments this month"
              : `Most collections came through ${topMethod.method.toUpperCase()}`
          }
        >
          {totalPaymentAmount === 0 ? (
            <EmptyState title="No approved payments this month" help="Approved payments will appear here." />
          ) : (
            <div className="mt-4 flex flex-col gap-4">
              <div className="relative h-[200px] w-full">
                <DonutChart
                  data={[
                    { name: "bKash", value: paymentMethods.find(m => m.method === "bkash")?.amount ?? 0, color: "var(--accent-600)" },
                    { name: "Nagad", value: paymentMethods.find(m => m.method === "nagad")?.amount ?? 0, color: "var(--accent-400)" },
                    { name: "Cash", value: paymentMethods.find(m => m.method === "cash")?.amount ?? 0, color: "var(--border-strong)" },
                  ]}
                  centreLabel={formatMoney(totalPaymentAmount)}
                  centreSublabel="collected this month"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {paymentMethods.map(m => (
                  <div key={m.method} className="flex items-center gap-2 p-2 rounded-lg border border-[var(--border)] bg-[var(--surface)]">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: m.method === "bkash" ? "var(--accent-600)" : m.method === "nagad" ? "var(--accent-400)" : "var(--border-strong)" }} />
                    <span className="text-[12px] text-[var(--text-secondary)]">{m.method.toUpperCase()}</span>
                    <span className="ml-auto text-[12px] font-medium tabular-nums">{formatMoney(m.amount)}</span>
                    <span className="ml-2 text-[11px] text-[var(--text-muted)]">({m.count})</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </ChartCard>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <ChartCard
          title="Revenue by course"
          headline="Collected and due by course for the selected month."
        >
          <div className="relative h-[240px] w-full">
            <HorizontalBars
              data={data.course_revenue.map(c => ({
                label: `${c.course} (${c.students} student${c.students !== 1 ? "s" : ""})`,
                value: c.collected,
                color: "var(--accent-600)",
              }))}
              height={240}
            />
          </div>
          <p className="mt-2 text-[11px] text-[var(--text-muted)]">
            Teal bars show collected; neutral outline shows due.
          </p>
        </ChartCard>

        <ChartCard
          title="Branches compared"
          headline="Always shows all branches."
        >
          <div className="relative h-[240px] w-full">
            <HorizontalBars
              data={data.branch_comparison.map(b => ({
                label: `${branchLabels[b.branch] ?? b.branch} (${b.students} student${b.students !== 1 ? "s" : ""})`,
                value: b.collected,
                color: "var(--accent-600)",
              }))}
              height={240}
            />
          </div>
          <p className="mt-2 text-[11px] text-[var(--text-muted)]">Always shows all branches.</p>
        </ChartCard>
      </section>

      <p className="text-[11px] text-[var(--text-muted)]">
        Ageing and due amounts are as of today. Payment methods, course revenue and branch collected apply to the selected month ({month ?? "current month"}).
      </p>
    </div>
  );
}