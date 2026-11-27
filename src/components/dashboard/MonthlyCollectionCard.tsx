import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { DashboardCard, CardError, CardLoading } from "@/components/dashboard/DashboardCard";
import { formatMoney } from "@/components/dashboard/dashboard-format";
import type { OverviewData } from "@/components/dashboard/useDashboardData";

function sixMonths(rows: OverviewData["monthly_collection"] | undefined, anchorMonth: string | undefined) {
  const anchor = anchorMonth ? new Date(`${anchorMonth.slice(0, 7)}-15T12:00:00+06:00`) : new Date();
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit" }).formatToParts(anchor);
  const year = Number(parts.find(part => part.type === "year")?.value);
  const month = Number(parts.find(part => part.type === "month")?.value) - 1;
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 5 + index, 15));
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    const item = rows?.find(row => row.month.slice(0, 7) === key);
    return { label: item?.label ?? new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", month: "short" }).format(date), total: Number(item?.total ?? 0) };
  });
}

export function MonthlyCollectionCard({ data, loading, error, retry }: { data: OverviewData | null; loading: boolean; error: string | null; retry: () => void }) {
  const collected = Number(data?.stats.collected ?? 0);
  const previous = Number(data?.stats.collected_prev ?? 0);
  const change = previous === 0 ? null : (collected - previous) / previous * 100;
  const headline = change == null ? collected === 0 ? "No collections this month yet" : "Collections started this month" : `Collection is ${change >= 0 ? "up" : "down"} ${Math.abs(change).toFixed(1)}% on last month`;
  const bars = sixMonths(data?.monthly_collection, data?.month);
  return (
    <DashboardCard title="Monthly collection" description={headline} className="dash-monthly-card" id="monthly-collection">
      {loading ? <CardLoading className="dash-monthly-loading"/> : error ? <CardError message="Could not load collections" onRetry={retry}/> : <div className="dash-monthly-chart" role="img" aria-label={headline}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={bars} margin={{ top: 28, right: 8, bottom: 4, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--d-track)"/>
            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "var(--d-muted)", fontSize: 11 }}/>
            <Tooltip formatter={value => formatMoney(Number(value))}/>
            <Bar className="dash-bars" dataKey="total" barSize={14} radius={[999, 999, 999, 999]} background={{ fill: "var(--d-track)", radius: [999, 999, 999, 999] }} isAnimationActive={false}>
              <LabelList dataKey="total" position="top" formatter={value => formatMoney(Number(value))} className="dash-bar-label"/>
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>}
    </DashboardCard>
  );
}
