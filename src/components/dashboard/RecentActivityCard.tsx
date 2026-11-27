import { Bell, CheckCircle2, CreditCard, UserPlus } from "lucide-react";
import { Link } from "react-router-dom";
import { CardEmpty, CardError, CardLoading, DashboardCard } from "@/components/dashboard/DashboardCard";
import { formatMoney } from "@/components/dashboard/dashboard-format";
import type { OverviewData } from "@/components/dashboard/useDashboardData";

function relativeTime(value: string) {
  const minutes = Math.round((new Date(value).getTime() - Date.now()) / 60000);
  const formatter = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (Math.abs(minutes) < 60) return formatter.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return formatter.format(hours, "hour");
  return formatter.format(Math.round(hours / 24), "day");
}

export function RecentActivityCard({ data, loading, error, retry }: { data: OverviewData | null; loading: boolean; error: string | null; retry: () => void }) {
  const items = data?.recent_activity.slice(0, 8) ?? [];
  return <DashboardCard title="Recent activity" id="recent-activity" description="All branches · independent of the branch filter">
    {loading ? <CardLoading className="dash-activity-loading"/> : error ? <CardError message="Could not load recent activity" onRetry={retry}/> : !items.length ? <CardEmpty title="No recent activity" help="Payments, applications, and new students will appear here."/> : <div className="dash-activity-list">
      {items.map((item, index) => {
        const Icon = item.type === "payment_approved" ? CheckCircle2 : item.type === "payment_pending" ? CreditCard : item.type === "inquiry" ? Bell : UserPlus;
        const message = item.type === "payment_approved" ? `Payment of ${formatMoney(item.amount)} approved for ${item.who}` : item.type === "payment_pending" ? `Payment of ${formatMoney(item.amount)} submitted by ${item.who}` : item.type === "inquiry" ? `New application from ${item.who}` : `Student added: ${item.who}`;
        const href = item.type === "inquiry" ? "/admin/inquiries" : item.type === "student_added" ? "/admin/students" : "/admin/payments";
        return <Link className="dash-activity-item" key={`${item.type}-${item.at}-${index}`} to={href}>
          <span className="dash-activity-icon"><Icon size={17}/></span>
          <span className="dash-activity-message">{message}</span>
          <time className="dash-activity-time" dateTime={item.at}>{relativeTime(item.at)}</time>
        </Link>;
      })}
    </div>}
  </DashboardCard>;
}
