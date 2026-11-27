import { CardEmpty, CardError, CardLoading, DashboardCard } from "@/components/dashboard/DashboardCard";
import { DashboardPillBar } from "@/components/dashboard/DashboardPillBar";
import { formatCount, formatMoney } from "@/components/dashboard/dashboard-format";
import type { FinanceData } from "@/components/dashboard/useDashboardData";

export function RevenueByCourseCard({ data, loading, error, retry }: { data: FinanceData | null; loading: boolean; error: string | null; retry: () => void }) {
  const rows = data?.course_revenue ?? [];
  const maxCollected = Math.max(...rows.map(row => row.collected), 0);
  const headline = `Course revenue for the selected month: ${rows.map(row => `${row.course}, ${formatMoney(row.collected)} collected`).join("; ")}`;
  return <DashboardCard title="Revenue by course" id="revenue-by-course" description="Selected month · current branch filter">
    {loading ? <CardLoading className="dash-money-loading"/> : error ? <CardError message="Could not load course revenue" onRetry={retry}/> : !rows.length ? <CardEmpty title="No course revenue" help="No collected revenue is available for this month."/> : <div className="dash-course-revenue" role="img" aria-label={headline}>
      {rows.map(row => <div className="dash-course-row" key={row.course}>
        <div className="dash-course-heading"><strong>{row.course}</strong><span className="tabular-nums">{formatMoney(row.collected)} collected · {formatMoney(row.due)} due · {formatCount(row.students)} {row.students === 1 ? "student" : "students"}</span></div>
        <DashboardPillBar value={row.collected} max={maxCollected} color="var(--d-primary-fill)" ariaLabel={`${row.course}: ${formatMoney(row.collected)} collected`} decorative/>
      </div>)}
    </div>}
  </DashboardCard>;
}
