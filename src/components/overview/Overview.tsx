import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CreditCard, Users, Wallet, Calendar, Clock, Phone, MessageSquare, AlertTriangle, TrendingUp, BarChart3, Activity, LayoutList } from "lucide-react";
import { Button, EmptyState, Skeleton } from "@/components/design-system";
import { supabase } from "@/lib/supabase";
import { ChartCard, DonutChart, HorizontalBars } from "@/components/charts";
import { OverviewHeader } from "./OverviewHeader";
import { AttentionChips } from "./AttentionChips";
import { KpiCard } from "./KpiCard";
import { NewAdmissionsChart } from "./NewAdmissionsChart";
import { WeeklyAttendanceChart } from "./WeeklyAttendanceChart";
import { DailyOperations } from "./DailyOperations";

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
type AttentionChip = {
  label: string;
  count: number;
  href: string;
  tone: "amber" | "neutral" | "danger";
  icon: React.ReactNode;
};

function formatMoney(value: number) {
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
  const diff = Date.now() - d;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(diff / 3600000);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(diff / 86400000);
  return `${days} day${days > 1 ? "s" : ""} ago`;
}

function greeting() {
  const hour = Number(
    new Date()
      .toLocaleString("en-US", {
        timeZone: "Asia/Dhaka",
        hour: "2-digit",
        hour12: false,
      })
      .split(":")[0]
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function Overview({
  data,
  today,
  loading,
  error,
  onRefresh,
  branch,
  month,
  onBranchChange,
  onMonthChange,
}: {
  data: OverviewData | null;
  today: TodayData | null;
  loading: boolean;
  error: string;
  onRefresh: () => void;
  branch: Branch | null;
  month: string | null;
  onBranchChange: (branch: Branch | null) => void;
  onMonthChange: (month: string | null) => void;
}) {
  const firstName = "Admin"; // This would come from auth context in real app
  const updatedAgo = data?.generated_at ? relativeTime(data.generated_at) : "just now";

  const stats = data?.stats;
  const monthly = (data?.monthly_collection ?? []).map((row) => ({
    ...row,
    total: Number(row.total ?? 0),
  }));
  const topDues = (data?.top_dues ?? []).map((row) => ({
    ...row,
    due: Number(row.due ?? 0),
    overdue_amount: Number(row.overdue_amount ?? 0),
    days_since: Number(row.days_since ?? 0),
  }));
  const recentActivity = (data?.recent_activity ?? []).map((row) => ({
    ...row,
    amount: row.amount == null ? null : Number(row.amount),
  }));
  const attention = data?.attention;

  const collected = Number(stats?.collected ?? 0);
  const collectedPrev = Number(stats?.collected_prev ?? 0);
  const collectedDelta = collectedPrev === 0 ? null : ((collected - collectedPrev) / collectedPrev) * 100;

  const totalDue = Number(stats?.total_due ?? 0);
  const studentsWithDue = Number(stats?.students_with_due ?? 0);
  const activeStudents = Number(stats?.active_students ?? 0);
  const newStudents = Number(stats?.new_students ?? 0);
  const newStudentsDelta = newStudents - Number(stats?.new_students_prev ?? 0);
  const pendingPayments = Number(attention?.pending_payments ?? 0);
  const pendingAmount = Number(attention?.pending_amount ?? 0);

  const collectionRate = stats?.collection_rate == null ? null : Number(stats.collection_rate);
  const payableTotal = Number(stats?.payable_total ?? 0);
  const paidTotal = Number(stats?.paid_total ?? 0);

  const attentionChips: AttentionChip[] = [
    {
      label: "payments to approve",
      count: pendingPayments,
      href: "/admin/payments",
      tone: "amber" as const,
      icon: <CreditCard size={14} strokeWidth={1.75} />,
    },
    {
      label: "dues 30+ days old",
      count: Number(attention?.dues_30_plus ?? 0),
      href: "/admin/dues",
      tone: "danger" as const,
      icon: <AlertTriangle size={14} strokeWidth={1.75} />,
    },
    {
      label: "follow-ups due",
      count: 0, // This would come from a real API
      href: "/admin/student-index",
      tone: "amber" as const,
      icon: <LayoutList size={14} strokeWidth={1.75} />,
    },
    {
      label: "quizzes closing soon",
      count: today?.open_quizzes.filter((q) => new Date(q.closes_at).getTime() - new Date().getTime() <= 86400000).length ?? 0,
      href: "/admin/quizzes",
      tone: "amber" as const,
      icon: <Clock size={14} strokeWidth={1.75} />,
    },
    {
      label: "missing attendance today",
      count: today?.sessions_today.filter((s) => !s.attendance_marked).length ?? 0,
      href: "/admin/attendance",
      tone: "danger" as const,
      icon: <Calendar size={14} strokeWidth={1.75} />,
    },
    {
      label: "unenrolled students",
      count: Number(attention?.unenrolled ?? 0),
      href: "/admin/students",
      tone: "neutral" as const,
      icon: <Users size={14} strokeWidth={1.75} />,
    },
  ].filter((c) => c.count > 0);

  const kpiCards = [
    {
      title: "Active Students",
      value: activeStudents,
      icon: <Users size={20} strokeWidth={2.5} />,
      iconBg: "bg-[var(--accent-50)]",
      iconColor: "text-[var(--accent-700)]",
      change: `${newStudentsDelta > 0 ? "+" : ""}${newStudentsDelta} new this month`,
      changePositive: newStudentsDelta >= 0,
      href: "/admin/students",
      sparklineData: monthly.slice(-6).map((m, i) => ({ value: m.total, label: m.label })),
      sparklineColor: "var(--accent-600)",
    },
    {
      title: "Collected This Month",
      value: formatMoney(collected),
      icon: <Wallet size={20} strokeWidth={2.5} />,
      iconBg: "bg-[var(--status-success-bg)]",
      iconColor: "text-[var(--status-success-text)]",
      change: collectedDelta === null ? "First collections" : `${collectedDelta >= 0 ? "+" : ""}${collectedDelta.toFixed(0)}% vs last month`,
      changePositive: collectedDelta === null || collectedDelta >= 0,
      href: "/admin/payments",
      sparklineData: monthly.slice(-6).map((m, i) => ({ value: m.total, label: m.label })),
      sparklineColor: "var(--status-success-text)",
    },
    {
      title: "Total Due",
      value: formatMoney(totalDue),
      icon: <AlertCircle size={20} strokeWidth={2.5} />,
      iconBg: "bg-[var(--status-danger-bg)]",
      iconColor: "text-[var(--status-danger-text)]",
      change: `${studentsWithDue} students with outstanding fees`,
      changePositive: false,
      href: "/admin/dues",
    },
    {
      title: "Attendance (7 days)",
      value: stats?.attendance_7d == null ? "—" : `${stats.attendance_7d}%`,
      icon: <Calendar size={20} strokeWidth={2.5} />,
      iconBg: "bg-[var(--status-info-bg)]",
      iconColor: "text-[var(--status-info-text)]",
      change: stats?.attendance_7d == null ? "No records" : `${stats.attendance_records_7d} records`,
      changePositive: stats?.attendance_7d == null || stats.attendance_7d >= 75,
      href: "/admin/attendance",
    },
  ];

  return (
    <div className="space-y-6">
      {loading && (
        <div className="space-y-6">
          <Skeleton className="h-32 w-full rounded-xl" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-40 rounded-xl" />
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-80 rounded-xl" />
            <Skeleton className="h-80 rounded-xl" />
          </div>
        </div>
      )}

      {!loading && error && (
        <div role="alert" className="flex items-center justify-between rounded-xl bg-[var(--status-danger-bg)] p-4 text-sm text-[var(--status-danger-text)]">
          <span className="flex items-center gap-2">
            <AlertCircle size={20} strokeWidth={1.75} />
            Dashboard data could not be loaded. {error}
          </span>
          <Button variant="ghost" onClick={onRefresh} className="hover:bg-[var(--status-danger-bg)]">
            Retry
          </Button>
        </div>
      )}

      {!loading && !error && (
        <>
          <OverviewHeader
            firstName={firstName}
            branch={branch}
            month={month}
            onBranchChange={onBranchChange}
            onMonthChange={onMonthChange}
            onRefresh={onRefresh}
            updatedAgo={updatedAgo}
          />

          <AttentionChips chips={attentionChips} />

          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {kpiCards.map((card, idx) => (
              <KpiCard key={idx} {...card} />
            ))}
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6">
              <div className="mb-4">
                <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">Revenue Collection</h2>
                <p className="text-[12px] text-[var(--text-muted)] mt-1">Last 6 Months</p>
              </div>
              <div className="relative h-[250px] w-full">
                <HorizontalBars
                  data={monthly.map((m, i) => ({
                    label: m.label,
                    value: m.total,
                    color: i === monthly.length - 1 ? "var(--text-primary)" : "var(--accent-600)",
                  }))}
                  height={250}
                />
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6 flex flex-col items-center">
              <div className="mb-4 w-full">
                <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">Collection Rate</h2>
                <p className="text-[12px] text-[var(--text-muted)] mt-1">Current Month Status</p>
              </div>
              {collectionRate == null ? (
                <div className="flex-1 flex items-center justify-center w-full bg-[var(--surface-subtle)] rounded-2xl">
                  <p className="text-[14px] text-[var(--text-muted)]">No active fees to track yet.</p>
                </div>
              ) : (
                <div className="relative h-[260px] w-full flex flex-col items-center justify-center">
                  <DonutChart
                    data={[{ name: "Paid", value: paidTotal, color: "var(--status-success-text)" }, { name: "Remaining", value: Math.max(0, payableTotal - paidTotal), color: "var(--surface-subtle)" }]}
                    centreLabel={`${collectionRate.toFixed(0)}%`}
                    centreSublabel={`${formatMoney(paidTotal)} of ${formatMoney(payableTotal)}`}
                  />
                </div>
              )}
            </div>
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6">
              <div className="mb-4">
                <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">New Admissions</h2>
                <p className="text-[12px] text-[var(--text-muted)] mt-1">6-Month Trajectory</p>
              </div>
              <NewAdmissionsChart />
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6">
              <div className="mb-4">
                <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">Weekly Attendance</h2>
                <p className="text-[12px] text-[var(--text-muted)] mt-1">8-Week Trend with Target Line</p>
              </div>
              <WeeklyAttendanceChart />
            </div>
          </section>

          <DailyOperations today={today} topDues={topDues} recentActivity={recentActivity} />
        </>
      )}
    </div>
  );
}