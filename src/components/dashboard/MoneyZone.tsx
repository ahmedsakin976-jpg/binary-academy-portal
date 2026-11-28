import { AccordionZone } from "@/components/dashboard/AccordionZone";
import { BranchComparisonCard } from "@/components/dashboard/BranchComparisonCard";
import { DuesAgeingCard } from "@/components/dashboard/DuesAgeingCard";
import { RecentActivityCard } from "@/components/dashboard/RecentActivityCard";
import { RevenueByCourseCard } from "@/components/dashboard/RevenueByCourseCard";
import type { useDashboardData } from "@/components/dashboard/useDashboardData";

type DashboardData = ReturnType<typeof useDashboardData>;

export function MoneyZone({ dashboard, open, phone, onToggle }: { dashboard: DashboardData; open: boolean; phone: boolean; onToggle: () => void }) {
  return <AccordionZone id="money" title="Money" open={open} phone={phone} lazyZone="money" onToggle={onToggle}>
    <div className="dash-money-row1">
      <DuesAgeingCard data={dashboard.finance.data} loading={dashboard.finance.loading} error={dashboard.finance.error} retry={dashboard.finance.retry}/>
      <RevenueByCourseCard data={dashboard.finance.data} loading={dashboard.finance.loading} error={dashboard.finance.error} retry={dashboard.finance.retry}/>
      <BranchComparisonCard data={dashboard.finance.data} loading={dashboard.finance.loading} error={dashboard.finance.error} retry={dashboard.finance.retry}/>
    </div>
    <div className="dash-money-row2">
      <RecentActivityCard data={dashboard.overview.data} loading={dashboard.overview.loading} error={dashboard.overview.error} retry={dashboard.overview.retry}/>
    </div>
  </AccordionZone>;
}
