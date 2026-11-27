import { DashboardDonutCard } from "@/components/dashboard/DashboardDonutCard";
import { studentMixRows } from "@/components/dashboard/student-chart-utils";
import type { StudentsData } from "@/components/dashboard/useDashboardData";

export function CourseMixCard({ data, loading, error, retry }: { data: StudentsData | null; loading: boolean; error: string | null; retry: () => void }) {
  const rows = studentMixRows((data?.course_mix ?? []).map(row => ({ name: row.course, count: row.students })));
  const headline = `Course mix across ${rows.length} courses`;
  return <DashboardDonutCard title="Course mix" id="course-mix" description="Students by course" headline={headline} data={rows.map(row => row.data)} legend={rows.map(row => row.legend)} loading={loading} error={error} retry={retry} emptyTitle="No course mix" emptyHelp="No students are currently grouped by course."/>;
}
