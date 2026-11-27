import { AlertCircle, BellRing, CalendarCheck, CalendarClock, CircleHelp, CreditCard, GraduationCap, KeyRound, LayoutList, UserRoundX } from "lucide-react";
import { Link } from "react-router-dom";
import { CardError, DashboardCard } from "@/components/dashboard/DashboardCard";
import { formatCount, formatMoney } from "@/components/dashboard/dashboard-format";
import type { IndexRow, OverviewData, TodayData } from "@/components/dashboard/useDashboardData";

type Query<T> = { data: T | null; loading: boolean; error: string | null; retry: () => Promise<void> };
type Chip = { label: string; count: number; href: string; urgent: boolean; icon: typeof CreditCard; detail?: string };

export function ActionCenter({ overview, today, index }: { overview: Query<OverviewData>; today: Query<TodayData>; index: Query<IndexRow[]> }) {
  const attention = overview.data?.attention;
  const now = Date.now();
  const chips: Chip[] = [
    { label: "payments to approve", count: Number(attention?.pending_payments ?? 0), href: "/admin/payments", urgent: true, icon: CreditCard, detail: attention ? `${formatMoney(attention.pending_amount)} waiting` : undefined },
    { label: "new applications", count: Number(attention?.new_applications ?? 0), href: "/admin/inquiries", urgent: true, icon: BellRing },
    { label: "dues 30+ days", count: Number(attention?.dues_30_plus ?? 0), href: "/admin/dues", urgent: true, icon: CalendarClock },
    { label: "follow-ups due", count: Number(today.data?.followups.overdue ?? 0) + Number(today.data?.followups.today ?? 0), href: "/admin/student-index", urgent: true, icon: LayoutList },
    { label: "quizzes closing", count: today.data?.open_quizzes.filter(quiz => { const remaining = new Date(quiz.closes_at).getTime() - now; return remaining > 0 && remaining <= 86400000; }).length ?? 0, href: "/admin/quizzes", urgent: true, icon: CircleHelp },
    { label: "classes without attendance", count: today.data?.sessions_today.filter(session => !session.attendance_marked).length ?? 0, href: "/admin/attendance", urgent: true, icon: CalendarCheck },
    { label: "without a login", count: Number(attention?.no_login ?? 0), href: "/admin/students", urgent: false, icon: UserRoundX },
    { label: "password not changed", count: Number(attention?.password_not_changed ?? 0), href: "/admin/students", urgent: false, icon: KeyRound },
    { label: "unenrolled students", count: Number(attention?.unenrolled ?? 0), href: "/admin/students", urgent: false, icon: GraduationCap },
  ];
  if (index.data) {
    chips.push({ label: "need attention in Student Index", count: index.data.filter(row => row.band === "needs_attention").length, href: "/admin/student-index", urgent: true, icon: AlertCircle });
  }
  const visible = chips.filter(chip => chip.count > 0);
  const busy = overview.loading || today.loading;
  return <DashboardCard title="Action center" id="action-center" className="dash-action-card">
    {overview.error ? <CardError message="Action items are unavailable" onRetry={overview.retry}/> : busy && (!overview.data || !today.data) ? <div className="dash-chip-skeleton" role="status" aria-label="Loading action items"><span/><span/><span/></div> : <div className="dash-action-scroll">
      {visible.length ? <div className="dash-action-center">
        {visible.map((chip, index) => <Link className={`dash-chip ${chip.urgent ? "amber" : "neutral"}`} key={`${chip.href}-${chip.label}`} to={chip.href} aria-label={`${formatCount(chip.count)} ${chip.label}`}>
          <chip.icon size={15}/><strong className="tabular-nums">{formatCount(chip.count)}</strong><span>{chip.label}</span>{chip.detail && <small>{chip.detail}</small>}
        </Link>)}
        {!index.data && !index.error && <span className="dash-index-skeleton" data-dashboard-index-sentinel="true" role="status" aria-label="Loading Student Index attention count"/>}
      </div> : !index.data && !index.error ? <div className="dash-action-center"><span className="dash-index-skeleton" data-dashboard-index-sentinel="true" role="status" aria-label="Loading Student Index attention count"/></div> : <div className="dash-action-center"><span className="dash-card-caption">All clear</span></div>}
    </div>}
  </DashboardCard>;
}
