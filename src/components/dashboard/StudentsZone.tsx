import { AdmissionsCard } from "@/components/dashboard/AdmissionsCard";
import { AccordionZone } from "@/components/dashboard/AccordionZone";
import { BatchSizesCard } from "@/components/dashboard/BatchSizesCard";
import { BranchMixCard } from "@/components/dashboard/BranchMixCard";
import { CourseMixCard } from "@/components/dashboard/CourseMixCard";
import { InquiryFunnelCard } from "@/components/dashboard/InquiryFunnelCard";
import { StudentStatusCard } from "@/components/dashboard/StudentStatusCard";
import type { useDashboardData } from "@/components/dashboard/useDashboardData";

type DashboardData = ReturnType<typeof useDashboardData>;

export function StudentsZone({ dashboard, open, phone, onToggle }: { dashboard: DashboardData; open: boolean; phone: boolean; onToggle: () => void }) {
  const students = dashboard.students;
  return <AccordionZone id="students" title="Students" open={open} phone={phone} lazyZone="students" onToggle={onToggle}>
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
  </AccordionZone>;
}
