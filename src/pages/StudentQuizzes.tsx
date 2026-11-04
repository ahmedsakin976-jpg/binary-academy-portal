import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, Clock3 } from "lucide-react";
import { Badge, Button, Card, EmptyState, PageHeader, Skeleton } from "@/components/design-system";
import { useAuth } from "@/auth/AuthContext";
import { supabase } from "@/lib/supabase";

type Quiz = { id: string; title: string; description: string | null; opens_at: string; closes_at: string; per_question_seconds: number; full_marks_seconds: number; min_fraction: number; negative_marking: number | null; show_answers_after: string | null; status: string };
type Attempt = { id: string; quiz_id: string; status: "in_progress" | "submitted"; score: number; started_at: string; finished_at: string | null };
const dhakaDateTime = (value: string) => new Date(value).toLocaleString("en-US", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" });

export default function StudentQuizzes() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Quiz | null>(null);
  const [starting, setStarting] = useState(false);
  const [now, setNow] = useState(Date.now());

  const load = async () => {
    setLoading(true); setError("");
    const [quizResult, attemptResult] = await Promise.all([
      supabase.from("quizzes").select("id, title, description, opens_at, closes_at, per_question_seconds, full_marks_seconds, min_fraction, negative_marking, show_answers_after, status").in("status", ["published", "closed"]).order("opens_at"),
      supabase.from("quiz_attempts").select("id, quiz_id, status, score, started_at, finished_at"),
    ]);
    if (quizResult.error || attemptResult.error) setError(quizResult.error?.message ?? attemptResult.error?.message ?? "Could not load quizzes.");
    else { setQuizzes((quizResult.data ?? []) as Quiz[]); setAttempts((attemptResult.data ?? []) as Attempt[]); }
    setLoading(false);
  };
  useEffect(() => { void load(); }, []);
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(id); }, []);

  const startQuiz = async () => {
    if (!selected) return;
    setStarting(true); setError("");
    const { data, error: startError } = await supabase.rpc("quiz_start", { p_quiz_id: selected.id });
    if (startError || !data?.attempt_id) {
      const message = startError?.message ?? "Could not start this quiz.";
      setError(/not open|not opened/i.test(message) ? "Quiz has not opened yet" : /closed/i.test(message) ? "Quiz is closed" : message);
      setStarting(false); return;
    }
    navigate(`/student/quizzes/play/${data.attempt_id}`);
  };

  const stateFor = (quiz: Quiz) => {
    const attempt = attempts.find(row => row.quiz_id === quiz.id);
    if (attempt?.status === "submitted") return { name: "Submitted", tone: "success" as const, attempt };
    if (attempt?.status === "in_progress") return { name: "In progress", tone: "warning" as const, attempt };
    if (now < new Date(quiz.opens_at).getTime()) return { name: "Upcoming", tone: "info" as const, attempt: undefined };
    if (now <= new Date(quiz.closes_at).getTime() && quiz.status === "published") return { name: "Open", tone: "success" as const, attempt: undefined };
    return { name: "Missed", tone: "neutral" as const, attempt: undefined };
  };
  const countdown = (date: string) => { const remaining = Math.max(0, Math.ceil((new Date(date).getTime() - now) / 1000)); const hours = Math.floor(remaining / 3600); const minutes = Math.floor((remaining % 3600) / 60); const seconds = remaining % 60; return `${hours}h ${minutes}m ${seconds}s`; };

  return <div className="mx-auto max-w-5xl space-y-5 px-4 py-5 md:px-6 md:py-8"><PageHeader title="Quizzes" subtitle={profile?.full_name ?? undefined}/>
    {error && <p role="alert" className="flex items-start gap-2 rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]"><AlertCircle size={18}/>{error}<Button variant="ghost" onClick={() => void load()}>Retry</Button></p>}
    {loading ? <div className="space-y-3">{[0,1,2].map(item => <Skeleton key={item} className="h-32 w-full"/>)}</div> : quizzes.length === 0 ? <EmptyState title="No quizzes available" help="Published quizzes for your batches will appear here."/> : <div className="grid gap-3 md:grid-cols-2">{quizzes.map(quiz => { const state = stateFor(quiz); return <Card key={quiz.id} title={quiz.title} action={<Badge tone={state.tone}>{state.name}</Badge>}>
      {quiz.description && <p className="mb-3 text-[14px] text-[var(--text-secondary)]">{quiz.description}</p>}
      {state.name === "Upcoming" && <p className="mb-3 flex items-center gap-2 text-[14px] text-[var(--text-secondary)]"><Clock3 size={18}/>Opens in {countdown(quiz.opens_at)} · {dhakaDateTime(quiz.opens_at)}</p>}
      {state.name === "Open" && <p className="mb-3 text-[14px] text-[var(--text-secondary)]">Closes {dhakaDateTime(quiz.closes_at)}</p>}
      {state.name === "Submitted" && <p className="mb-3 text-[14px] text-[var(--text-secondary)]">Score: {state.attempt?.score ?? "—"}</p>}
      {state.name === "Open" && <Button onClick={() => setSelected(quiz)}>Start</Button>}
      {state.name === "In progress" && <Button onClick={() => navigate(`/student/quizzes/play/${state.attempt?.id}`)}>Resume</Button>}
      {state.name === "Submitted" && <Button variant="secondary" onClick={() => navigate(`/student/quizzes/result/${quiz.id}`)}>View result</Button>}
      {state.name === "Missed" && <p className="text-[14px] text-[var(--text-muted)]">Quiz closed</p>}
    </Card>; })}</div>}
    {selected && <Card title={`Before you start: ${selected.title}`}><div className="space-y-3 text-[14px] text-[var(--text-secondary)]"><p>Each question has {selected.per_question_seconds} seconds. Answer within {selected.full_marks_seconds} seconds for full marks; marks decrease to {Math.round(selected.min_fraction * 100)}% by {selected.per_question_seconds} seconds, then the question locks.</p><p>One attempt only.</p><p>The timer keeps running on our server even if you leave or refresh.</p><p>Leaving the quiz screen is recorded and reviewed by your teacher.</p><p>Closes {dhakaDateTime(selected.closes_at)}</p><div className="flex gap-2"><Button loading={starting} onClick={() => void startQuiz()}>Start quiz</Button><Button variant="secondary" disabled={starting} onClick={() => setSelected(null)}>Cancel</Button></div></div></Card>}
  </div>;
}
