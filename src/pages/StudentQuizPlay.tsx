import { useCallback, useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { AlertCircle, Clock3 } from "lucide-react";
import { Button, Card, Skeleton } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type Question = { id: string; question: string; option_a: string; option_b: string; option_c: string; option_d: string; marks: number };
type NextResponse = { done: true } | { done: false; index: number; total: number; seconds_left: number; question: Question };
const letters = ["a", "b", "c", "d"] as const;
const wait = (ms: number) => new Promise(resolve => window.setTimeout(resolve, ms));

export default function StudentQuizPlay() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const [quizId, setQuizId] = useState("");
  const [current, setCurrent] = useState<Extract<NextResponse, { done: false }> | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  const hiddenAt = useRef<number | null>(null);

  const retry = useCallback(async <T,>(operation: () => Promise<T>): Promise<T> => {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try { return await operation(); }
      catch (caught) {
        lastError = caught;
        if (attempt < 2) { setRetrying(true); await wait(700); }
      }
    }
    setRetrying(false);
    throw lastError;
  }, []);

  const loadNext = useCallback(async (id: string) => {
    setError("");
    const result = await retry(async () => {
      const { data, error: rpcError } = await supabase.rpc("quiz_next_question", { p_attempt_id: id });
      if (rpcError) throw rpcError;
      return data as NextResponse;
    });
    setRetrying(false);
    if (result.done === true) { if (quizId) navigate(`/student/quizzes/result/${quizId}`, { replace: true }); return; }
    locked.current = false;
    setCurrent(result);
    setRemaining(result.seconds_left);
    setLoading(false);
  }, [navigate, quizId, retry]);

  useEffect(() => {
    if (!attemptId) return;
    let mounted = true;
    const initialize = async () => {
      const { data, error: attemptError } = await supabase.from("quiz_attempts").select("quiz_id").eq("id", attemptId).single();
      if (!mounted) return;
      if (attemptError || !data) { setError(attemptError?.message ?? "Attempt not found."); setLoading(false); return; }
      setQuizId(data.quiz_id);
    };
    void initialize();
    return () => { mounted = false; };
  }, [attemptId]);

  useEffect(() => { if (attemptId && quizId) void loadNext(attemptId).catch(failure => { setError(failure instanceof Error ? failure.message : "Could not load the next question."); setLoading(false); }); }, [attemptId, quizId, loadNext]);
  useEffect(() => {
    if (!current || loading) return;
    const timer = window.setInterval(() => setRemaining(value => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [current, loading]);

  useEffect(() => {
    if (!current || !attemptId) return;
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt.current = Date.now();
      } else if (hiddenAt.current !== null) {
        const secondsAway = Math.floor((Date.now() - hiddenAt.current) / 1000);
        hiddenAt.current = null;
        if (secondsAway >= 1) {
          void supabase.rpc("quiz_log_activity", { p_attempt_id: attemptId, p_question_id: current.question.id, p_seconds: secondsAway }).then(() => undefined, () => undefined);
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [attemptId, current?.question.id]);

  const submitAnswer = useCallback(async (choice: string | null) => {
    if (!current || !attemptId || locked.current) return;
    locked.current = true; setSubmitting(true); setError("");
    try {
      await retry(async () => {
        const { error: submitError } = await supabase.rpc("quiz_submit_answer", { p_attempt_id: attemptId, p_question_id: current.question.id, p_selected: choice });
        if (submitError && !/question not open/i.test(submitError.message)) throw submitError;
      });
      await loadNext(attemptId);
    } catch (failure) {
      locked.current = false;
      setError(failure instanceof Error ? failure.message : "Could not submit your answer.");
    } finally { setRetrying(false); setSubmitting(false); }
  }, [attemptId, current, loadNext, retry]);

  useEffect(() => { if (remaining === 0 && current && !loading && !submitting && !locked.current) void submitAnswer(null); }, [remaining, current, loading, submitting, submitAnswer]);
  if (!attemptId) return <Navigate to="/student/quizzes" replace/>;
  if (loading) return <div className="mx-auto max-w-2xl space-y-4 px-4 py-8"><Skeleton className="h-12 w-full"/><Skeleton className="h-64 w-full"/></div>;
  return <div className="mx-auto max-w-2xl space-y-4 px-4 py-8">
    {error && <p role="alert" className="flex items-start gap-2 rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]"><AlertCircle size={18}/>{error}<Button variant="ghost" onClick={() => void loadNext(attemptId)}>Retry</Button></p>}
    {retrying && <p role="status" className="text-[14px] text-[var(--text-secondary)]">Connection problem, retrying...</p>}
    {current && <Card>
      <div className="mb-5 flex items-center justify-between gap-3"><p className="font-semibold">{current.index} / {current.total}</p><p className={`flex items-center gap-2 text-[20px] font-bold tabular-nums ${remaining <= 5 ? "text-[var(--status-danger-text)]" : "text-[var(--text-primary)]"}`}><Clock3 size={20}/>{remaining}s</p></div>
      <div role="progressbar" aria-valuenow={current.index} aria-valuemin={0} aria-valuemax={current.total} className="mb-6 h-2 overflow-hidden rounded-full bg-[var(--surface-subtle)]"><div className="h-full bg-[var(--accent-600)]" style={{ width: `${(current.index / current.total) * 100}%` }}/></div>
      <h1 className="mb-6 text-[20px] font-semibold text-[var(--text-primary)]">{current.question.question}</h1>
      <div className="space-y-3">{letters.map(letter => <Button key={letter} variant="secondary" disabled={submitting} onClick={() => void submitAnswer(letter)} className="min-h-14 w-full justify-start whitespace-normal text-left">{letter.toUpperCase()}. {current.question[`option_${letter}` as "option_a" | "option_b" | "option_c" | "option_d"]}</Button>)}</div>
      {submitting && <p className="mt-4 text-[14px] text-[var(--text-secondary)]">Saving answer…</p>}
    </Card>}
  </div>;
}
