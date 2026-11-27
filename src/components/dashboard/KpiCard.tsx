import { ArrowDownRight, ArrowUpRight, Clock3, TrendingUp, Users, Wallet, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { DashboardCard, CardError, CardLoading } from "@/components/dashboard/DashboardCard";
import { formatCount, formatMoney, formatPercent } from "@/components/dashboard/dashboard-format";
import type { OverviewData } from "@/components/dashboard/useDashboardData";

type Kpi = "collected" | "due" | "students" | "pending";

export function KpiCard({ kind, data, loading, error, retry }: { kind: Kpi; data: OverviewData | null; loading: boolean; error: string | null; retry: () => void }) {
  const stat = data?.stats;
  const Icon: LucideIcon = kind === "collected" ? TrendingUp : kind === "due" ? Wallet : kind === "students" ? Users : Clock3;
  const title = kind === "collected" ? "Collected" : kind === "due" ? "Total due" : kind === "students" ? "Active students" : "Pending approvals";
  const href = kind === "collected" || kind === "pending" ? "/admin/payments" : kind === "due" ? "/admin/dues" : "/admin/students";
  let value = "—";
  let caption = "";
  let change: number | null = null;
  if (stat && kind === "collected") {
    value = formatMoney(stat.collected);
    change = stat.collected_prev === 0 ? null : ((stat.collected - stat.collected_prev) / stat.collected_prev) * 100;
    caption = stat.collected_prev === 0 ? "First collections" : "since last month";
  } else if (stat && kind === "due") {
    value = formatMoney(stat.total_due);
    caption = `${formatCount(stat.students_with_due)} of ${formatCount(stat.active_students)} students owe fees`;
  } else if (stat && kind === "students") {
    value = formatCount(stat.active_students);
    const delta = stat.new_students - stat.new_students_prev;
    caption = `${delta > 0 ? "+" : ""}${formatCount(delta)} new this month`;
  } else if (data && kind === "pending") {
    value = formatCount(data.attention.pending_payments);
    caption = `${formatMoney(data.attention.pending_amount)} waiting`;
  }

  return (
    <DashboardCard title={title} className="dash-kpi-card" id={`kpi-${kind}`} action={<Icon className="dash-kpi-icon" size={20} strokeWidth={1.75}/> }>
      <Link className="dash-kpi-overlay" to={href} aria-label={`Open ${title.toLowerCase()}`}/>
      {loading ? <CardLoading className="dash-kpi-skeleton"/> : error ? <CardError message="Could not load" onRetry={retry}/> : <>
        <strong className="dash-number tabular-nums">{value}</strong>
        <p className={`dash-caption ${kind === "collected" && change != null ? change >= 0 ? "dash-change" : "dash-change down" : ""}`}>
          {kind === "collected" && change != null && (change >= 0 ? <ArrowUpRight size={14}/> : <ArrowDownRight size={14}/>)}
          {kind === "collected" && change != null ? `${formatPercent(Math.abs(change))} ${caption}` : caption}
        </p>
      </>}
    </DashboardCard>
  );
}
