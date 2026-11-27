import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { CardEmpty, CardError, CardLoading, DashboardCard } from "@/components/dashboard/DashboardCard";
import { DashboardPillBar } from "@/components/dashboard/DashboardPillBar";
import { formatCount, formatPercent } from "@/components/dashboard/dashboard-format";
import type { StudentsData } from "@/components/dashboard/useDashboardData";

const statuses = ["new", "contacted", "admitted", "closed"] as const;
const labels: Record<(typeof statuses)[number], string> = { new: "New", contacted: "Contacted", admitted: "Admitted", closed: "Closed" };

export function InquiryFunnelCard({ data, loading, error, retry }: { data: StudentsData | null; loading: boolean; error: string | null; retry: () => void }) {
  const rows = statuses.map(status => ({ status, label: labels[status], count: data?.inquiry_funnel.find(row => row.status === status)?.count ?? 0 }));
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const admitted = rows.find(row => row.status === "admitted")?.count ?? 0;
  const headline = `${formatCount(admitted)} of ${formatCount(total)} applications admitted (${formatPercent(total ? admitted / total * 100 : 0)})`;
  const max = Math.max(...rows.map(row => row.count), 0);
  return <DashboardCard title="Inquiry funnel" id="inquiry-funnel" description={headline} action={<Link className="dash-inline-link" to="/admin/inquiries">Applications <ArrowRight size={15}/></Link>}>
    {loading ? <CardLoading className="dash-student-loading"/> : error ? <CardError message="Could not load inquiry funnel" onRetry={retry}/> : !data ? <CardEmpty title="No inquiry data" help="Inquiry stages will appear when student data is available."/> : <>
      <p className="dash-funnel-caption">Last 90 days</p>
      <div className="dash-funnel-chart" role="img" aria-label={headline}>
        {rows.map(row => {
          const percent = total ? row.count / total * 100 : 0;
          return <div className="dash-funnel-row" key={row.status}>
            <div className="dash-funnel-heading"><strong>{row.label}</strong><span className="tabular-nums">{formatCount(row.count)} · {formatPercent(percent)}</span></div>
            <DashboardPillBar value={row.count} max={max} color="var(--d-primary-fill)" ariaLabel={`${row.label}: ${formatCount(row.count)} applications, ${formatPercent(percent)}`} decorative/>
          </div>;
        })}
      </div>
      {!data.inquiry_funnel.length && <p className="dash-card-caption" role="status">No applications in the last 90 days.</p>}
    </>}
  </DashboardCard>;
}
