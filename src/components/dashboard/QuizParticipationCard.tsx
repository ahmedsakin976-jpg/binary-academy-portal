import { DashboardCard, CardEmpty, CardError, CardLoading } from "@/components/dashboard/DashboardCard";
import { DashboardPillBar } from "@/components/dashboard/DashboardPillBar";
import { formatCount, formatDateDhaka, formatPercent } from "@/components/dashboard/dashboard-format";
import type { AcademicsData } from "@/components/dashboard/useDashboardData";

export function QuizParticipationCard({ data, loading, error, retry }: { data: AcademicsData | null; loading: boolean; error: string | null; retry: () => void }) {
  const rows = data?.quiz_participation ?? [];
  const latest = rows.at(-1);
  const headline = latest ? `Latest quiz: ${latest.quiz} — ${formatCount(latest.taken)} of ${formatCount(latest.eligible)} participated` : "No closed quizzes to display";
  return <DashboardCard title="Quiz participation" id="quiz-participation" description={headline}>
    {loading ? <CardLoading className="dash-academics-loading"/> : error ? <CardError message="Could not load quiz participation" onRetry={retry}/> : !rows.length ? <CardEmpty title="No closed quizzes" help="Recently closed quizzes will appear here."/> : <div className="dash-quiz-list">
      {rows.map((row, index) => {
        const barLabel = `${row.quiz}, ${row.batch}: ${formatCount(row.taken)} of ${formatCount(row.eligible)} took it`;
        return <div className="dash-quiz-row" key={`${row.quiz}-${row.batch}-${row.closed_on}-${index}`}>
          <div className="dash-quiz-heading"><div className="min-w-0"><strong>{row.quiz}</strong><span>{row.batch} · Closed {formatDateDhaka(row.closed_on)}</span></div><strong className="dash-quiz-score">{row.avg_percent == null ? "—" : `Avg ${formatPercent(row.avg_percent)}`}</strong></div>
          <div className="dash-quiz-bar-row"><div className="dash-quiz-bar-label">{formatCount(row.taken)} of {formatCount(row.eligible)} took it</div><div className="dash-quiz-chart" role="img" aria-label={barLabel}><DashboardPillBar value={row.taken} max={row.eligible} color="var(--d-violet)" ariaLabel={barLabel} decorative/></div></div>
        </div>;
      })}
    </div>}
  </DashboardCard>;
}
