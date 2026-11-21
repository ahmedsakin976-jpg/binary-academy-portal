import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { AlertCircle, Pencil, Plus, Settings2, Calendar, Users, ListChecks, CheckCircle2, XCircle, ArrowLeft, BarChart3, AlertTriangle, ShieldCheck } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import QuizQuestionEditor from "@/components/QuizQuestionEditor";
import { Badge, Button, Checkbox, ConfirmDialog, EmptyState, Input, Modal, Select, Skeleton, Textarea, Toggle } from "@/components/design-system";
import { formatDhakaTimestamp } from "@/lib/dhakaDate";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

type Role = "admin" | "teacher";
type Status = "draft" | "published" | "closed";
type ShowAnswers = "never" | "after_close" | "immediately";
type Batch = { id: string; name: string };
type Quiz = { id: string; batch_id: string; title: string; description: string | null; opens_at: string; closes_at: string; per_question_seconds: number; full_marks_seconds: number; min_fraction: number; negative_marking: number; grace_seconds: number; shuffle_questions: boolean; questions_to_ask: number | null; shuffle_options: boolean; show_answers_after: ShowAnswers; status: Status };
type QuizRow = Quiz & { batchName: string; question_count: number; answer_count: number; attempt_count: number };
type QuizForm = { batch_id: string; title: string; description: string; opens_at: string; closes_at: string; per_question_seconds: string; full_marks_seconds: string; min_fraction_percent: string; negative_marking: string; grace_seconds: string; shuffle_questions: boolean; questions_to_ask: string; shuffle_options: boolean; show_answers_after: ShowAnswers };

const emptyForm: QuizForm = { batch_id: "", title: "", description: "", opens_at: "", closes_at: "", per_question_seconds: "30", full_marks_seconds: "10", min_fraction_percent: "50", negative_marking: "0", grace_seconds: "2", shuffle_questions: true, questions_to_ask: "", shuffle_options: true, show_answers_after: "after_close" };
const localFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function toDhakaInput(value: string) { const parts = Object.fromEntries(localFormat.formatToParts(new Date(value)).map(part => [part.type, part.value])); return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`; }
function toIsoDhaka(value: string) { return `${value}:00+06:00`; }
const statusTone = (status: Status) => status === "published" ? "emerald" : status === "closed" ? "slate" : "amber";
const statusLabel = (status: Status) => status === "draft" ? "Draft" : status === "published" ? "Published" : "Closed";

export default function StaffQuizzes() {
  const { user, profile, loading: authLoading } = useAuth();
  const rolePath = useLocation().pathname.startsWith("/admin") ? "admin" : "teacher";
  
  const [batches, setBatches] = useState<Batch[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [questionCounts, setQuestionCounts] = useState<Record<string, number>>({});
  const [untaggedCounts, setUntaggedCounts] = useState<Record<string, number>>({});
  const [answerCounts, setAnswerCounts] = useState<Record<string, number>>({});
  const [attemptCounts, setAttemptCounts] = useState<Record<string, number>>({});
  
  const [batchFilter, setBatchFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selected, setSelected] = useState<Quiz | null>(null);
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Quiz | null>(null);
  const [form, setForm] = useState<QuizForm>(emptyForm);
  const [confirmTarget, setConfirmTarget] = useState<{ quiz: Quiz; action: "publish" | "close" } | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    const [batchResult, quizResult, questionResult, attemptResult, keyResult] = await Promise.all([
      supabase.from("batches").select("id, name").order("name"),
      supabase.from("quizzes").select("id, batch_id, title, description, opens_at, closes_at, per_question_seconds, full_marks_seconds, min_fraction, negative_marking, grace_seconds, shuffle_questions, questions_to_ask, shuffle_options, show_answers_after, status").order("opens_at", { ascending: false }),
      supabase.from("quiz_questions").select("id, quiz_id, topic_id"),
      supabase.from("quiz_attempts").select("id, quiz_id"),
      supabase.from("quiz_answer_keys").select("question_id"),
    ]);
    
    const loadError = batchResult.error || quizResult.error || questionResult.error || attemptResult.error || keyResult.error;
    if (loadError) { setError(loadError.message); setLoading(false); return; }
    
    const batchRows = (batchResult.data ?? []) as Batch[];
    const quizRows = (quizResult.data ?? []) as Quiz[];
    const counts = (rows: { quiz_id: string }[]) => rows.reduce<Record<string, number>>((acc, row) => { acc[row.quiz_id] = (acc[row.quiz_id] ?? 0) + 1; return acc; }, {});
    const quizByQuestion = new Map((questionResult.data ?? []).map(row => [row.id, row.quiz_id]));
    const answerCounts = (keyResult.data ?? []).reduce<Record<string, number>>((acc, row) => { const quizId = quizByQuestion.get(row.question_id); if (quizId) acc[quizId] = (acc[quizId] ?? 0) + 1; return acc; }, {});
    const untaggedCounts = (questionResult.data ?? []).reduce<Record<string, number>>((acc, row) => { if (!row.topic_id) acc[row.quiz_id] = (acc[row.quiz_id] ?? 0) + 1; return acc; }, {});
    
    setBatches(batchRows); setQuizzes(quizRows); setQuestionCounts(counts(questionResult.data ?? [])); setUntaggedCounts(untaggedCounts); setAnswerCounts(answerCounts); setAttemptCounts(counts(attemptResult.data ?? []));
    setSelected(current => current ? quizRows.find(row => row.id === current.id) ?? null : null);
    setLoading(false);
  }, []);

  useEffect(() => { if (profile?.role === rolePath) void load(); }, [profile?.role, rolePath, load]);

  const rows = useMemo(() => quizzes.filter(quiz => (batchFilter === "all" || quiz.batch_id === batchFilter) && (statusFilter === "all" || quiz.status === statusFilter)).map(quiz => ({ ...quiz, batchName: batches.find(batch => batch.id === quiz.batch_id)?.name ?? "Batch unavailable", question_count: questionCounts[quiz.id] ?? 0, answer_count: answerCounts[quiz.id] ?? 0, attempt_count: attemptCounts[quiz.id] ?? 0 })), [quizzes, batches, questionCounts, answerCounts, attemptCounts, batchFilter, statusFilter]);

  if (authLoading) return <div className="mx-auto max-w-7xl px-4 py-8"><Skeleton className="h-[200px] w-full rounded-[2.5rem]" /></div>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== rolePath) return <Navigate to={`/${profile.role}`} replace/>;

  const startNew = () => { setEditing(null); setForm({ ...emptyForm, batch_id: batchFilter === "all" ? batches[0]?.id ?? "" : batchFilter }); setError(""); setFormOpen(true); };
  const startEdit = (quiz: Quiz) => { setEditing(quiz); setForm({ batch_id: quiz.batch_id, title: quiz.title, description: quiz.description ?? "", opens_at: toDhakaInput(quiz.opens_at), closes_at: toDhakaInput(quiz.closes_at), per_question_seconds: String(quiz.per_question_seconds), full_marks_seconds: String(quiz.full_marks_seconds), min_fraction_percent: String(quiz.min_fraction * 100), negative_marking: String(quiz.negative_marking), grace_seconds: String(quiz.grace_seconds), shuffle_questions: quiz.shuffle_questions, questions_to_ask: quiz.questions_to_ask == null ? "" : String(quiz.questions_to_ask), shuffle_options: quiz.shuffle_options, show_answers_after: quiz.show_answers_after }); setError(""); setFormOpen(true); };

  const saveQuiz = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError("");
    const opens = Date.parse(toIsoDhaka(form.opens_at)); const closes = Date.parse(toIsoDhaka(form.closes_at));
    const per = Number(form.per_question_seconds); const full = Number(form.full_marks_seconds); const fractionPercent = Number(form.min_fraction_percent); const negative = Number(form.negative_marking); const grace = Number(form.grace_seconds);
    const questionsToAsk = form.questions_to_ask.trim() ? Number(form.questions_to_ask) : null;
    const questionCount = editing ? questionCounts[editing.id] ?? 0 : 0;
    
    if (!(closes > opens)) { setError("The close time must be after the open time."); return; }
    if (!Number.isInteger(per) || per <= 0 || !Number.isInteger(full) || full < 0 || full >= per) { setError("Full-marks seconds must be non-negative and below per-question seconds."); return; }
    if (!Number.isFinite(fractionPercent) || fractionPercent < 0 || fractionPercent > 100) { setError("The time-limit percentage must be from 0 to 100."); return; }
    if (!Number.isFinite(negative) || negative < 0 || !Number.isInteger(grace) || grace < 0) { setError("Negative marking and grace seconds must be non-negative."); return; }
    if (questionsToAsk !== null && (!Number.isInteger(questionsToAsk) || questionsToAsk < 1 || questionsToAsk > questionCount)) { setError(`Questions per student must be between 1 and the pool size (${questionCount}).`); return; }
    
    setSaving(true);
    const values = { batch_id: form.batch_id, title: form.title.trim(), description: form.description.trim() || null, opens_at: toIsoDhaka(form.opens_at), closes_at: toIsoDhaka(form.closes_at), per_question_seconds: per, full_marks_seconds: full, min_fraction: fractionPercent / 100, negative_marking: negative, grace_seconds: grace, shuffle_questions: form.shuffle_questions, questions_to_ask: questionsToAsk, shuffle_options: form.shuffle_options, show_answers_after: form.show_answers_after };
    const result = editing ? await supabase.from("quizzes").update(values).eq("id", editing.id) : await supabase.from("quizzes").insert({ ...values, status: "draft" });
    
    if (result.error) { setError(result.error.message); setSaving(false); return; }
    setSaving(false); setFormOpen(false); await load();
  };

  const runAction = async () => {
    if (!confirmTarget) return;
    setActionLoading(true); setError("");
    const { quiz, action } = confirmTarget;
    const { error: actionError } = action === "publish" ? await supabase.rpc("publish_quiz", { p_quiz_id: quiz.id }) : await supabase.rpc("admin_close_quiz", { p_quiz_id: quiz.id });
    if (actionError) setError(actionError.message);
    else { toast.success(action === "publish" ? "Quiz published successfully" : "Quiz closed successfully"); await load(); }
    setActionLoading(false); setConfirmTarget(null);
  };

  const preview = `Correct within ${form.full_marks_seconds || "0"}s: full marks. Then marks fall steadily to ${form.min_fraction_percent || "0"}% at ${form.per_question_seconds || "0"}s. After ${form.per_question_seconds || "0"}s the question locks and scores 0.${Number(form.negative_marking) > 0 ? ` Incorrect answers lose ${form.negative_marking} marks.` : ""}`;
  const selectedQuestionCount = selected ? questionCounts[selected.id] ?? 0 : 0;
  const allocationReadOnly = !!editing && (attemptCounts[editing.id] ?? 0) > 0;

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 md:px-8 md:py-10 min-h-screen bg-slate-50/50 pb-24">
      
      {/* Premium Header & Filters */}
      {!selected && (
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 bg-white/90 backdrop-blur-md p-6 sm:p-8 rounded-[2.5rem] border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] animate-in fade-in slide-in-from-top-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">Quizzes</h1>
            <p className="text-xs font-bold text-slate-400 mt-2 uppercase tracking-widest">Manage assessments</p>
          </div>
          
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
            <select value={batchFilter} onChange={e => setBatchFilter(e.target.value)} className="w-full sm:w-48 px-4 h-12 bg-slate-50 border-transparent rounded-xl text-sm font-bold text-slate-600 focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer shadow-sm">
              <option value="all">All Batches</option>
              {batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}
            </select>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="w-full sm:w-48 px-4 h-12 bg-slate-50 border-transparent rounded-xl text-sm font-bold text-slate-600 focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer shadow-sm">
              <option value="all">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="closed">Closed</option>
            </select>
            <button onClick={startNew} disabled={!batches.length} className="w-full sm:w-auto flex items-center justify-center gap-2 h-12 px-6 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-sm font-bold transition-all shadow-md">
              <Plus size={18} strokeWidth={2.5}/> Create Quiz
            </button>
          </div>
        </div>
      )}

      {error && !selected && <div role="alert" className="p-4 bg-red-50 text-red-700 font-bold text-sm rounded-2xl shadow-sm flex items-center gap-2 border border-red-100"><AlertCircle size={20}/>{error}</div>}

      {/* State 1: Quiz Grid View */}
      {!selected && (
        loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map(n => <Skeleton key={n} className="h-64 w-full rounded-[2.5rem]" />)}
          </div>
        ) : rows.length === 0 ? (
          <div className="py-24 bg-white rounded-[3rem] border border-slate-100 shadow-sm flex flex-col items-center justify-center">
            <EmptyState title="No quizzes found" help="Create a quiz or adjust your filters." action={<button onClick={startNew} className="flex items-center gap-2 h-12 px-6 rounded-xl bg-slate-900 text-white font-bold mt-4"><Plus size={18}/>Create Quiz</button>} />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {rows.map(quiz => {
              const tone = statusTone(quiz.status);
              const toneStyles = {
                emerald: "bg-emerald-50 text-emerald-600 border border-emerald-200",
                amber: "bg-amber-50 text-amber-600 border border-amber-200",
                slate: "bg-slate-50 text-slate-500 border border-slate-200",
              };
              const isReady = quiz.question_count > 0 && quiz.answer_count >= quiz.question_count;

              return (
                <article key={quiz.id} className="group relative flex flex-col bg-white rounded-[2.5rem] p-6 sm:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 hover:shadow-xl hover:border-blue-200 transition-all duration-300 transform hover:-translate-y-1">
                  
                  {/* Status & Batch Header */}
                  <div className="flex items-center justify-between gap-4 mb-4">
                    <span className="bg-slate-50 text-slate-500 rounded-lg px-2.5 py-1 text-[9px] font-black uppercase tracking-widest truncate max-w-[140px]">
                      {quiz.batchName}
                    </span>
                    <span className={`rounded-lg px-2.5 py-1 text-[9px] font-black uppercase tracking-widest ${toneStyles[tone]}`}>
                      {statusLabel(quiz.status)}
                    </span>
                  </div>

                  {/* Title & Time */}
                  <div className="mb-6 flex-1">
                    <h2 className="text-xl font-black text-slate-900 leading-tight mb-2 group-hover:text-blue-600 transition-colors cursor-pointer" onClick={() => setSelected(quiz)}>
                      {quiz.title}
                    </h2>
                    <div className="flex items-start gap-2 text-slate-500">
                      <Calendar size={14} className="mt-0.5 shrink-0"/>
                      <p className="text-xs font-bold leading-relaxed">{formatDhakaTimestamp(quiz.opens_at).replace(" at ", ", ")}<br/>{formatDhakaTimestamp(quiz.closes_at).replace(" at ", ", ")}</p>
                    </div>
                  </div>

                  {/* Metrics Box */}
                  <div className="grid grid-cols-2 gap-2 bg-slate-50 rounded-2xl p-4 mb-6 border border-slate-100/50">
                     <div className="text-center">
                       <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center justify-center gap-1"><ListChecks size={12}/> Questions</p>
                       <p className="text-2xl font-black text-slate-800 mt-1">{quiz.question_count}</p>
                     </div>
                     <div className="text-center">
                       <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center justify-center gap-1"><Users size={12}/> Attempts</p>
                       <p className="text-2xl font-black text-slate-800 mt-1">{quiz.attempt_count}</p>
                     </div>
                  </div>

                  {/* Action Row */}
                  <div className="flex items-center gap-2 mt-auto">
                    <button onClick={() => setSelected(quiz)} className="flex-1 flex items-center justify-center gap-2 h-12 bg-white border border-slate-200 hover:bg-slate-50 hover:text-blue-600 text-slate-700 rounded-xl text-xs font-black uppercase tracking-widest transition-colors shadow-sm">
                      <Settings2 size={16} strokeWidth={2.5}/> Editor
                    </button>
                    
                    {quiz.status === "draft" && (
                      <button disabled={!isReady} onClick={() => setConfirmTarget({ quiz, action: "publish" })} className="flex items-center justify-center h-12 w-12 shrink-0 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 hover:text-emerald-700 border border-emerald-200 rounded-xl transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed" title={!isReady ? "Add questions and answers first" : "Publish Quiz"}>
                        <CheckCircle2 size={18} strokeWidth={3}/>
                      </button>
                    )}
                    
                    {quiz.status === "published" && (
                      <button onClick={() => setConfirmTarget({ quiz, action: "close" })} className="flex items-center justify-center h-12 w-12 shrink-0 bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 rounded-xl transition-colors shadow-sm" title="Close Quiz">
                        <XCircle size={18} strokeWidth={3}/>
                      </button>
                    )}

                    <Link to={`/${rolePath}/quizzes/${quiz.id}/results`} className="flex items-center justify-center h-12 w-12 shrink-0 bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-200 rounded-xl transition-colors shadow-sm" title="View Results">
                      <BarChart3 size={18} strokeWidth={2.5}/>
                    </Link>
                  </div>

                </article>
              );
            })}
          </div>
        )
      )}

      {/* State 2: Selected Quiz & Editor View */}
      {selected && (
        <div className="space-y-6 animate-in fade-in zoom-in-95 duration-300">
          
          {/* Sticky Header Panel */}
          <div className="sticky top-4 z-40 bg-white/90 backdrop-blur-xl rounded-[2.5rem] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.08)] border border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
             <div>
               <div className="flex items-center gap-3 mb-2">
                 <button onClick={() => setSelected(null)} className="h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition-colors"><ArrowLeft size={16} strokeWidth={3}/></button>
                 <span className={`rounded-md px-2 py-1 text-[9px] font-black uppercase tracking-widest ${selected.status === 'published' ? 'bg-emerald-50 text-emerald-600' : selected.status === 'closed' ? 'bg-slate-100 text-slate-500' : 'bg-amber-50 text-amber-600'}`}>
                   {statusLabel(selected.status)}
                 </span>
               </div>
               <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">{selected.title}</h1>
               <p className="text-xs font-bold text-slate-500 mt-1 uppercase tracking-widest">{batches.find(batch => batch.id === selected.batch_id)?.name} · Opens {formatDhakaTimestamp(selected.opens_at).replace(" at ", ", ")}</p>
             </div>

             <div className="flex flex-wrap items-center gap-3">
               <button onClick={() => startEdit(selected)} className="flex items-center gap-2 h-12 px-6 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 text-sm font-bold transition-all shadow-sm">
                 <Pencil size={18} strokeWidth={2.5}/> Edit Settings
               </button>
               
               {selected.status === "draft" && (
                 <button disabled={!(questionCounts[selected.id] ?? 0) || (answerCounts[selected.id] ?? 0) < (questionCounts[selected.id] ?? 0)} onClick={() => setConfirmTarget({ quiz: selected, action: "publish" })} className="flex items-center gap-2 h-12 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-all shadow-md shadow-emerald-600/20 disabled:opacity-50 disabled:shadow-none">
                   <ShieldCheck size={18} strokeWidth={2.5}/> Publish Quiz
                 </button>
               )}
               {selected.status === "published" && (
                 <button onClick={() => setConfirmTarget({ quiz: selected, action: "close" })} className="flex items-center gap-2 h-12 px-6 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold transition-all shadow-md shadow-red-600/20">
                   <XCircle size={18} strokeWidth={2.5}/> Close Quiz
                 </button>
               )}
             </div>
          </div>

          {/* Validation Warnings */}
          {selected.status === "draft" && (!(questionCounts[selected.id] ?? 0) || (answerCounts[selected.id] ?? 0) < (questionCounts[selected.id] ?? 0)) && (
            <div className="bg-amber-50 border border-amber-200 rounded-[2rem] p-5 flex items-start gap-3">
              <AlertTriangle size={20} className="text-amber-500 mt-0.5 shrink-0"/>
              <div>
                <h3 className="text-sm font-black text-amber-900">Quiz not ready for publishing</h3>
                <p className="text-xs font-bold text-amber-700 mt-1">{!(questionCounts[selected.id] ?? 0) ? "You must add at least one question to this quiz." : "Every question must have a correct answer key selected."}</p>
              </div>
            </div>
          )}

          {/* The Actual Question Editor Component */}
          <div className="bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden">
             <QuizQuestionEditor key={selected.id} quizId={selected.id} poolMode={selected.questions_to_ask != null} locked={(attemptCounts[selected.id] ?? 0) > 0}/>
          </div>
          
          {/* Question Distribution Info */}
          <div className="bg-slate-900 text-white rounded-[2rem] p-6 sm:p-8 flex items-center justify-between gap-6 shadow-xl shadow-slate-900/10">
             <div>
               <h3 className="text-lg font-black">Question Distribution</h3>
               <p className="text-slate-400 text-sm font-medium mt-1">
                 {selected.questions_to_ask == null ? `Every student receives all ${selectedQuestionCount} questions.` : `Pool of ${selectedQuestionCount} questions. Each student randomly receives ${selected.questions_to_ask}.`}
               </p>
               {selected.questions_to_ask != null && <p className="text-amber-400 text-xs font-bold mt-2 flex items-center gap-1.5"><AlertCircle size={14}/> When using a pool, all questions must have the same marks.</p>}
             </div>
          </div>
          
        </div>
      )}

      {/* Quiz Configuration Modal */}
      <Modal open={formOpen} onOpenChange={setFormOpen} title={editing ? "Edit Quiz Settings" : "Create New Quiz"} description="Configure the time window and scoring mechanics." fullScreen footer={<><Button variant="secondary" onClick={() => setFormOpen(false)} disabled={saving} className="rounded-xl h-12 px-6">Cancel</Button><Button type="submit" form="quiz-form" loading={saving} className="bg-slate-900 rounded-xl h-12 px-6">{saving ? "Saving…" : "Save Quiz Settings"}</Button></>}>
        <form id="quiz-form" onSubmit={saveQuiz} className="space-y-6">
          
          <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 space-y-4">
             <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Basic Info</h3>
             <Select label="Batch" required value={form.batch_id} onChange={event => setForm(current => ({ ...current, batch_id: event.target.value }))} className="bg-white"><option value="">Choose a batch</option>{batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}</Select>
             <Input label="Quiz Title" required value={form.title} onChange={event => setForm(current => ({ ...current, title: event.target.value }))} className="bg-white"/>
             <Textarea label="Description (Optional)" rows={3} value={form.description} onChange={event => setForm(current => ({ ...current, description: event.target.value }))} className="bg-white"/>
          </div>

          <div className="bg-blue-50/50 p-6 rounded-3xl border border-blue-100/50 space-y-4">
             <h3 className="text-[10px] font-black uppercase tracking-widest text-blue-500">Scheduling (Dhaka Time)</h3>
             <div className="grid gap-4 sm:grid-cols-2">
               <Input label="Opens at" type="datetime-local" required value={form.opens_at} onChange={event => setForm(current => ({ ...current, opens_at: event.target.value }))} className="bg-white"/>
               <Input label="Closes at" type="datetime-local" required value={form.closes_at} onChange={event => setForm(current => ({ ...current, closes_at: event.target.value }))} className="bg-white"/>
             </div>
          </div>

          <div className="bg-purple-50/50 p-6 rounded-3xl border border-purple-100/50 space-y-4">
             <h3 className="text-[10px] font-black uppercase tracking-widest text-purple-500">Scoring & Timing Mechanics</h3>
             <div className="grid gap-4 sm:grid-cols-2">
               <Input label="Seconds per question" type="number" min="1" step="1" required value={form.per_question_seconds} onChange={event => setForm(current => ({ ...current, per_question_seconds: event.target.value }))} className="bg-white"/>
               <Input label="Full marks within (seconds)" type="number" min="0" step="1" required value={form.full_marks_seconds} onChange={event => setForm(current => ({ ...current, full_marks_seconds: event.target.value }))} className="bg-white"/>
               <Input label="Marks at time limit (%)" type="number" min="0" max="100" step="any" required value={form.min_fraction_percent} onChange={event => setForm(current => ({ ...current, min_fraction_percent: event.target.value }))} className="bg-white"/>
               <Input label="Negative marking penalty" type="number" min="0" step="any" required value={form.negative_marking} onChange={event => setForm(current => ({ ...current, negative_marking: event.target.value }))} className="bg-white"/>
               <Input label="Grace seconds" type="number" min="0" step="1" required value={form.grace_seconds} onChange={event => setForm(current => ({ ...current, grace_seconds: event.target.value }))} className="bg-white"/>
             </div>
          </div>

          <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 space-y-6">
             <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Randomization & Delivery</h3>
             <div className="flex items-center gap-2 bg-white p-4 rounded-xl border border-slate-200">
               <Checkbox label="Shuffle questions randomly" checked={form.shuffle_questions} onChange={event => setForm(current => ({ ...current, shuffle_questions: event.target.checked }))}/>
             </div>
             <div className="grid gap-4 sm:grid-cols-2">
               <Input label="Questions per student (Pool Mode)" type="number" min="1" step="1" value={form.questions_to_ask} disabled={allocationReadOnly} helper="Leave empty to give everyone all questions." onChange={event => setForm(current => ({ ...current, questions_to_ask: event.target.value }))} className="bg-white"/>
               <div className="space-y-2">
                 <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Option Shuffling</p>
                 <div className="bg-white p-3 rounded-xl border border-slate-200">
                   <Toggle label="Shuffle A/B/C/D options" checked={form.shuffle_options} disabled={allocationReadOnly} onChange={value => setForm(current => ({ ...current, shuffle_options: value }))}/>
                 </div>
               </div>
             </div>
             {allocationReadOnly && <p className="text-xs font-bold text-amber-600 bg-amber-50 p-3 rounded-xl">These settings are read-only because students have already started this quiz.</p>}
          </div>

          <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 space-y-4">
             <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Visibility</h3>
             <Select label="Show answer key to students" value={form.show_answers_after} onChange={event => setForm(current => ({ ...current, show_answers_after: event.target.value as ShowAnswers }))} className="bg-white"><option value="never">Never</option><option value="after_close">After quiz window closes</option><option value="immediately">Immediately after submission</option></Select>
          </div>

          <div className="bg-slate-900 text-white p-6 rounded-3xl shadow-lg">
             <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Scoring Preview</h3>
             <p className="text-sm font-medium leading-relaxed opacity-90">{preview}</p>
          </div>
          
          {error && <p role="alert" className="p-4 bg-red-50 text-red-700 font-bold text-sm rounded-xl border border-red-100">{error}</p>}
        </form>
      </Modal>

      <ConfirmDialog open={!!confirmTarget} onOpenChange={open => { if (!open) setConfirmTarget(null); }} title={confirmTarget?.action === "publish" ? "Publish Quiz?" : "Close Quiz?"} description={confirmTarget?.action === "publish" ? "Are you sure you want to make this quiz live?" : "Students currently taking this quiz will be forced to submit, receiving 0 for unanswered questions."} onConfirm={() => void runAction()} loading={actionLoading} confirmVariant={confirmTarget?.action === "publish" ? "primary" : "danger"} confirmLabel={confirmTarget?.action === "publish" ? "Publish Quiz" : "Force Close Quiz"}>
        {confirmTarget?.action === "publish" && (
          <div className="mt-4 space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-100 text-sm font-bold text-slate-700">
            <p className="flex justify-between border-b border-slate-200 pb-2"><span>Questions Ready</span> <span>{questionCounts[confirmTarget.quiz.id] ?? 0}</span></p>
            <p className="flex justify-between border-b border-slate-200 pb-2"><span>Batch Target</span> <span>{batches.find(batch => batch.id === confirmTarget.quiz.batch_id)?.name}</span></p>
            <p className="flex justify-between border-b border-slate-200 pb-2"><span>Opens</span> <span>{formatDhakaTimestamp(confirmTarget.quiz.opens_at)}</span></p>
            <p className="text-xs text-amber-600 mt-2 bg-amber-50 p-2 rounded-lg text-center">After students start, questions and scoring mechanics cannot be edited.</p>
          </div>
        )}
      </ConfirmDialog>
      
    </main>
  );
}