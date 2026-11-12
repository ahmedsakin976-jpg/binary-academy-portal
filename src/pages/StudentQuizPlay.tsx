import { useCallback, useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { AlertCircle, Clock, Zap } from "lucide-react";
import { Button, Skeleton } from "@/components/design-system";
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
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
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
    setSelectedChoice(null); // Reset selection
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
    locked.current = true; 
    setSubmitting(true); 
    setSelectedChoice(choice);
    setError("");
    
    try {
      await retry(async () => {
        const { error: submitError } = await supabase.rpc("quiz_submit_answer", { p_attempt_id: attemptId, p_question_id: current.question.id, p_selected: choice });
        if (submitError && !/question not open/i.test(submitError.message)) throw submitError;
      });
      await loadNext(attemptId);
    } catch (failure) {
      locked.current = false;
      setSelectedChoice(null);
      setError(failure instanceof Error ? failure.message : "Could not submit your answer.");
    } finally { setRetrying(false); setSubmitting(false); }
  }, [attemptId, current, loadNext, retry]);

  useEffect(() => { if (remaining === 0 && current && !loading && !submitting && !locked.current) void submitAnswer(null); }, [remaining, current, loading, submitting, submitAnswer]);

  if (!attemptId) return <Navigate to="/student/quizzes" replace/>;
  
  if (loading) return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
       <div className="w-full max-w-2xl space-y-8">
         <Skeleton className="h-12 w-32 mx-auto rounded-full bg-slate-800"/>
         <Skeleton className="h-64 w-full rounded-[2.5rem] bg-slate-800"/>
       </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-950 to-indigo-950 text-slate-100 flex flex-col items-center py-10 px-4 sm:px-8">
      
      {error && <div role="alert" className="w-full max-w-2xl flex items-center justify-between mb-6 rounded-2xl bg-red-500/20 border border-red-500/50 p-4 text-sm font-bold text-red-200 backdrop-blur-md shadow-[0_0_20px_rgba(239,68,68,0.2)]"><span className="flex items-center gap-2"><AlertCircle size={20}/>{error}</span><Button variant="ghost" onClick={() => void loadNext(attemptId)} className="hover:bg-red-500/30 text-white">Retry</Button></div>}
      
      {current && (
        <div className="w-full max-w-2xl w-full">
          
          {/* Top HUD: Timer & Progress */}
          <header className="flex flex-col items-center mb-8 relative">
            <div className="flex items-center justify-between w-full mb-6">
              <div className="flex items-center gap-2 px-4 py-2 bg-white/10 rounded-full border border-white/10 backdrop-blur-md shadow-sm">
                 <Zap size={16} className="text-indigo-400"/>
                 <span className="text-sm font-black tracking-widest uppercase text-slate-300">Q {current.index} <span className="opacity-50">/ {current.total}</span></span>
              </div>
              
              {retrying && <span className="text-xs font-bold text-amber-400 animate-pulse bg-amber-400/10 px-3 py-1.5 rounded-full border border-amber-400/20">Reconnecting...</span>}
            </div>

            {/* Massive Gamified Timer */}
            <div className={`flex items-center justify-center transition-all duration-300 ${remaining <= 5 ? 'text-red-500 scale-110 drop-shadow-[0_0_20px_rgba(239,68,68,0.6)] animate-pulse' : remaining <= 10 ? 'text-amber-400 drop-shadow-[0_0_15px_rgba(251,191,36,0.4)]' : 'text-emerald-400 drop-shadow-[0_0_15px_rgba(52,211,153,0.4)]'}`}>
               <Clock size={36} className="mr-3" strokeWidth={3}/>
               <span className="text-6xl sm:text-7xl font-black tabular-nums tracking-tighter leading-none">{remaining}</span>
            </div>
            
            {/* Neon Progress Bar */}
            <div className="absolute -bottom-8 w-full max-w-md h-1.5 bg-white/5 rounded-full overflow-hidden shadow-inner">
              <div className="h-full bg-indigo-500 rounded-full shadow-[0_0_15px_rgba(99,102,241,0.8)] transition-all duration-500" style={{ width: `${(current.index / current.total) * 100}%` }}/>
            </div>
          </header>

          {/* Floating Question Card */}
          <article className="mt-14 bg-white/5 backdrop-blur-xl border border-white/10 p-6 sm:p-10 rounded-[2.5rem] shadow-2xl shadow-indigo-500/5 relative overflow-hidden animate-in zoom-in-95 duration-300">
            
            {/* Background Glow */}
            <div className="absolute -top-32 -right-32 w-64 h-64 bg-indigo-500/20 rounded-full blur-[100px] pointer-events-none" />

            <h1 className="text-2xl sm:text-3xl font-black text-white leading-tight mb-8 relative z-10 drop-shadow-sm">
              {current.question.question}
            </h1>
            
            <div className="space-y-4 relative z-10">
              {letters.map(letter => {
                const isSelected = selectedChoice === letter;
                const isSubmitting = submitting || locked.current;
                
                // Style logic for the locked/submitting state vs normal state
                const buttonTheme = isSelected 
                  ? "bg-indigo-600/30 border-indigo-400 shadow-[0_0_20px_rgba(99,102,241,0.3)] scale-[0.99] text-white" 
                  : isSubmitting 
                    ? "bg-white/5 border-white/5 opacity-40 cursor-not-allowed text-slate-400" 
                    : "bg-white/5 border-white/10 hover:border-indigo-400 hover:bg-white/10 text-slate-200 hover:text-white active:scale-[0.98]";
                
                const letterBoxTheme = isSelected
                  ? "bg-indigo-500 text-white"
                  : isSubmitting
                    ? "bg-white/5 text-slate-500"
                    : "bg-white/10 text-slate-400 group-hover:bg-indigo-500 group-hover:text-white shadow-inner";

                return (
                  <button 
                    key={letter} 
                    disabled={isSubmitting} 
                    onClick={() => void submitAnswer(letter)} 
                    className={`group w-full min-h-16 flex items-center gap-4 px-4 py-3 sm:px-6 sm:py-4 rounded-2xl border transition-all duration-300 font-bold text-base sm:text-lg text-left ${buttonTheme}`}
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
      )}
    </div>
  );
}