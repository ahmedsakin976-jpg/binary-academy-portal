import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import { AlertCircle, Download, RotateCcw } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import AdminNavigation from "@/components/AdminNavigation";
import StaffNavigation from "@/components/StaffNavigation";
import { Badge, Button, Card, EmptyState, Modal, PageHeader, ResponsiveList, Skeleton } from "@/components/design-system";
import { formatDhakaTimestamp } from "@/lib/dhakaDate";
import { supabase } from "@/lib/supabase";

type Role = "admin" | "teacher";
type Quiz = { id: string; batch_id: string; title: string; status: "draft" | "published" | "closed" };
type LeaderboardRow = { place: number; student_name: string; score: number; time_seconds: number; is_me: boolean };
type RosterRow = { batch_id: string; student_id: string; full_name: string; phone: string };
type Attempt = { id: string; student_id: string; status: "in_progress" | "submitted" };
type QuestionStat = { quiz_id: string; question_id: string; sort_order: number; question: string; answered: number; correct: number; accuracy_percent: number; avg_time_seconds: number };
type AttemptRow = Attempt & { full_name: string; phone: string };
function csvCell(value: string | number) { let text = String(value ?? ""); if (/^[=+\-@]/.test(text)) text = `'${text}`; return `"${text.replace(/"/g, '""')}"`; }
function formatSeconds(value: number) { const seconds = Math.max(0, Math.floor(value || 0)); const minutes = Math.floor(seconds / 60); return `${minutes}:${String(seconds % 60).padStart(2, "0")}`; }

export default function StaffQuizResults() {
  const { quizId = "" } = useParams();
  const { user, profile, loading: authLoading } = useAuth();
  const rolePath: Role = useLocation().pathname.startsWith("/admin") ? "admin" : "teacher";
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [stats, setStats] = useState<QuestionStat[]>([]);
  const [totalMarks, setTotalMarks] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [resetTarget, setResetTarget] = useState<AttemptRow | null>(null);
  const [resetting, setResetting] = useState(false);

  const load = useCallback(async () => {
    if (!quizId) { setError("Quiz not found."); setLoading(false); return; }
    setLoading(true); setError("");
    const { data: quizData, error: quizError } = await supabase.from("quizzes").select("id, batch_id, title, status").eq("id", quizId).maybeSingle();
    if (quizError || !quizData) { setError(quizError?.message ?? "Quiz not found."); setQuiz(null); setLoading(false); return; }
    const currentQuiz = quizData as Quiz;
    setQuiz(currentQuiz);
    const [leaderboardResult, rosterResult, attemptResult, statsResult, questionResult] = await Promise.all([
      supabase.rpc("quiz_leaderboard", { p_quiz_id: quizId }),
      supabase.from("batch_roster").select("batch_id, student_id, full_name, phone").eq("batch_id", currentQuiz.batch_id).order("full_name"),
      supabase.from("quiz_attempts").select("id, student_id, status").eq("quiz_id", quizId),
      supabase.from("quiz_question_stats").select("quiz_id, question_id, sort_order, question, answered, correct, accuracy_percent, avg_time_seconds").eq("quiz_id", quizId).order("sort_order"),
      supabase.from("quiz_questions").select("marks").eq("quiz_id", quizId),
    ]);
    const failed = leaderboardResult.error || rosterResult.error || attemptResult.error || statsResult.error || questionResult.error;
    if (failed) setError(failed.message);
    else {
      setLeaderboard((leaderboardResult.data ?? []) as LeaderboardRow[]);
      setRoster((rosterResult.data ?? []) as RosterRow[]);
      setAttempts((attemptResult.data ?? []) as Attempt[]);
      setStats((statsResult.data ?? []) as QuestionStat[]);
      setTotalMarks((questionResult.data ?? []).reduce((total, row) => total + Number(row.marks), 0));
    }
    setLoading(false);
  }, [quizId]);
  useEffect(() => { if (profile?.role === rolePath) void load(); }, [profile?.role, rolePath, load]);

  const attemptIds = useMemo(() => new Set(attempts.map(attempt => attempt.student_id)), [attempts]);
  const notAttempted = roster.filter(student => !attemptIds.has(student.student_id));
  const attemptRows: AttemptRow[] = attempts.map(attempt => ({ ...attempt, full_name: roster.find(student => student.student_id === attempt.student_id)?.full_name ?? "Student", phone: roster.find(student => student.student_id === attempt.student_id)?.phone ?? "" }));

  if (authLoading) return <main className="min-h-screen p-4 md:p-8"><Skeleton className="mx-auto h-64 max-w-5xl"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== rolePath) return <Navigate to={`/${profile.role}`} replace/>;

  const exportCsv = () => {
    const rows = [["Place", "Student", "Score", "Total marks", "Time seconds"], ...leaderboard.map(row => [row.place, row.student_name, row.score, totalMarks, row.time_seconds] as (string | number)[])];
    const csv = rows.map(row => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `${quiz?.title.replace(/[^a-zA-Z0-9-]+/g, "-") ?? "quiz"}-leaderboard.csv`; link.click(); URL.revokeObjectURL(url);
  };
  const resetAttempt = async () => {
    if (!resetTarget) return;
    setResetting(true); setError("");
    const { error: resetError } = await supabase.from("quiz_attempts").delete().eq("id", resetTarget.id);
    if (resetError) setError(resetError.message);
    else setAttempts(rows => rows.filter(row => row.id !== resetTarget.id));
    setResetting(false); setResetTarget(null);
  };
  const navigation = rolePath === "admin" ? <AdminNavigation/> : <StaffNavigation/>;

  return <main className="min-h-screen bg-[var(--page-background)] pb-[calc(80px+env(safe-area-inset-bottom))] text-[var(--text-primary)] md:pb-8">{navigation}<div className="mx-auto max-w-[1120px] space-y-5 px-4 py-5 md:px-6 md:py-8 lg:px-8">
    <PageHeader title={quiz?.title ?? "Quiz results"} actions={<><Link to={`/${rolePath}/quizzes`} className="ds-button ds-button-secondary">Back to quizzes</Link><Button variant="secondary" onClick={exportCsv} disabled={!leaderboard.length}><Download size={18}/>Export CSV</Button></>}/>
    {error && <p role="alert" className="flex items-start gap-2 rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]"><AlertCircle size={18}/><span className="break-words">{error}</span></p>}
    {loading ? <div className="space-y-3">{[0,1,2].map(item => <Skeleton key={item} className="h-32 w-full"/>)}</div> : !quiz ? <EmptyState title="Quiz unavailable" help="The requested quiz could not be found."/> : <>
      <Card title="Leaderboard" action={<Badge tone={quiz.status === "published" ? "success" : "neutral"}>{quiz.status}</Badge>}>
        {leaderboard.length === 0 ? <EmptyState title="No submitted attempts" help="Scores appear here after a student submits."/> : <ResponsiveList rows={leaderboard} rowKey={row => `${row.place}-${row.student_name}`} primary="student_name" columns={[{ key: "place", label: "Place", align: "right" }, { key: "student_name", label: "Student" }, { key: "score", label: "Score", align: "right", render: row => `${row.score} / ${totalMarks}` }, { key: "time_seconds", label: "Time", align: "right", render: row => formatSeconds(row.time_seconds) }]} empty="No leaderboard rows."/>}
      </Card>
      <Card title="Students who did not attempt">{notAttempted.length === 0 ? <EmptyState title="Everyone attempted" help="All students on the batch roster have an attempt."/> : <ResponsiveList rows={notAttempted} rowKey={row => row.student_id} primary="full_name" columns={[{ key: "full_name", label: "Student" }, { key: "phone", label: "Phone" }]} empty="Everyone attempted."/>}</Card>
      {rolePath === "admin" && <Card title="Attempts">{attemptRows.length === 0 ? <EmptyState title="No attempts to reset"/> : <ResponsiveList rows={attemptRows} rowKey={row => row.id} primary="full_name" columns={[{ key: "full_name", label: "Student" }, { key: "phone", label: "Phone" }, { key: "status", label: "Attempt status" }]} actions={row => <Button variant="danger" onClick={() => setResetTarget(row)}><RotateCcw size={18}/>Reset attempt</Button>}/>}</Card>}
      <Card title="Question statistics">{stats.length === 0 ? <EmptyState title="No question statistics" help="Statistics are available once answer data has been recorded."/> : <div className="space-y-3">{stats.map(stat => <div key={stat.question_id} className="rounded-lg border border-[var(--border)] p-3"><div className="flex flex-wrap items-start justify-between gap-3"><p className="min-w-0 flex-1 break-words font-medium">{stat.sort_order}. {stat.question}</p>{stat.accuracy_percent < 40 && <Badge tone="warning">Weak topic</Badge>}</div><div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[14px] text-[var(--text-secondary)]"><span>Accuracy: {stat.accuracy_percent}%</span><span>Answered: {stat.answered}</span><span>Correct: {stat.correct}</span><span>Average time: {Number(stat.avg_time_seconds).toFixed(1)}s</span></div></div>)}</div>}</Card>
    </>}
  </div>
  <Modal open={!!resetTarget} onOpenChange={open => { if (!open) setResetTarget(null); }} title="Reset this attempt?" description={`This permanently deletes ${resetTarget?.full_name ?? "the student's"} attempt and its score. The student may start over if the quiz is still available.`} footer={<><Button variant="secondary" onClick={() => setResetTarget(null)} disabled={resetting}>Cancel</Button><Button variant="danger" loading={resetting} onClick={() => void resetAttempt()}>Delete attempt</Button></>}>{null}</Modal>
  </main>;
}
