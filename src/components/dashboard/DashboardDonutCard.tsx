import type { ReactNode } from "react";
import { DonutChart } from "@/components/charts/DonutChart";
import { CardEmpty, CardError, CardLoading, DashboardCard } from "@/components/dashboard/DashboardCard";
import { formatCount } from "@/components/dashboard/dashboard-format";

type DonutSlice = { name: string; value: number; color: string };
type DonutLegendItem = { label: string; count: number; percent: string; color: string };

export function DashboardDonutCard({ title, description, headline, data, legend, loading, error, retry, id, action, centerLabel, centerSublabel, emptyTitle = "No data to show", emptyHelp = "There is no data available for this chart." }: {
  title: string;
  description?: string;
  headline: string;
  data: DonutSlice[];
  legend: DonutLegendItem[];
  loading: boolean;
  error: string | null;
  retry: () => void;
  id: string;
  action?: ReactNode;
  centerLabel?: string;
  centerSublabel?: string;
  emptyTitle?: string;
  emptyHelp?: string;
}) {
  const empty = data.every(item => item.value === 0);
  return <DashboardCard title={title} description={description} id={id} className="dash-student-donut-card" action={action}>
    {loading ? <CardLoading className="dash-donut-loading"/> : error ? <CardError message="Could not load this chart" onRetry={retry}/> : empty ? <CardEmpty title={emptyTitle} help={emptyHelp}/> : <>
      <div className="dash-shared-donut-chart">
        <DonutChart data={data} ariaLabel={headline} isAnimationActive={false} valueFormatter={formatCount} strokeColor="var(--d-card)" className="dash-shared-donut" centreClassName="dash-chart-center" centreLabel={centerLabel} centreSublabel={centerSublabel}/>
      </div>
      <div className="dash-mix-legend">
        {legend.map(item => <div className="dash-mix-legend-row" key={item.label}>
          <span className="dash-mix-legend-name"><i style={{ background: item.color }}/>{item.label}</span>
          <strong className="tabular-nums">{formatCount(item.count)} <span>· {item.percent}</span></strong>
        </div>)}
      </div>
    </>}
  </DashboardCard>;
}
