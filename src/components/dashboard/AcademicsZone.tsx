import { AbsenceByWeekdayCard } from "@/components/dashboard/AbsenceByWeekdayCard";
import { AccordionZone } from "@/components/dashboard/AccordionZone";
import { NeedsAttentionCard } from "@/components/dashboard/NeedsAttentionCard";
import { QuizParticipationCard } from "@/components/dashboard/QuizParticipationCard";
import { StudentIndexCard } from "@/components/dashboard/StudentIndexCard";
import { WeeklyAttendanceCard } from "@/components/dashboard/WeeklyAttendanceCard";
import type { useDashboardData } from "@/components/dashboard/useDashboardData";

type DashboardData = ReturnType<typeof useDashboardData>;

export function AcademicsZone({ dashboard, open, phone, onToggle }: { dashboard: DashboardData; open: boolean; phone: boolean; onToggle: () => void }) {
  const academics = dashboard.academics;
  return <AccordionZone id="academics" title="Academics" open={open} phone={phone} lazyZone="academics" onToggle={onToggle}>
    <div className="dash-academics-row1">
      <WeeklyAttendanceCard data={academics.data} loading={academics.loading} error={academics.error} retry={academics.retry}/>
      <QuizParticipationCard data={academics.data} loading={academics.loading} error={academics.error} retry={academics.retry}/>
    </div>
    <div className="dash-academics-row2">
      <AbsenceByWeekdayCard data={academics.data} loading={academics.loading} error={academics.error} retry={academics.retry}/>
      <StudentIndexCard query={dashboard.index}/>
      <NeedsAttentionCard query={dashboard.index}/>
    </div>
  </AccordionZone>;
}
