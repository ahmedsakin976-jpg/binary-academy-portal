import { useCallback, useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { AlertCircle, Clock, Zap } from "lucide-react";
import { Button, Skeleton } from "@/components/design-system";
import { QuizLockZone } from "@/components/quiz/QuizLockZone";
import { supabase } from "@/lib/supabase";

type Question = { id: string; question: string; option_a: string; option_b: string; option_c: string; option_d: string; marks: number };
type NextResponse = { done: true } | { done: false; index: number; total: number; seconds_left: number; question: Question };
const letters = ["a", "b", "c", "d"] as const;
type SavedAnswer = { quizId: string; questionId: string; selectedOption: string | null; sync_pending: boolean };
const answerStorageKey = (attemptId: string) => `quiz-answers:${attemptId}`;
const readSavedAnswers = (attemptId: string): SavedAnswer[] => {
  try {
    const value = JSON.parse(localStorage.getItem(answerStorageKey(attemptId)) ?? "[]");
    return Array.isArray(value) ? value.filter((item): item is SavedAnswer => item && typeof item.quizId === "string" && typeof item.questionId === "string" && (typeof item.selectedOption === "string" || item.selectedOption === null) && typeof item.sync_pending === "boolean") : [];
  } catch { return []; }
};
const saveAnswer = (attemptId: string, answer: SavedAnswer) => {
  const answers = readSavedAnswers(attemptId).filter(item => item.questionId !== answer.questionId);
  localStorage.setItem(answerStorageKey(attemptId), JSON.stringify([...answers, answer]));
};
const markAnswerSynced = (attemptId: string, questionId: string) => {
  const answers = readSavedAnswers(attemptId).map(item => item.questionId === questionId ? { ...item, sync_pending: false } : item);
  localStorage.setItem(answerStorageKey(attemptId), JSON.stringify(answers));
};
const wait = (ms: number) => new Promise(resolve => window.setTimeout(resolve, ms));

export default function StudentQuizPlay() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const [quizId, setQuizId] = useState("");
  const [studentCode, setStudentCode] = useState("");
  const [current, setCurrent] = useState<Extract<NextResponse, { done: false }> | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  const answerSyncing = useRef(false);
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
    setSelectedChoice(null);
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

  useEffect(() => {
    let active = true;
    void supabase.rpc("student_home").then(({ data }) => {
      if (active && data) {
        const code = (data as { student: { code: string } }).student.code;
        setStudentCode(code);
        sessionStorage.setItem("active-student-code", code);
      }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => { if (attemptId && quizId) void loadNext(attemptId).catch(failure => { setError(failure instanceof Error ? failure.message : "Could not load the next question."); setLoading(false); }); }, [attemptId, quizId, loadNext]);

  useEffect(() => {
    if (!attemptId || !current) {
      setSelectedChoice(null);
      return;
    }
    const saved = readSavedAnswers(attemptId).find(answer => answer.questionId === current.question.id);
    setSelectedChoice(saved?.selectedOption ?? null);
    locked.current = false;
  }, [attemptId, current?.question.id]);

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
    if (!current || !attemptId || locked.current || answerSyncing.current) return;
    locked.current = true;
    answerSyncing.current = true;
    setSubmitting(true);
    setSelectedChoice(choice);
    setError("");
    saveAnswer(attemptId, { quizId, questionId: current.question.id, selectedOption: choice, sync_pending: true });

    try {
      const { error: submitError } = await supabase.rpc("quiz_submit_answer", { p_attempt_id: attemptId, p_question_id: current.question.id, p_selected: choice });
      if (submitError && !/question not open/i.test(submitError.message)) throw submitError;
      markAnswerSynced(attemptId, current.question.id);
      await loadNext(attemptId);
    } catch {
      locked.current = false;
      setSubmitting(false);
      setRetrying(false);
    } finally {
      answerSyncing.current = false;
      setSubmitting(false);
    }
  }, [attemptId, current, loadNext, quizId]);

  useEffect(() => {
    if (!attemptId || !quizId) return;
    let syncing = false;
    const flushPendingAnswers = async () => {
      if (syncing || answerSyncing.current || !navigator.onLine) return;
      syncing = true;
      answerSyncing.current = true;
      try {
        for (const answer of readSavedAnswers(attemptId).filter(item => item.sync_pending)) {
          try {
            const { error: submitError } = await supabase.rpc("quiz_submit_answer", { p_attempt_id: attemptId, p_question_id: answer.questionId, p_selected: answer.selectedOption });
            if (submitError && !/question not open/i.test(submitError.message)) break;
            markAnswerSynced(attemptId, answer.questionId);
            if (current?.question.id === answer.questionId) {
              locked.current = true;
              await loadNext(attemptId);
              break;
            }
          } catch {
            break;
          }
        }
      } finally {
        syncing = false;
        answerSyncing.current = false;
      }
    };
    window.addEventListener("online", flushPendingAnswers);
    void flushPendingAnswers();
    return () => window.removeEventListener("online", flushPendingAnswers);
  }, [attemptId, quizId, current?.question.id, loadNext]);

  useEffect(() => { if (remaining === 0 && current && selectedChoice === null && !loading && !submitting && !locked.current) void submitAnswer(null); }, [remaining, current, selectedChoice, loading, submitting, submitAnswer]);

  if (!attemptId) return <Navigate to="/student/quizzes" replace/>;
  
  if (loading) return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
       <div className="w-full max-w-2xl space-y-8">
         <Skeleton className="mx-auto h-12 w-32 rounded-full"/>
         <Skeleton className="h-64 w-full rounded-[2.5rem]"/>
       </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col items-center bg-slate-50 px-4 py-8 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100 sm:px-8 sm:py-10">
      
      {error && <div role="alert" className="w-full max-w-2xl flex items-center justify-between mb-6 rounded-2xl bg-red-500/20 border border-red-500/50 p-4 text-sm font-bold text-red-200 backdrop-blur-md shadow-[0_0_20px_rgba(239,68,68,0.2)]"><span className="flex items-center gap-2"><AlertCircle size={20}/>{error}</span><Button variant="ghost" onClick={() => void loadNext(attemptId)} className="hover:bg-red-500/30 text-white">Retry</Button></div>}
      
      {current && (
        <QuizLockZone enabled={!!current} studentCode={studentCode}>
          <div className="w-full max-w-3xl">
          
          {/* Top HUD: Timer & Progress */}
          <header className="relative mb-8 flex flex-col items-center">
            <div className="mb-5 flex w-full items-center justify-between gap-3">
              <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 shadow-sm dark:border-white/10 dark:bg-slate-900">
                 <Zap size={16} className="text-indigo-500 dark:text-indigo-400"/>
                 <span className="text-sm font-black uppercase tracking-widest text-slate-700 dark:text-slate-300">Question {current.index} <span className="opacity-50">/ {current.total}</span></span>
              </div>
              
              {retrying && <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-1.5 text-xs font-bold text-amber-600 dark:text-amber-400">Reconnecting...</span>}
            </div>

            <div className="mb-5 flex w-full items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10" role="progressbar" aria-label="Quiz progress" aria-valuemin={0} aria-valuemax={current.total} aria-valuenow={current.index}>
                <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-[width] duration-500" style={{ width: `${Math.max(0, Math.min(100, current.index / current.total * 100))}%` }}/>
              </div>
              <span className="shrink-0 text-xs font-bold tabular-nums text-slate-500 dark:text-slate-400">{current.index} / {current.total}</span>
            </div>

            {/* Countdown Timer */}
            <div className={`flex items-center justify-center transition-all duration-300 ${remaining <= 5 ? "scale-110 animate-pulse text-rose-500" : remaining <= 10 ? "text-amber-500 dark:text-amber-400" : "text-rose-500"}`}>
               <Clock size={27} className="mr-2" strokeWidth={2.5}/>
               <span className="text-4xl font-black tabular-nums tracking-tight sm:text-5xl">{remaining}<span className="ml-1 text-base font-bold">sec</span></span>
            </div>
          </header>

          {/* Floating Question Card */}
          <article key={current.question.id} className="relative overflow-hidden rounded-[2.5rem] border border-slate-100 bg-white p-6 shadow-xl animate-in fade-in slide-in-from-right-4 duration-300 dark:border-white/10 dark:bg-slate-900 sm:p-10">
            
            <div className="pointer-events-none absolute -right-24 -top-24 h-56 w-56 rounded-full bg-indigo-500/10 blur-[90px] dark:bg-indigo-500/15"/>

            <h1 className="relative z-10 mb-8 text-2xl font-black leading-tight text-slate-900 dark:text-white sm:text-3xl">
              {current.question.question}
            </h1>
            
            <div className="space-y-4 relative z-10">
              {letters.map(letter => {
                const isSelected = selectedChoice === letter;
                const isSubmitting = submitting || locked.current;
                
                const buttonTheme = isSelected
                  ? "border-blue-500 bg-blue-50 text-slate-900 dark:border-indigo-500 dark:bg-indigo-500/20 dark:text-white"
                  : isSubmitting
                    ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400 opacity-60 dark:border-white/5 dark:bg-white/5 dark:text-slate-500"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:border-indigo-500/50";

                const letterBoxTheme = isSelected
                  ? "bg-blue-500 text-white dark:bg-indigo-500"
                  : isSubmitting
                    ? "bg-slate-100 text-slate-400 dark:bg-white/5 dark:text-slate-500"
                    : "bg-slate-100 text-slate-500 group-hover:bg-blue-500 group-hover:text-white dark:bg-white/10 dark:text-slate-400 dark:group-hover:bg-indigo-500 dark:group-hover:text-white";

                return (
                  <button 
                    key={letter} 
                    disabled={isSubmitting} 
                    onClick={() => void submitAnswer(letter)} 
                    className={`group flex min-h-16 w-full items-center gap-4 rounded-2xl border-2 p-4 text-left text-base font-bold transition-all active:scale-[0.98] sm:text-lg ${buttonTheme}`}
                  >
                    <span className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center font-black text-sm uppercase transition-colors duration-300 ${letterBoxTheme}`}>
                      {letter}
                    </span>
                    <span className="flex-1 leading-snug break-words">
                      {current.question[`option_${letter}` as "option_a" | "option_b" | "option_c" | "option_d"]}
                    </span>
                  </button>
                );
              })}
            </div>

          </article>
          </div>
        </QuizLockZone>
      )}
    </div>
  );
}