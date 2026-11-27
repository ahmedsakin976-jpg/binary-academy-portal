import { Bell, CalendarCheck, CalendarPlus, CircleHelp, ClipboardList, CreditCard, Gauge, Inbox, Trophy, UserPlus, Video, CheckCircle2 } from "lucide-react";
import { Link } from "react-router-dom";
import { DashboardCard, CardEmpty, CardError, CardLoading } from "@/components/dashboard/DashboardCard";
import { formatCount, formatTimeDhaka } from "@/components/dashboard/dashboard-format";
import type { TodayData } from "@/components/dashboard/useDashboardData";

export function TodayCard({ data, loading, error, retry }: { data: TodayData | null; loading: boolean; error: string | null; retry: () => void }) {
  return <DashboardCard title="Today" id="today-card">
    {loading ? <CardLoading className="dash-today-loading"/> : error ? <CardError message="Could not load today's classes" onRetry={retry}/> : !data ? <CardEmpty title="No schedule data"/> : <>
      <div className="dash-today-list">
        {data.sessions_today.length ? data.sessions_today.map(session => <div className="dash-today-row" key={`${session.batch_id}-${session.starts_at}`}>
          <div className="min-w-0"><strong>{session.batch}</strong><p className="dash-card-caption">{formatTimeDhaka(session.starts_at)} · {session.platform}</p></div>
          <span className={`dash-status-pill ${session.attendance_marked ? "marked" : "unmarked"}`}>{session.attendance_marked ? "Marked" : "Not marked"}</span>
          {!session.attendance_marked && <Link className="dash-mark-link" to="/admin/attendance">Mark</Link>}
        </div>) : <CardEmpty title="No classes scheduled today"/>}
      </div>
      {data.open_quizzes.length > 0 && <div className="dash-open-quizzes">
        {data.open_quizzes.map(quiz => <div className="dash-open-quiz-row" key={`${quiz.title}-${quiz.batch}-${quiz.closes_at}`}>
          <div className="flex items-center justify-between gap-2"><strong>{quiz.title}</strong><span>{timeLeft(quiz.closes_at)}</span></div>
          <p className="dash-card-caption">{quiz.batch} · {formatCount(quiz.taken)} of {formatCount(quiz.eligible)} taken</p>
          <div className="dash-progress-track"><span style={{ width: `${quiz.eligible ? Math.min(100, quiz.taken / quiz.eligible * 100) : 0}%` }}/></div>
        </div>)}
      </div>}
      <div className="dash-followups"><span>Follow-ups</span><strong>{formatCount(data.followups.overdue)} overdue</strong><strong>{formatCount(data.followups.today)} today</strong><span>{formatCount(data.followups.next7)} next 7 days</span></div>
    </>}
  </DashboardCard>;
}

function timeLeft(iso: string) {
  const minutes = Math.max(0, Math.floor((new Date(iso).getTime() - Date.now()) / 60000));
  if (!minutes) return "Closing now";
  if (minutes < 60) return `${minutes}m left`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours}h left` : `${Math.floor(hours / 24)}d left`;
}

const quickActions = [
  { label: "Add student", to: "/admin/students/new", icon: UserPlus },
  { label: "Record payment", to: "/admin/payments", icon: CreditCard },
  { label: "Approve payments", to: "/admin/payments", icon: CheckCircle2 },
  { label: "Mark attendance", to: "/admin/attendance", icon: CalendarCheck },
  { label: "Create quiz", to: "/admin/quizzes", icon: CircleHelp },
  { label: "Post notice", to: "/admin/notices", icon: Bell },
  { label: "Enter exam marks", to: "/admin/exams", icon: ClipboardList },
  { label: "Add batch", to: "/admin/batches", icon: CalendarPlus },
  { label: "Applications", to: "/admin/inquiries", icon: Inbox },
  { label: "Student Index", to: "/admin/student-index", icon: Gauge },
  { label: "Leaderboard", to: "/admin/leaderboard", icon: Trophy },
  { label: "Classes", to: "/admin/classes", icon: Video },
];

export function QuickActionsCard() {
  return <DashboardCard title="Quick actions" id="quick-actions"><div className="dash-quick-grid">
    {quickActions.map(action => <Link className="dash-quick-link" to={action.to} key={action.label}><action.icon size={19} strokeWidth={1.8}/><span>{action.label}</span></Link>)}
  </div></DashboardCard>;
}
