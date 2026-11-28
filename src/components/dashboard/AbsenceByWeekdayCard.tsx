import { DashboardCard, CardEmpty, CardError, CardLoading } from "@/components/dashboard/DashboardCard";
import { formatCount, formatPercent } from "@/components/dashboard/dashboard-format";
import type { AcademicsData } from "@/components/dashboard/useDashboardData";

const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const weekdayShort = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function AbsenceByWeekdayCard({ data, loading, error, retry }: { data: AcademicsData | null; loading: boolean; error: string | null; retry: () => void }) {
  const rows = data?.attendance_weekday ?? [];
  const byDay = new Map(rows.map(row => [row.dow, row]));
  const days = weekdays.map((day, index) => ({ day, short: weekdayShort[index], ...(byDay.get(index + 1) ?? { dow: index + 1, records: 0, absent: 0, absent_pct: null }) }));
  const highest = days.filter(day => day.records >= 5 && day.absent_pct != null).sort((a, b) => Number(b.absent_pct) - Number(a.absent_pct))[0];
  const headline = highest ? `Highest absence: ${highest.day} (${formatPercent(highest.absent_pct)})` : "Not enough attendance records to highlight a weekday";
  return <DashboardCard title="Absence by weekday" id="absence-by-weekday" description={headline}>
    {loading ? <CardLoading className="dash-academics-loading"/> : error ? <CardError message="Could not load weekday absence" onRetry={retry}/> : !rows.length ? <CardEmpty title="No weekday data" help="Absence patterns will appear when attendance is recorded."/> : <>
      <div className="dash-weekday-chart" role="img" aria-label={headline}>
        {days.map(day => {
          const intensity = day.absent_pct == null ? 0 : Math.round(8 + Math.min(100, Math.max(0, day.absent_pct)) * 0.36);
          const cellStyle = day.records === 0 ? undefined : { background: `color-mix(in srgb, var(--d-violet) ${intensity}%, var(--d-card))` };
          return <div className="dash-weekday-cell" key={day.dow} style={cellStyle}>
            <span className="dash-weekday-name">{day.short}</span>
            <strong className="tabular-nums">{day.records === 0 ? "No classes" : day.absent_pct == null ? "—" : formatPercent(day.absent_pct)}</strong>
            {day.records > 0 && <small className="tabular-nums">{formatCount(day.records)} records</small>}
          </div>;
        })}
      </div>
      <p className="dash-card-caption dash-weekday-caption">Last 60 days</p>
    </>}
  </DashboardCard>;
}
