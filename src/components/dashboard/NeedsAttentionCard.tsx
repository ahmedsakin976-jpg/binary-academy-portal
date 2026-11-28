import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Link } from "react-router-dom";
import { DashboardCard, CardEmpty, CardError, CardLoading } from "@/components/dashboard/DashboardCard";
import type { IndexRow } from "@/components/dashboard/useDashboardData";

type Query = { data: IndexRow[] | null; loading: boolean; error: string | null; retry: () => Promise<void> };
const focusLabels = { exam: "Exam", quiz: "Quiz", attendance: "Attendance", consistency: "Consistency" };

export function NeedsAttentionCard({ query }: { query: Query }) {
  const students = (query.data ?? []).filter(row => row.band === "needs_attention" || (row.change_30d != null && row.change_30d <= -10)).slice(0, 5);
  return <DashboardCard title="Needs attention" id="needs-attention">
    {query.loading ? <CardLoading className="dash-academics-loading"/> : query.error ? <CardError message="Could not load" onRetry={query.retry}/> : !students.length ? <CardEmpty title="No students need attention" help="Students meeting the attention criteria will appear here."/> : <div className="dash-attention-list">
      {students.map(row => {
        const change = row.change_30d;
        const changeClass = change == null ? "neutral" : change <= -10 ? "down" : change < 0 ? "down" : "up";
        const ChangeIcon = change == null ? Minus : change < 0 ? ArrowDownRight : ArrowUpRight;
        const changeText = change == null ? "—" : `${change > 0 ? "+" : ""}${change.toFixed(1)}`;
        return <Link className="dash-attention-row" key={row.s_id} to={`/admin/students/${encodeURIComponent(row.s_id)}#performance`}>
          <div className="dash-attention-student"><strong>{row.s_name}</strong><span>{row.batch_name || "No batch"}</span></div>
          <div className="dash-attention-metric"><small>Index</small><strong className="tabular-nums">{row.index_90d == null ? "—" : row.index_90d.toFixed(1)}</strong></div>
          <div className={`dash-attention-change ${changeClass}`}><small>30-day change</small><strong className="tabular-nums"><ChangeIcon size={14} aria-hidden="true"/>{changeText}</strong></div>
          <span className="dash-attention-focus">{row.focus ? focusLabels[row.focus] : "Not set"}</span>
        </Link>;
      })}
    </div>}
  </DashboardCard>;
}
