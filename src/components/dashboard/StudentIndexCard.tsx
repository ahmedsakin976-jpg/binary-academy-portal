import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { DashboardCard, CardEmpty, CardError, CardLoading } from "@/components/dashboard/DashboardCard";
import { formatCount } from "@/components/dashboard/dashboard-format";
import type { IndexRow } from "@/components/dashboard/useDashboardData";

type Query = { data: IndexRow[] | null; loading: boolean; error: string | null; retry: () => Promise<void> };
const bands = [
  { key: "strong", label: "Strong", color: "var(--d-up)" },
  { key: "on_track", label: "On track", color: "var(--d-primary-fill)" },
  { key: "needs_attention", label: "Needs attention", color: "var(--d-amber)" },
  { key: null, label: "Not enough data", color: "var(--d-slate)" },
] as const;

export function StudentIndexCard({ query }: { query: Query }) {
  const counts = bands.map(band => ({ ...band, count: (query.data ?? []).filter(row => row.band === band.key).length }));
  const total = counts.reduce((sum, band) => sum + band.count, 0);
  const headline = `Student Index distribution: ${counts.map(band => `${band.label}, ${formatCount(band.count)}`).join("; ")}`;
  const action = <Link className="dash-inline-link" to="/admin/student-index">Open Student Index <ArrowUpRight size={15}/></Link>;
  return <DashboardCard title="Student Index" id="student-index-summary" action={action}>
    {query.loading ? <div className="dash-index-card-loading" data-dashboard-index-sentinel="true"><CardLoading className="dash-academics-loading"/></div> : query.error ? <CardError message="Could not load" onRetry={query.retry}/> : !query.data?.length ? <CardEmpty title="No student index data" help="Index results will appear when students have enough activity."/> : <>
      <div className="dash-index-chart" role="img" aria-label={headline}>
        <div className="dash-index-stack" aria-hidden="true">
          {counts.map(band => band.count > 0 ? <span key={band.label} style={{ width: `${band.count / total * 100}%`, background: band.color }}/> : null)}
        </div>
      </div>
      <div className="dash-index-legend">
        {counts.map(band => <div className="dash-index-legend-row" key={band.label}><span><i style={{ background: band.color }}/>{band.label}</span><strong className="tabular-nums">{formatCount(band.count)}</strong></div>)}
      </div>
    </>}
  </DashboardCard>;
}
