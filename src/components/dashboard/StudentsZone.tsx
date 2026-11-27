import { AdmissionsCard } from "@/components/dashboard/AdmissionsCard";
import { BatchSizesCard } from "@/components/dashboard/BatchSizesCard";
import { BranchMixCard } from "@/components/dashboard/BranchMixCard";
import { CourseMixCard } from "@/components/dashboard/CourseMixCard";
import { InquiryFunnelCard } from "@/components/dashboard/InquiryFunnelCard";
import { StudentStatusCard } from "@/components/dashboard/StudentStatusCard";
import type { useDashboardData } from "@/components/dashboard/useDashboardData";

type DashboardData = ReturnType<typeof useDashboardData>;

export function StudentsZone({ dashboard }: { dashboard: DashboardData }) {
  const students = dashboard.students;
  return <section id="students" aria-labelledby="students-zone-title" className="dash-zone" data-dashboard-lazy-zone="students">
    <h2 id="students-zone-title" className="dash-zone-title">Students</h2>
    <div className="dash-students-row1">
      <AdmissionsCard data={students.data} loading={students.loading} error={students.error} retry={students.retry}/>
      <InquiryFunnelCard data={students.data} loading={students.loading} error={students.error} retry={students.retry}/>
      <StudentStatusCard data={students.data} loading={students.loading} error={students.error} retry={students.retry}/>
    </div>
    <div className="dash-students-row2">
      <BatchSizesCard data={students.data} loading={students.loading} error={students.error} retry={students.retry}/>
      <CourseMixCard data={students.data} loading={students.loading} error={students.error} retry={students.retry}/>
      <BranchMixCard data={students.data} loading={students.loading} error={students.error} retry={students.retry}/>
    </div>
  </section>;
}
