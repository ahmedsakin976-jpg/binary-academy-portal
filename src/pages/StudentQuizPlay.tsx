import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { AlertCircle, Clock, LoaderCircle, Star, Zap } from "lucide-react";
import { Button, Modal, Skeleton } from "@/components/design-system";
import { QuizLockZone } from "@/components/quiz/QuizLockZone";
import { supabase } from "@/lib/supabase";
import "@/components/quiz/quiz-player.css";

type Question = { id: string; question: string; option_a: string; option_b: string; option_c: string; option_d: string; seconds: number; is_bonus: boolean; marks: number };
type NextResponse = { done: true } | { done: false; index: number; total: number; seconds_left: number; question: Question };
const letters = ["a", "b", "c", "d"] as const;
const wait = (ms: number) => new Promise(resolve => window.setTimeout(resolve, ms));

const QuizTimer = memo(function QuizTimer({ deadline, secondsAllowed, isBonus }: { deadline: number; secondsAllowed: number; isBonus: boolean }) {
  const timeRef = useRef<HTMLSpanElement>(null);
  const [seconds, setSeconds] = useState(secondsAllowed);
  const [remaining, setRemaining] = useState(secondsAllowed);
  useEffect(() => {
    let frame = 0;
    let lastUpdate = 0;
    const tick = (now: number) => {
      if (now - lastUpdate >= 100) {
        const left = Math.max(0, (deadline - performance.now()) / 1000);
        const shown = Math.ceil(left);
        if (timeRef.current) timeRef.current.textContent = String(shown);
        setRemaining(previous => Math.abs(previous - left) > 0.08 ? left : previous);
        setSeconds(previous => previous === shown ? previous : shown);
        lastUpdate = now;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [deadline]);
  return <div className="flex min-w-[150px] flex-col gap-1" aria-label={`${seconds} seconds remaining`}>
    <div className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 tabular-nums ${seconds <= 5 ? "border-[var(--border-strong)] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)] quiz-timer-critical" : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]"}`}>
      <Clock size={18} aria-hidden="true"/><span ref={timeRef} className="min-w-[2ch] text-center text-xl font-bold">{seconds}</span><span className="text-xs font-medium">sec</span>
    </div>
    <div className={`h-1.5 overflow-hidden rounded-full ${isBonus ? "bg-[#FDE68A]" : "bg-[var(--student-track)]"}`} role="progressbar" aria-label="Question time remaining" aria-valuemin={0} aria-valuemax={secondsAllowed} aria-valuenow={Math.ceil(remaining)}><div className={`h-full rounded-full transition-[width] duration-200 ease-out ${isBonus ? "bg-[#D97706]" : "bg-[var(--student-teal-700)]"}`} style={{ width: `${Math.max(0, Math.min(1, remaining / secondsAllowed)) * 100}%` }}/></div>
  </div>;
});

export default function StudentQuizPlay() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const [quizId, setQuizId] = useState("");
  const [studentCode, setStudentCode] = useState("");
  const [current, setCurrent] = useState<Extract<NextResponse, { done: false }> | null>(null);
  const [deadline, setDeadline] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState("");
  const [online, setOnline] = useState(() => navigator.onLine);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [finished, setFinished] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const locked = useRef(false);
  const answerSyncing = useRef(false);
  const hiddenAt = useRef<number | null>(null);
  const selectedRef = useRef<string | null>(null);
  const submittedRef = useRef(false);
  const deadlineRef = useRef(0);
  const lastAnnouncement = useRef(0);
  const lastBonusHaptic = useRef<string | null>(null);
  const resultModule = useCallback(() => import("@/pages/StudentQuizResult"), []);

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
    let requestSentAt = performance.now();
    const result = await retry(async () => {
      requestSentAt = performance.now();
      const { data, error: rpcError } = await supabase.rpc("quiz_next_question", { p_attempt_id: id });
      if (rpcError) throw rpcError;
      const receivedAt = performance.now();
      return { result: data as NextResponse, receivedAt, requestSentAt };
    });
    setRetrying(false);
    if (result.result.done === true) { if (quizId) navigate(`/student/quizzes/result/${quizId}`, { replace: true }); return; }
    const next = result.result;
    const hadQuestion = deadlineRef.current > 0;
    const nextDeadline = result.receivedAt + next.seconds_left * 1000 - (result.receivedAt - result.requestSentAt) / 2;
    deadlineRef.current = nextDeadline;
    setDeadline(nextDeadline);
    if (hadQuestion) { setTransitioning(true); await wait(120); }
    locked.current = false;
    selectedRef.current = null;
    submittedRef.current = false;
    setSelectedChoice(null);
    setCurrent(next);
    setTransitioning(false);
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

  useEffect(() => { if (attemptId && quizId) void loadNext(attemptId).catch(() => { setError("Connection problem"); setLoading(false); }); }, [attemptId, quizId, loadNext]);

  useEffect(() => {
    if (!current || loading) return;
    const interval = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((deadlineRef.current - performance.now()) / 1000));
      if ((left === 10 || left === 5) && lastAnnouncement.current !== left) {
        const announcement = document.getElementById("quiz-timer-announcement");
        if (announcement) announcement.textContent = `${left} seconds left`;
        lastAnnouncement.current = left;
      }
      if (left === 0 && selectedRef.current === null && !locked.current && !answerSyncing.current) void submitAnswerRef.current(null);
    }, 100);
    return () => window.clearInterval(interval);
  }, [current, loading]);

  useEffect(() => {
    lastAnnouncement.current = 0;
    const announcement = document.getElementById("quiz-timer-announcement");
    if (announcement) announcement.textContent = "";
  }, [current?.question.id]);

  useEffect(() => {
    if (!current?.question.is_bonus || lastBonusHaptic.current === current.question.id) return;
    lastBonusHaptic.current = current.question.id;
    try { if (typeof navigator.vibrate === "function") navigator.vibrate(30); } catch { /* Haptics are optional. */ }
  }, [current?.question.id, current?.question.is_bonus]);

  const submitAnswer = useCallback(async (choice: string | null) => {
    if (!current || !attemptId || locked.current || answerSyncing.current) return;
    locked.current = true;
    answerSyncing.current = true;
    submittedRef.current = true;
    selectedRef.current = choice;
    setSubmitting(true);
    setSelectedChoice(choice);
    setError("");
    if (current.index === current.total) { setFinished(true); void resultModule(); }
    let failed = false;
    try {
      await retry(async () => {
        const { error: submitError } = await supabase.rpc("quiz_submit_answer", { p_attempt_id: attemptId, p_question_id: current.question.id, p_selected: choice });
        if (submitError && !/question not open/i.test(submitError.message)) throw submitError;
      });
      await loadNext(attemptId);
    } catch {
      failed = true;
      setRetrying(false);
      setSubmitting(true);
      setError("Connection problem");
    } finally {
      answerSyncing.current = false;
      if (!failed) setSubmitting(false);
    }
  }, [attemptId, current, loadNext, resultModule, retry]);
  const submitAnswerRef = useRef(submitAnswer);
  useEffect(() => { submitAnswerRef.current = submitAnswer; }, [submitAnswer]);

  useEffect(() => {
    const onlineHandler = () => setOnline(true);
    const offlineHandler = () => setOnline(false);
    window.addEventListener("online", onlineHandler);
    window.addEventListener("offline", offlineHandler);
    return () => { window.removeEventListener("online", onlineHandler); window.removeEventListener("offline", offlineHandler); };
  }, []);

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

  useEffect(() => {
    if (!current || !attemptId) return;
    const wake = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> } };
    let lock: { release: () => Promise<void> } | null = null;
    const requestLock = async () => {
      if (!wake.wakeLock) return;
      try {
        if (lock) await lock.release();
        lock = await wake.wakeLock.request("screen");
      } catch { /* Unsupported or denied; continue quietly. */ }
    };
    const onVisible = () => { if (document.visibilityState === "visible") void requestLock(); };
    void requestLock();
    document.addEventListener("visibilitychange", onVisible);
    return () => { document.removeEventListener("visibilitychange", onVisible); if (lock) void lock.release().catch(() => undefined); };
  }, [attemptId, current?.question.id]);

  useEffect(() => {
    if (!current) return;
    const previous = document.documentElement.style.overscrollBehaviorY;
    document.documentElement.style.overscrollBehaviorY = "none";
    const pushGuard = () => window.history.pushState({ quizGuard: true }, "", window.location.href);
    pushGuard();
    const handlePop = () => { setLeaveOpen(true); pushGuard(); };
    window.addEventListener("popstate", handlePop);
    return () => { window.removeEventListener("popstate", handlePop); document.documentElement.style.overscrollBehaviorY = previous; };
  }, [attemptId, !!current]);

  const resyncAndRetry = async () => {
    if (!current || !attemptId || !submittedRef.current) return;
    setError("");
    try {
      const sentQuestionId = current.question.id;
      let requestSentAt = performance.now();
      const response = await retry(async () => {
        requestSentAt = performance.now();
        const { data, error: rpcError } = await supabase.rpc("quiz_next_question", { p_attempt_id: attemptId });
        if (rpcError) throw rpcError;
        return { data: data as NextResponse, receivedAt: performance.now(), requestSentAt };
      });
      if (response.data.done === true) { if (quizId) navigate(`/student/quizzes/result/${quizId}`, { replace: true }); return; }
      if (response.data.question.id !== sentQuestionId) {
        const nextDeadline = response.receivedAt + response.data.seconds_left * 1000 - (response.receivedAt - response.requestSentAt) / 2;
        deadlineRef.current = nextDeadline;
        setDeadline(nextDeadline);
        setTransitioning(true);
        await wait(120);
        setCurrent(response.data);
        setTransitioning(false);
        selectedRef.current = null;
        submittedRef.current = false;
        setSelectedChoice(null);
        locked.current = false;
        setSubmitting(false);
        return;
      }
      locked.current = false;
      answerSyncing.current = false;
      await submitAnswerRef.current(selectedRef.current);
    } catch {
      setError("Connection problem");
    }
  };

  const previousOnline = useRef(online);
  useEffect(() => {
    const reconnected = !previousOnline.current && online;
    previousOnline.current = online;
    if (!reconnected || !attemptId) return;
    if (current && submittedRef.current) void resyncAndRetry();
    else if (!current) {
      setError("");
      setLoading(true);
      void loadNext(attemptId).catch(() => { setError("Connection problem"); setLoading(false); });
    }
  }, [attemptId, current, loadNext, online]);

  if (!attemptId) return <Navigate to="/student/quizzes" replace/>;

  return <QuizLockZone enabled={!!current} studentCode={studentCode}><main className="student-theme quiz-player flex h-[100dvh] min-h-0 w-full flex-col overflow-hidden bg-[var(--student-page)] text-[var(--student-ink)] [touch-action:manipulation]" style={{ WebkitTextSizeAdjust: "100%" }}>
    <header className="z-10 shrink-0 border-b border-[var(--border)] bg-[var(--surface)] px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)]"><Zap size={16} className="shrink-0 text-[var(--accent-600)]"/><span>{current ? `Question ${current.index} of ${current.total}` : "Loading quiz"}</span></div>
          <div className="relative h-1.5 overflow-visible rounded-full bg-[var(--border)]" role="progressbar" aria-label="Quiz progress" aria-valuemin={0} aria-valuemax={current?.total ?? 0} aria-valuenow={current?.index ?? 0}><div className="h-full origin-left overflow-hidden rounded-full bg-[var(--border)]"><div className="h-full origin-left rounded-full bg-[var(--accent-600)] transition-transform duration-300" style={{ transform: `scaleX(${current ? Math.max(0, Math.min(1, current.index / current.total)) : 0})` }}/></div>{current?.question.is_bonus && <span aria-label="Current bonus question" className="absolute -top-1.5 -translate-x-1/2 text-[11px] leading-none text-[#D97706]" style={{ left: `${current.index / current.total * 100}%` }}>★</span>}</div>
        </div>
        {current && <div className="flex shrink-0 flex-col items-center gap-1"><QuizTimer key={current.question.id} deadline={deadline} secondsAllowed={current.question.seconds} isBonus={current.question.is_bonus}/><p className="text-[11px] font-medium text-[var(--student-muted)]">You have {current.question.seconds} seconds</p></div>}
      </div>
      <p id="quiz-timer-announcement" className="sr-only" aria-live="polite" aria-atomic="true"/>
    </header>
    {!online && <div className="shrink-0 bg-[var(--status-warning-bg)] px-3 py-2 text-center text-xs font-medium text-[var(--status-warning-text)]">You are offline. The timer keeps running on our server. Reconnecting...</div>}
    {error && <div role="alert" className="flex shrink-0 items-center justify-between gap-3 bg-[var(--status-danger-bg)] px-4 py-2 text-sm text-[var(--status-danger-text)]"><span className="flex items-center gap-2"><AlertCircle size={18}/>{error}</span><Button variant="secondary" onClick={() => { if (current && submittedRef.current) void resyncAndRetry(); else if (attemptId) { setLoading(true); void loadNext(attemptId).catch(() => { setError("Connection problem"); setLoading(false); }); } }}>Retry</Button></div>}
    {retrying && !error && <p className="shrink-0 px-4 py-1 text-center text-xs text-[var(--text-secondary)]">Reconnecting...</p>}
    <section className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto flex min-h-full w-full max-w-4xl items-center">
        {current && !transitioning ? <article key={current.question.id} aria-label={current.question.is_bonus ? `Bonus question, ${current.question.marks} marks` : undefined} className={`quiz-question-card relative w-full break-words rounded-2xl border bg-white p-4 opacity-100 animate-[quiz-enter_120ms_ease-out] motion-reduce:animate-none sm:p-5 ${current.question.is_bonus ? "bonus-question-card" : "border-[var(--border)]"}`}>
          {current.question.is_bonus && <div className="mb-2 flex"><span aria-label={`Bonus question, ${current.question.marks} marks`} className="inline-flex items-center gap-1.5 rounded-full bg-[#B45309] px-2.5 py-1 text-xs font-bold tracking-[0.12em] text-white"><Star aria-hidden="true" size={13} className="bonus-star" fill="currentColor"/>BONUS</span></div>}
          {current.question.is_bonus ? <div role="group" aria-label={`Bonus question, ${current.question.marks} marks`} className="mb-3 rounded-lg bg-[#FEF3C7] px-2.5 py-2 text-[#92400E]"><div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1"><p className="flex items-center gap-1.5 text-sm font-bold leading-5"><Star aria-hidden="true" size={15} className="bonus-star shrink-0" fill="currentColor"/>Bonus question · +{current.question.marks} marks</p><span className="rounded-full border border-[#D97706]/40 bg-white/60 px-2 py-0.5 text-[10px] font-bold leading-4">Worth {current.question.marks} marks</span></div><p className="mt-1 text-xs font-medium leading-4">Extra marks if you get it right. Take your time.</p><p lang="bn" className="text-[11px] leading-4">সঠিক হলে অতিরিক্ত নম্বর</p></div> : <div className="mb-2 flex items-center gap-2"><span className="text-sm font-semibold text-[var(--student-muted)]">Question {current.index}</span><span className="inline-flex min-h-7 items-center rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 text-xs font-semibold text-[var(--student-ink)]">{current.question.marks} marks</span></div>}
          {current.question.is_bonus && <p className="sr-only">Question {current.index}</p>}
          <h1 className="break-words text-lg font-semibold leading-[1.5] text-[var(--student-ink)] min-[640px]:text-xl">{current.question.question}</h1>
        </article> : <div className="w-full space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"><Skeleton className="h-5 w-4/5"/><Skeleton className="h-5 w-full"/><Skeleton className="h-5 w-2/3"/></div>}
      </div>
    </section>
    <footer className="z-10 max-h-[55dvh] shrink-0 overflow-y-auto overscroll-contain border-t border-[var(--border)] bg-[var(--surface)] px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 landscape:max-h-[45dvh] sm:px-6">
      {finished && <p className="mb-2 text-center text-sm font-semibold text-[var(--text-secondary)]">Finishing...</p>}
      <div className="mx-auto grid w-full max-w-4xl grid-cols-1 gap-3 min-[640px]:grid-cols-2 max-[767px]:landscape:grid-cols-2">
        {letters.map(letter => {
          const chosen = selectedChoice === letter;
          const disabled = !current || transitioning || submitting || locked.current || !!error;
          const option = current?.question[`option_${letter}` as "option_a" | "option_b" | "option_c" | "option_d"];
          return <button key={letter} type="button" disabled={disabled} onClick={() => { if ("vibrate" in navigator) navigator.vibrate(10); void submitAnswer(letter); }} className={`quiz-answer group flex min-h-14 w-full min-w-0 items-start gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-3 text-left text-base font-medium text-[var(--text-primary)] transition-[transform,border-color,background-color] duration-75 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70 ${chosen ? "border-[var(--accent-600)] bg-[var(--accent-50)]" : ""}`}>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--surface-subtle)] text-sm font-bold uppercase text-[var(--text-secondary)]">{letter}</span><span className="min-w-0 flex-1 break-words leading-6">{transitioning || !current ? <Skeleton className="h-6 w-full"/> : chosen && submitting ? <span className="inline-flex items-center gap-2"><LoaderCircle className="animate-spin" size={16}/>Sending...</span> : option ?? <span className="block h-6"/>}</span>
          </button>;
        })}
      </div>
    </footer>
    <Modal open={leaveOpen} onOpenChange={setLeaveOpen} title="Leave the quiz?" description="Your timer keeps running on our server." footer={<><Button variant="secondary" onClick={() => setLeaveOpen(false)}>Stay</Button><Button variant="primary" onClick={() => navigate("/student/quizzes")}>Leave</Button></>}>
      <p className="text-sm text-[var(--text-secondary)]">Your attempt will remain resumable.</p>
    </Modal>
  </main></QuizLockZone>;
}
