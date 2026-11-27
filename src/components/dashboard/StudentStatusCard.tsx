import { DashboardDonutCard } from "@/components/dashboard/DashboardDonutCard";
import { formatCount } from "@/components/dashboard/dashboard-format";
import { studentMixRows } from "@/components/dashboard/student-chart-utils";
import type { StudentsData } from "@/components/dashboard/useDashboardData";

export function StudentStatusCard({ data, loading, error, retry }: { data: StudentsData | null; loading: boolean; error: string | null; retry: () => void }) {
  const status = data?.status_counts;
  const rows = studentMixRows([
    { name: "Enrolled", count: status?.enrolled ?? 0 },
    { name: "Not enrolled", count: status?.not_enrolled ?? 0 },
    { name: "Dropped", count: status?.dropped ?? 0 },
  ]);
  const active = formatCount(status?.active);
  return <DashboardDonutCard title="Student status" id="student-status" description="Enrollment status" headline={`Student status distribution; ${active} active students`} data={rows.map(row => row.data)} legend={rows.map(row => row.legend)} centerLabel={active} centerSublabel="active" loading={loading} error={error} retry={retry} emptyTitle="No status counts" emptyHelp="Student status counts are not available yet."/>;
}
