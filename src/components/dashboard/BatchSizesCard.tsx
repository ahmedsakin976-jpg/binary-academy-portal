import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { CardEmpty, CardError, CardLoading, DashboardCard } from "@/components/dashboard/DashboardCard";
import { DashboardPillBar } from "@/components/dashboard/DashboardPillBar";
import { formatCount } from "@/components/dashboard/dashboard-format";
import { studentChartColors, studentBranchLabel } from "@/components/dashboard/student-chart-utils";
import type { StudentsData } from "@/components/dashboard/useDashboardData";

export function BatchSizesCard({ data, loading, error, retry }: { data: StudentsData | null; loading: boolean; error: string | null; retry: () => void }) {
  const rows = [...(data?.batch_sizes ?? [])].sort((a, b) => b.students - a.students);
  const max = Math.max(...rows.map(row => row.students), 0);
  return <DashboardCard title="Batch sizes" id="batch-sizes" description="Sorted by student count" action={<Link className="dash-inline-link" to="/admin/batches">View batches <ArrowUpRight size={15}/></Link>}>
    {loading ? <CardLoading className="dash-student-loading"/> : error ? <CardError message="Could not load batch sizes" onRetry={retry}/> : !rows.length ? <CardEmpty title="No batch sizes" help="Batch student counts will appear here."/> : <div className="dash-batch-list">
      {rows.map((row, index) => <Link className="dash-batch-row" to="/admin/batches" key={`${row.batch}-${row.branch}`}>
        <div className="dash-batch-heading"><div className="min-w-0"><strong>{row.batch}</strong><span className="dash-batch-meta">{studentBranchLabel(row.branch)}</span></div><strong className="tabular-nums">{formatCount(row.students)}</strong></div>
        <DashboardPillBar value={row.students} max={max} color={studentChartColors[index % studentChartColors.length]} ariaLabel={`${row.batch}: ${formatCount(row.students)} students`}/>
        <span className="dash-course-tag">{row.course}</span>
      </Link>)}
    </div>}
  </DashboardCard>;
}
