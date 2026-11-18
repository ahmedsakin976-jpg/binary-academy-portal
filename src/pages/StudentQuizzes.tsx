import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { 
  AlertCircle, Clock3, PlayCircle, CheckCircle, 
  XCircle, Timer, Calendar, ShieldAlert, Check, AlertTriangle 
} from "lucide-react";
import { Button, EmptyState, PageHeader, Skeleton } from "@/components/design-system";
import { useAuth } from "@/auth/AuthContext";
import { supabase } from "@/lib/supabase";

type Quiz = { id: string; title: string; description: string | null; opens_at: string; closes_at: string; per_question_seconds: number; full_marks_seconds: number; min_fraction: number; negative_marking: number | null; show_answers_after: string | null; status: string };
type Attempt = { id: string; quiz_id: string; status: "in_progress" | "submitted"; score: number; started_at: string; finished_at: string | null };

const dhakaDateTime = (value: string) => new Date(value).toLocaleString("en-US", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" });

export default function StudentQuizzes() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const targetQuizId = searchParams.get("quizId");
  const handledTarget = useRef<string | null>(null);
  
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
      setStarting(false); 
      setSelected(null); // Close modal on error
      return;
    }
    navigate(`/student/quizzes/play/${data.attempt_id}`);
  };

  const stateFor = (quiz: Quiz) => {
    const attempt = attempts.find(row => row.quiz_id === quiz.id);
    if (attempt?.status === "submitted") return { name: "Submitted", tone: "success", attempt };
    if (attempt?.status === "in_progress") return { name: "In progress", tone: "warning", attempt };
    if (now < new Date(quiz.opens_at).getTime()) return { name: "Upcoming", tone: "info", attempt: undefined };
    if (now <= new Date(quiz.closes_at).getTime() && quiz.status === "published") return { name: "Open", tone: "success", attempt: undefined };
    return { name: "Missed", tone: "neutral", attempt: undefined };
  };

  useEffect(() => {
    if (loading || error || !targetQuizId || handledTarget.current === targetQuizId) return;
    const quiz = quizzes.find(row => row.id === targetQuizId);
    handledTarget.current = targetQuizId;
    if (!quiz) return;
    const state = stateFor(quiz);
    if (state.name === "In progress" && state.attempt) navigate(`/student/quizzes/play/${state.attempt.id}`, { replace: true });
    else if (state.name === "Open") setSelected(quiz);
  }, [attempts, error, loading, navigate, now, quizzes, targetQuizId]);

  const countdown = (date: string) => {
    const remaining = Math.max(0, Math.ceil((new Date(date).getTime() - now) / 1000));
    const hours = Math.floor(remaining / 3600);
    const minutes = Math.floor((remaining % 3600) / 60);
    const seconds = remaining % 60;
    return `${hours}h ${minutes}m ${seconds}s`;
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 md:px-8 md:py-10 min-h-screen bg-slate-50/50 pb-24">
      <PageHeader title="Quizzes" subtitle={profile?.full_name ?? undefined}/>
      
      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-2xl bg-red-50 border border-red-100 p-4 text-sm font-medium text-red-600 shadow-sm">
          <AlertCircle size={18} className="shrink-0 mt-0.5"/>
          <span className="flex-1">{error}</span>
          <Button variant="ghost" onClick={() => void load()} className="text-red-700 hover:bg-red-100 -my-1 -mr-2">Retry</Button>
        </p>
      )}
      
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0,1,2,3].map(item => <Skeleton key={item} className="h-48 w-full rounded-[2rem]"/>)}
        </div>
      ) : quizzes.length === 0 ? (
        <EmptyState title="No quizzes available" help="Published quizzes for your batches will appear here."/>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:gap-6">
          {quizzes.map(quiz => { 
            const state = stateFor(quiz); 
            
            // Badge Styling Logic
            let badgeStyle = "bg-slate-100 text-slate-700";
            let BadgeIcon = CheckCircle;
            if (state.name === "Open") { badgeStyle = "bg-teal-100 text-teal-700"; BadgeIcon = PlayCircle; }
            if (state.name === "Upcoming") { badgeStyle = "bg-blue-100 text-blue-700"; BadgeIcon = Clock3; }
            if (state.name === "In progress") { badgeStyle = "bg-amber-100 text-amber-700"; BadgeIcon = Timer; }
            if (state.name === "Missed") { badgeStyle = "bg-red-50 text-red-500"; BadgeIcon = XCircle; }

            return (
              <article key={quiz.id} className="relative flex flex-col justify-between rounded-[2rem] bg-white p-5 sm:p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 hover:border-teal-200 hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
                <div>
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <h3 className="text-lg sm:text-xl font-black text-slate-900 leading-tight">{quiz.title}</h3>
                    <span className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] sm:text-xs font-bold uppercase tracking-wider shrink-0 ${badgeStyle}`}>
                      <BadgeIcon size={14} />
                      {state.name}
                    </span>
                  </div>
                  
                  {quiz.description && <p className="mb-4 text-sm text-slate-500 line-clamp-2">{quiz.description}</p>}
                  
                  <div className="space-y-2 mt-4 pt-4 border-t border-slate-50">
                    {state.name === "Upcoming" && (
                      <p className="flex items-center gap-2 text-xs font-semibold text-blue-500">
                        <Clock3 size={16} /> Opens in {countdown(quiz.opens_at)} <span className="hidden sm:inline font-normal text-slate-400">· {dhakaDateTime(quiz.opens_at)}</span>
                      </p>
                    )}
                    {state.name === "Open" && (
                      <p className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                        <Calendar size={16} className="text-slate-400" /> Closes {dhakaDateTime(quiz.closes_at)}
                      </p>
                    )}
                    {state.name === "Submitted" && (
                      <div className="flex items-center justify-between">
                         <p className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                           <CheckCircle size={16} className="text-emerald-500" /> Completed
                         </p>
                         <p className="text-sm font-black text-slate-900">Score: {state.attempt?.score ?? "—"}</p>
                      </div>
                    )}
                    {state.name === "Missed" && (
                      <p className="flex items-center gap-2 text-xs font-semibold text-red-400">
                        <XCircle size={16} /> Quiz closed on {dhakaDateTime(quiz.closes_at)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-50 flex items-center justify-end">
                  {state.name === "Open" && (
                    <button onClick={() => setSelected(quiz)} className="w-full sm:w-auto flex items-center justify-center gap-2 bg-teal-500 hover:bg-teal-600 text-white px-6 py-2.5 rounded-xl font-bold transition-colors shadow-md shadow-teal-500/20">
                      Start Mission <PlayCircle size={18} />
                    </button>
                  )}
                  {state.name === "In progress" && (
                    <button onClick={() => navigate(`/student/quizzes/play/${state.attempt?.id}`)} className="w-full sm:w-auto flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-600 text-white px-6 py-2.5 rounded-xl font-bold transition-colors shadow-md shadow-amber-500/20">
                      Resume <Timer size={18} />
                    </button>
                  )}
                  {state.name === "Submitted" && (
                    <button onClick={() => navigate(`/student/quizzes/result/${quiz.id}`)} className="w-full sm:w-auto flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-6 py-2.5 rounded-xl font-bold transition-colors">
                      View Result
                    </button>
                  )}
                </div>
              </article>
            ); 
          })}
        </div>
      )}

      {/* Premium Full-Screen Modal for "Before you start" */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white rounded-[2rem] p-6 sm:p-8 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            
            <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-red-500 shadow-inner">
              <ShieldAlert size={32} />
            </div>
            
            <h2 className="text-center text-xl sm:text-2xl font-black text-slate-900 mb-2">Before you start</h2>
            <p className="text-center text-sm font-bold text-teal-600 mb-6">{selected.title}</p>
            
            <div className="space-y-4 mb-8 bg-slate-50 p-5 rounded-2xl border border-slate-100">
              <div className="flex items-start gap-3">
                <Check className="text-emerald-500 shrink-0 mt-0.5" size={18} />
                <p className="text-sm font-medium text-slate-600">
                  <span className="font-bold text-slate-900">{selected.per_question_seconds}s</span> per question. Answer within <span className="font-bold text-slate-900">{selected.full_marks_seconds}s</span> for full marks.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <Check className="text-emerald-500 shrink-0 mt-0.5" size={18} />
                <p className="text-sm font-medium text-slate-600">You have exactly <span className="font-bold text-slate-900">one attempt</span>.</p>
              </div>
              <div className="flex items-start gap-3">
                <Timer className="text-amber-500 shrink-0 mt-0.5" size={18} />
                <p className="text-sm font-medium text-slate-600">The timer keeps running on the server even if you leave or refresh.</p>
              </div>
              <div className="flex items-start gap-3">
                <AlertTriangle className="text-red-500 shrink-0 mt-0.5" size={18} />
                <p className="text-sm font-medium text-slate-600">Leaving the quiz screen is recorded and reviewed by your teacher.</p>
              </div>
              <p className="border-t border-slate-200 pt-4 text-sm font-semibold text-slate-700">Copying and printing are disabled, your student code appears faintly on the screen, and leaving the quiz screen is recorded.</p>
            </div>
            
            <div className="flex flex-col gap-3">
              <button 
                onClick={() => void startQuiz()} 
                disabled={starting}
                className="w-full flex items-center justify-center gap-2 bg-teal-500 hover:bg-teal-600 disabled:bg-teal-300 text-white px-6 py-4 rounded-xl text-lg font-black transition-all shadow-lg shadow-teal-500/30"
              >
                {starting ? "Starting..." : "I understand, Start Quiz"}
              </button>
              <button 
                onClick={() => setSelected(null)} 
                disabled={starting}
                className="w-full flex items-center justify-center px-6 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}