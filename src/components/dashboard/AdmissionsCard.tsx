import { CardEmpty, CardError, CardLoading, DashboardCard } from "@/components/dashboard/DashboardCard";
import { DashboardPillBar } from "@/components/dashboard/DashboardPillBar";
import { formatCount } from "@/components/dashboard/dashboard-format";
import type { StudentsData } from "@/components/dashboard/useDashboardData";

function sixAdmissions(rows: StudentsData["admissions"] | undefined) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit" }).formatToParts(new Date());
  const year = Number(parts.find(part => part.type === "year")?.value);
  const month = Number(parts.find(part => part.type === "month")?.value) - 1;
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 5 + index, 15));
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    const label = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", month: "short" }).format(date);
    const longLabel = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", month: "long" }).format(date);
    const row = rows?.find(item => item.month?.slice(0, 7) === key || item.label.toLowerCase() === label.toLowerCase() || item.label.toLowerCase() === longLabel.toLowerCase()) ?? (rows?.length === 6 ? rows[index] : undefined);
    return { label: row?.label ?? label, students: Number(row?.students ?? 0) };
  });
}

export function AdmissionsCard({ data, loading, error, retry }: { data: StudentsData | null; loading: boolean; error: string | null; retry: () => void }) {
  const bars = sixAdmissions(data?.admissions);
  const current = bars[5].students;
  const previous = bars[4].students;
  const headline = `${formatCount(current)} new students this month, ${formatCount(previous)} last month`;
  const max = Math.max(...bars.map(row => row.students), 0);
  return <DashboardCard title="Admissions" id="student-admissions" description={headline}>
    {loading ? <CardLoading className="dash-student-loading"/> : error ? <CardError message="Could not load admissions" onRetry={retry}/> : !data ? <CardEmpty title="No admission data" help="Admissions will appear when student data is available."/> : <>
      <div className="dash-admissions-chart" role="img" aria-label={headline}>
        {bars.map(row => <div className="dash-admission-bar" key={row.label}>
          <span className="tabular-nums">{formatCount(row.students)}</span>
          <DashboardPillBar value={row.students} max={max} color="var(--d-primary-fill)" ariaLabel={`${row.label}: ${formatCount(row.students)} new students`} decorative/>
          <span>{row.label}</span>
        </div>)}
      </div>
      {!data.admissions.length && <p className="dash-card-caption" role="status">No admissions yet; all six months are shown as zero.</p>}
    </>}
  </DashboardCard>;
}
