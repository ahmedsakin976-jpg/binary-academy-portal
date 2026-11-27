import { DashboardDonutCard } from "@/components/dashboard/DashboardDonutCard";
import { studentBranchLabel, studentMixRows } from "@/components/dashboard/student-chart-utils";
import type { StudentsData } from "@/components/dashboard/useDashboardData";

export function BranchMixCard({ data, loading, error, retry }: { data: StudentsData | null; loading: boolean; error: string | null; retry: () => void }) {
  const rows = studentMixRows((data?.branch_mix ?? []).map(row => ({ name: studentBranchLabel(row.branch), count: row.students })));
  const headline = `Branch mix across ${rows.length} branches, all branches`;
  return <DashboardDonutCard title="Branch mix" id="branch-mix" description="All branches" headline={headline} data={rows.map(row => row.data)} legend={rows.map(row => row.legend)} loading={loading} error={error} retry={retry} emptyTitle="No branch mix" emptyHelp="No students are currently grouped by branch."/>;
}
