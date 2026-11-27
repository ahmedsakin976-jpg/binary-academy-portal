import { CardEmpty, CardError, CardLoading, DashboardCard } from "@/components/dashboard/DashboardCard";
import { DashboardPillBar } from "@/components/dashboard/DashboardPillBar";
import { formatCount, formatMoney } from "@/components/dashboard/dashboard-format";
import type { FinanceData } from "@/components/dashboard/useDashboardData";

const branches = [
  { id: "muktarpara", label: "Muktarpara" },
  { id: "satpai", label: "Satpai" },
  { id: "online", label: "Online" },
];

export function BranchComparisonCard({ data, loading, error, retry }: { data: FinanceData | null; loading: boolean; error: string | null; retry: () => void }) {
  const rows = branches.map(branch => ({ ...branch, ...(data?.branch_comparison.find(row => row.branch.toLowerCase() === branch.id) ?? { collected: 0, due: 0, students: 0 }) }));
  const maxValue = Math.max(...rows.flatMap(row => [row.collected, row.due]), 0);
  const headline = `Branch comparison: ${rows.map(row => `${row.label}, ${formatMoney(row.collected)} collected, ${formatMoney(row.due)} due`).join("; ")}`;
  return <DashboardCard title="Branch comparison" id="branch-comparison" description="All branches · independent of the branch filter">
    {loading ? <CardLoading className="dash-money-loading"/> : error ? <CardError message="Could not load branch comparison" onRetry={retry}/> : !data ? <CardEmpty title="No branch data" help="Branch comparison data is not available yet."/> : <>
      <div className="dash-branch-legend"><span><i className="collected"/>Collected</span><span><i className="due"/>Due</span></div>
      <div className="dash-branch-comparison" role="img" aria-label={headline}>
        {rows.map(row => <div className="dash-branch-compare-row" key={row.id}>
          <div className="dash-branch-compare-heading"><strong>{row.label}</strong><span>{formatCount(row.students)} {row.students === 1 ? "student" : "students"}</span></div>
          <div className="dash-branch-compare-bars">
            <div><span className="dash-branch-bar-label">Collected <b className="tabular-nums">{formatMoney(row.collected)}</b></span><DashboardPillBar value={row.collected} max={maxValue} color="var(--d-primary-fill)" ariaLabel={`${row.label} collected ${formatMoney(row.collected)}`} decorative/></div>
            <div><span className="dash-branch-bar-label">Due <b className="tabular-nums">{formatMoney(row.due)}</b></span><DashboardPillBar value={row.due} max={maxValue} color="var(--d-amber)" ariaLabel={`${row.label} due ${formatMoney(row.due)}`} decorative/></div>
          </div>
        </div>)}
      </div>
    </>}
  </DashboardCard>;
}
