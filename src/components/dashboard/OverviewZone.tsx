import { ActionCenter } from "@/components/dashboard/ActionCenter";
import { DonutSummaryCard } from "@/components/dashboard/DonutSummaryCard";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { MonthlyCollectionCard } from "@/components/dashboard/MonthlyCollectionCard";
import { AttendanceRingCard, OpenQuizRingCard } from "@/components/dashboard/RingSummaryCard";
import { TodayCard, QuickActionsCard } from "@/components/dashboard/TodayAndQuickActions";
import { TopDuesCard } from "@/components/dashboard/TopDuesCard";
import type { useDashboardData } from "@/components/dashboard/useDashboardData";

type DashboardData = ReturnType<typeof useDashboardData>;

export function OverviewZone({ dashboard }: { dashboard: DashboardData }) {
  const stats = dashboard.overview.data?.stats ?? null;
  return <section id="overview" aria-labelledby="overview-zone-title" className="dash-zone">
    <h2 id="overview-zone-title" className="dash-zone-title">Overview</h2>
    <ActionCenter overview={dashboard.overview} today={dashboard.today} index={dashboard.index}/>
    <div className="dash-row1">
      <div className="dash-kpis-col"><div className="dash-kpi-grid">
        <KpiCard kind="collected" data={dashboard.overview.data} loading={dashboard.overview.loading} error={dashboard.overview.error} retry={dashboard.overview.retry}/>
        <KpiCard kind="due" data={dashboard.overview.data} loading={dashboard.overview.loading} error={dashboard.overview.error} retry={dashboard.overview.retry}/>
        <KpiCard kind="students" data={dashboard.overview.data} loading={dashboard.overview.loading} error={dashboard.overview.error} retry={dashboard.overview.retry}/>
        <KpiCard kind="pending" data={dashboard.overview.data} loading={dashboard.overview.loading} error={dashboard.overview.error} retry={dashboard.overview.retry}/>
      </div></div>
      <div className="dash-donut-col"><DonutSummaryCard kind="fees" overview={dashboard.overview.data} finance={null} loading={dashboard.overview.loading} error={dashboard.overview.error} retry={dashboard.overview.retry}/></div>
      <div className="dash-donut-col"><DonutSummaryCard kind="methods" overview={dashboard.overview.data} finance={dashboard.finance.data} loading={dashboard.finance.loading} error={dashboard.finance.error} retry={dashboard.finance.retry}/></div>
    </div>
    <div className="dash-row2">
      <div className="dash-monthly-col"><MonthlyCollectionCard data={dashboard.overview.data} loading={dashboard.overview.loading} error={dashboard.overview.error} retry={dashboard.overview.retry}/></div>
      <div className="dash-rings-col"><div className="dash-ring-stack"><AttendanceRingCard stats={stats} loading={dashboard.overview.loading} error={dashboard.overview.error} retry={dashboard.overview.retry}/><OpenQuizRingCard data={dashboard.today.data} loading={dashboard.today.loading} error={dashboard.today.error} retry={dashboard.today.retry}/></div></div>
    </div>
    <div className="dash-row3">
      <div className="dash-dues-col"><TopDuesCard data={dashboard.overview.data} loading={dashboard.overview.loading} error={dashboard.overview.error} retry={dashboard.overview.retry}/></div>
      <div className="dash-today-col"><div className="dash-today-stack"><TodayCard data={dashboard.today.data} loading={dashboard.today.loading} error={dashboard.today.error} retry={dashboard.today.retry}/><QuickActionsCard/></div></div>
    </div>
  </section>;
}
