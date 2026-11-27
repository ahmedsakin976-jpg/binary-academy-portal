import { Link } from "react-router-dom";
import { CardEmpty, CardError, CardLoading, DashboardCard } from "@/components/dashboard/DashboardCard";
import { DashboardPillBar } from "@/components/dashboard/DashboardPillBar";
import { formatCount, formatMoney } from "@/components/dashboard/dashboard-format";
import type { FinanceData } from "@/components/dashboard/useDashboardData";

const buckets = [
  { bucket: "0-30", color: "var(--d-slate)" },
  { bucket: "31-60", color: "var(--d-amber)" },
  { bucket: "61+", color: "var(--d-down)" },
] as const;

export function DuesAgeingCard({ data, loading, error, retry }: { data: FinanceData | null; loading: boolean; error: string | null; retry: () => void }) {
  const rows = buckets.map(item => ({ ...item, ...(data?.due_ageing.find(row => row.bucket === item.bucket) ?? { students: 0, amount: 0 }) }));
  const maxAmount = Math.max(...rows.map(row => row.amount), 0);
  const oldest = rows[2];
  const headline = `61+ day dues total ${formatMoney(oldest.amount)} (${formatCount(oldest.students)} ${oldest.students === 1 ? "student" : "students"})`;
  return <DashboardCard title="Dues by age" id="dues-ageing" description={headline}>
    {loading ? <CardLoading className="dash-money-loading"/> : error ? <CardError message="Could not load dues by age" onRetry={retry}/> : !data?.due_ageing.length ? <CardEmpty title="No ageing data" help="Dues by payment age are not available yet."/> : <div>
      <p className="dash-ageing-caption">Days since the last payment, or since enrolment if none</p>
      <div className="dash-ageing-list">
      {rows.map(row => {
        const studentLabel = `${formatCount(row.students)} ${row.students === 1 ? "student" : "students"}`;
        const barLabel = `${row.bucket} days: ${studentLabel}, ${formatMoney(row.amount)}`;
        return <Link className="dash-money-bar-row" to="/admin/dues" key={row.bucket}>
          <div className="dash-money-bar-heading"><strong>{row.bucket} days</strong><span className="tabular-nums">{studentLabel} · {formatMoney(row.amount)}</span></div>
          <DashboardPillBar value={row.amount} max={maxAmount} color={row.color} ariaLabel={barLabel}/>
        </Link>;
      })}
      </div>
    </div>}
  </DashboardCard>;
}
