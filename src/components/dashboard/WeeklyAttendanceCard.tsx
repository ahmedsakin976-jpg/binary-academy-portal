import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CardEmpty, CardError, CardLoading, DashboardCard } from "@/components/dashboard/DashboardCard";
import { formatCount, formatPercent } from "@/components/dashboard/dashboard-format";
import type { AcademicsData } from "@/components/dashboard/useDashboardData";

function attendanceHeadline(rows: AcademicsData["attendance_weekly"]) {
  const latest = rows.at(-1);
  if (!latest || latest.percent == null || latest.records === 0) return "No attendance recorded this week";
  const previous = rows.at(-2);
  if (!previous || previous.percent == null || previous.records === 0) return `Attendance is ${formatPercent(latest.percent)} this week`;
  if (latest.percent > previous.percent) return `Attendance rose to ${formatPercent(latest.percent)} this week`;
  if (latest.percent < previous.percent) return `Attendance fell to ${formatPercent(latest.percent)} this week`;
  return `Attendance remained at ${formatPercent(latest.percent)} this week`;
}

export function WeeklyAttendanceCard({ data, loading, error, retry }: { data: AcademicsData | null; loading: boolean; error: string | null; retry: () => void }) {
  const rows = data?.attendance_weekly ?? [];
  const headline = attendanceHeadline(rows);
  return <DashboardCard title="Weekly attendance" id="weekly-attendance" description={headline}>
    {loading ? <CardLoading className="dash-academics-loading"/> : error ? <CardError message="Could not load weekly attendance" onRetry={retry}/> : !rows.length ? <CardEmpty title="No weekly attendance" help="Attendance data will appear when records are marked."/> : <div className="dash-academics-line-chart" role="img" aria-label={headline}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 12, right: 12, bottom: 0, left: -18 }}>
          <defs>
            <linearGradient id="weeklyAttendanceFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--d-violet)" stopOpacity={0.32}/>
              <stop offset="100%" stopColor="var(--d-violet)" stopOpacity={0.02}/>
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--d-track)"/>
          <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "var(--d-muted)", fontSize: 10 }}/>
          <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={value => formatPercent(Number(value))} axisLine={false} tickLine={false} tick={{ fill: "var(--d-muted)", fontSize: 10, fontVariantNumeric: "tabular-nums" }}/>
          <Tooltip formatter={(value, _name, item) => {
            const row = item.payload as AcademicsData["attendance_weekly"][number];
            return [value == null ? "No records" : `${formatPercent(Number(value))} · ${formatCount(row.records)} records`, "Attendance"];
          }}/>
          <ReferenceLine y={75} stroke="var(--d-violet)" strokeDasharray="5 5" label={{ value: "Target", position: "insideTopRight", fill: "var(--d-violet)", fontSize: 10 }}/>
          <Area type="monotone" dataKey="percent" stroke="var(--d-violet)" strokeWidth={2.5} fill="url(#weeklyAttendanceFill)" connectNulls={false} isAnimationActive={false} dot={{ r: 3, fill: "var(--d-violet)" }} activeDot={{ r: 4 }}/>
        </AreaChart>
      </ResponsiveContainer>
    </div>}
  </DashboardCard>;
}
