import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { DashboardCard, CardEmpty, CardError, CardLoading } from "@/components/dashboard/DashboardCard";
import { formatCount, formatPercent } from "@/components/dashboard/dashboard-format";
import type { OverviewData, TodayData } from "@/components/dashboard/useDashboardData";

export function AttendanceRingCard({ stats, loading, error, retry }: { stats: OverviewData["stats"] | null; loading: boolean; error: string | null; retry: () => void }) {
  const value = stats?.attendance_7d == null ? null : Number(stats.attendance_7d);
  const prior = stats?.attendance_prev_7d == null ? null : Number(stats.attendance_prev_7d);
  const delta = value == null || prior == null ? null : value - prior;
  const ringStyle = { "--ring-value": `${Math.min(100, Math.max(0, value ?? 0))}%` } as CSSProperties;
  const headline = value == null ? "No attendance marked yet" : `${formatPercent(value)} attendance over the last 7 days`;
  return (
    <DashboardCard title="Attendance, last 7 days" id="attendance-ring">
      {loading ? <CardLoading className="dash-ring-loading"/> : error ? <CardError message="Could not load attendance" onRetry={retry}/> : <div className="dash-ring-layout" role="img" aria-label={headline}>
        <div className="dash-ring" style={ringStyle}><strong className="dash-ring-value tabular-nums">{value == null ? "—" : formatPercent(value)}</strong></div>
        <div><p className="dash-card-caption">{value == null ? "No attendance marked yet" : `${formatCount(stats?.attendance_records_7d)} records`}</p>{delta != null && <p className={`dash-caption dash-change ${delta < 0 ? "down" : ""}`}>{delta < 0 ? <ArrowDownRight size={14}/> : <ArrowUpRight size={14}/>} {delta >= 0 ? "+" : ""}{delta.toFixed(1)} pts vs previous 7 days</p>}</div>
      </div>}
    </DashboardCard>
  );
}

export function OpenQuizRingCard({ data, loading, error, retry }: { data: TodayData | null; loading: boolean; error: string | null; retry: () => void }) {
  const quiz = data?.open_quizzes[0];
  const ratio = quiz?.eligible ? Math.min(100, quiz.taken / quiz.eligible * 100) : 0;
  const ringStyle = { "--ring-value": `${ratio}%` } as CSSProperties;
  const headline = quiz ? `${formatCount(quiz.taken)} of ${formatCount(quiz.eligible)} took ${quiz.title}` : "No open quiz";
  const minutesLeft = quiz ? Math.max(0, Math.floor((new Date(quiz.closes_at).getTime() - Date.now()) / 60000)) : 0;
  const timeLeft = minutesLeft === 0 ? "Closing now" : minutesLeft < 60 ? `${minutesLeft}m left` : minutesLeft < 1440 ? `${Math.floor(minutesLeft / 60)}h left` : `${Math.floor(minutesLeft / 1440)}d left`;
  return (
    <DashboardCard title="Open quiz" id="open-quiz-ring">
      {loading ? <CardLoading className="dash-ring-loading"/> : error ? <CardError message="Could not load open quizzes" onRetry={retry}/> : !quiz ? <CardEmpty title="No open quiz" action={<Link className="dash-inline-link" to="/admin/quizzes">Create quiz</Link>}/> : <div className="dash-ring-layout" role="img" aria-label={headline}>
        <div className="dash-ring" style={ringStyle}><strong className="dash-ring-value tabular-nums">{formatPercent(ratio)}</strong></div>
        <div className="min-w-0"><p className="dash-open-quiz-title">{quiz.title}</p><p className="dash-card-caption">{formatCount(quiz.taken)} of {formatCount(quiz.eligible)} taken</p><p className="dash-card-caption">{timeLeft}</p></div>
      </div>}
    </DashboardCard>
  );
}
