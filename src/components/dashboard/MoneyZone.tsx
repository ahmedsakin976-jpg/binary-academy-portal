import { BranchComparisonCard } from "@/components/dashboard/BranchComparisonCard";
import { DuesAgeingCard } from "@/components/dashboard/DuesAgeingCard";
import { RecentActivityCard } from "@/components/dashboard/RecentActivityCard";
import { RevenueByCourseCard } from "@/components/dashboard/RevenueByCourseCard";
import type { useDashboardData } from "@/components/dashboard/useDashboardData";

type DashboardData = ReturnType<typeof useDashboardData>;

export function MoneyZone({ dashboard }: { dashboard: DashboardData }) {
  return <section id="money" aria-labelledby="money-zone-title" className="dash-zone">
    <h2 id="money-zone-title" className="dash-zone-title">Money</h2>
    <div className="dash-money-row1">
      <DuesAgeingCard data={dashboard.finance.data} loading={dashboard.finance.loading} error={dashboard.finance.error} retry={dashboard.finance.retry}/>
      <RevenueByCourseCard data={dashboard.finance.data} loading={dashboard.finance.loading} error={dashboard.finance.error} retry={dashboard.finance.retry}/>
      <BranchComparisonCard data={dashboard.finance.data} loading={dashboard.finance.loading} error={dashboard.finance.error} retry={dashboard.finance.retry}/>
    </div>
    <div className="dash-money-row2">
      <RecentActivityCard data={dashboard.overview.data} loading={dashboard.overview.loading} error={dashboard.overview.error} retry={dashboard.overview.retry}/>
    </div>
  </section>;
}
