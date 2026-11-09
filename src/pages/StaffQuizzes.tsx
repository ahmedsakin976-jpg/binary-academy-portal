import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { AlertCircle, Pencil, Plus, Settings2 } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import QuizQuestionEditor from "@/components/QuizQuestionEditor";
import { Badge, Button, Card, Checkbox, ConfirmDialog, EmptyState, Input, Modal, PageHeader, ResponsiveList, Select, Skeleton, Textarea, Toggle } from "@/components/design-system";
import { formatDhakaTimestamp } from "@/lib/dhakaDate";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

type Role = "admin" | "teacher";
type Status = "draft" | "published" | "closed";
type ShowAnswers = "never" | "after_close" | "immediately";
type Batch = { id: string; name: string };
type Quiz = { id: string; batch_id: string; title: string; description: string | null; opens_at: string; closes_at: string; per_question_seconds: number; full_marks_seconds: number; min_fraction: number; negative_marking: number; grace_seconds: number; shuffle_questions: boolean; questions_to_ask: number | null; shuffle_options: boolean; show_answers_after: ShowAnswers; status: Status };
type QuizRow = Quiz & { batchName: string; question_count: number; answer_count: number; attempt_count: number; statusBadge: React.ReactNode };
type QuizForm = { batch_id: string; title: string; description: string; opens_at: string; closes_at: string; per_question_seconds: string; full_marks_seconds: string; min_fraction_percent: string; negative_marking: string; grace_seconds: string; shuffle_questions: boolean; questions_to_ask: string; shuffle_options: boolean; show_answers_after: ShowAnswers };
const emptyForm: QuizForm = { batch_id: "", title: "", description: "", opens_at: "", closes_at: "", per_question_seconds: "30", full_marks_seconds: "10", min_fraction_percent: "50", negative_marking: "0", grace_seconds: "2", shuffle_questions: true, questions_to_ask: "", shuffle_options: true, show_answers_after: "after_close" };
const localFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
function toDhakaInput(value: string) { const parts = Object.fromEntries(localFormat.formatToParts(new Date(value)).map(part => [part.type, part.value])); return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`; }
function toIsoDhaka(value: string) { return `${value}:00+06:00`; }
const statusTone = (status: Status) => status === "published" ? "success" : status === "closed" ? "warning" : "neutral";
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

  const rows = useMemo(() => quizzes.filter(quiz => (batchFilter === "all" || quiz.batch_id === batchFilter) && (statusFilter === "all" || quiz.status === statusFilter)).map(quiz => ({ ...quiz, batchName: batches.find(batch => batch.id === quiz.batch_id)?.name ?? "Batch unavailable", question_count: questionCounts[quiz.id] ?? 0, answer_count: answerCounts[quiz.id] ?? 0, attempt_count: attemptCounts[quiz.id] ?? 0, statusBadge: <Badge tone={statusTone(quiz.status)}>{statusLabel(quiz.status)}</Badge> })), [quizzes, batches, questionCounts, answerCounts, attemptCounts, batchFilter, statusFilter]);

  if (authLoading) return <><Skeleton className="mx-auto h-64 max-w-5xl"/></>;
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
    else { toast(action === "publish" ? "Quiz published" : "Quiz closed"); await load(); }
    setActionLoading(false); setConfirmTarget(null);
  };
  const preview = `Correct within ${form.full_marks_seconds || "0"}s: full marks. Then marks fall steadily to ${form.min_fraction_percent || "0"}% at ${form.per_question_seconds || "0"}s. After ${form.per_question_seconds || "0"}s the question locks and scores 0.${Number(form.negative_marking) > 0 ? ` Incorrect answers lose ${form.negative_marking} marks.` : ""}`;
  const selectedQuestionCount = selected ? questionCounts[selected.id] ?? 0 : 0;
  const allocationReadOnly = !!editing && (attemptCounts[editing.id] ?? 0) > 0;

  return <><div className="mx-auto max-w-[1120px] space-y-5 px-4 py-5 md:px-6 md:py-8 lg:px-8">
    <PageHeader title="Quizzes" actions={<Button onClick={startNew} disabled={!batches.length}><Plus size={20}/>Create quiz</Button>}/>
    {error && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{error}</p>}
    <Card className="grid gap-3 sm:grid-cols-2"><Select label="Filter by batch" value={batchFilter} onChange={event => setBatchFilter(event.target.value)}><option value="all">All batches</option>{batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}</Select><Select label="Filter by status" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="draft">Draft</option><option value="published">Published</option><option value="closed">Closed</option></Select></Card>
    {loading ? <div className="space-y-3">{[0,1,2].map(item => <Skeleton key={item} className="h-28 w-full"/>)}</div> : rows.length === 0 ? <EmptyState title="No quizzes found" help="Create a quiz or change your filters." action={<Button onClick={startNew}><Plus size={18}/>Create quiz</Button>}/> : <Card><ResponsiveList rows={rows} rowKey={row => row.id} primary="title" status="statusBadge" columns={[{ key: "title", label: "Quiz", render: quiz => <button type="button" className="break-words text-left font-semibold text-[var(--accent-700)]" onClick={() => setSelected(quiz)}>{quiz.title}</button> }, { key: "batchName", label: "Batch" }, { key: "opens_at", label: "Window (Dhaka)", render: quiz => <span>{formatDhakaTimestamp(quiz.opens_at)} – {formatDhakaTimestamp(quiz.closes_at)}</span> }, { key: "statusBadge", label: "Status" }, { key: "question_count", label: "Questions", align: "right" }, { key: "attempt_count", label: "Attempts", align: "right" }]} actions={quiz => <div className="grid gap-2"><Button variant="secondary" onClick={() => setSelected(quiz)}><Settings2 size={18}/>Open</Button><Button variant="secondary" onClick={() => startEdit(quiz)}><Pencil size={18}/>Edit settings</Button>{quiz.status === "draft" && <><Button disabled={!quiz.question_count || quiz.answer_count < quiz.question_count} onClick={() => setConfirmTarget({ quiz, action: "publish" })}>Publish</Button>{(!quiz.question_count || quiz.answer_count < quiz.question_count) && <p className="max-w-48 text-[12px] text-[var(--text-muted)]">{!quiz.question_count ? "Add at least one question first." : "Every question needs a correct answer."}</p>}</>}{quiz.status === "published" && <Button variant="danger" onClick={() => setConfirmTarget({ quiz, action: "close" })}>Close quiz</Button>}<Link to={`/${rolePath}/quizzes/${quiz.id}/results`} className="ds-button ds-button-secondary">Results</Link></div>}/></Card>}
    {selected && <div className="space-y-3"><Card title={selected.title} action={<div className="flex flex-wrap items-center gap-2"><Badge tone={statusTone(selected.status)}>{statusLabel(selected.status)}</Badge>{selected.status === "draft" && <Button disabled={!(questionCounts[selected.id] ?? 0) || (answerCounts[selected.id] ?? 0) < (questionCounts[selected.id] ?? 0)} onClick={() => setConfirmTarget({ quiz: selected, action: "publish" })}>Publish</Button>}{selected.status === "published" && <Button variant="danger" onClick={() => setConfirmTarget({ quiz: selected, action: "close" })}>Close quiz</Button>}<Button variant="secondary" onClick={() => setSelected(null)}>Close</Button></div>}>{selected.status === "draft" && (!(questionCounts[selected.id] ?? 0) || (answerCounts[selected.id] ?? 0) < (questionCounts[selected.id] ?? 0)) && <p className="mb-3 text-[14px] text-[var(--status-danger-text)]">{!(questionCounts[selected.id] ?? 0) ? "Add at least one question first." : "Every question needs a correct answer."}</p>}<p className="text-[14px] text-[var(--text-secondary)]">Batch: {batches.find(batch => batch.id === selected.batch_id)?.name ?? "Batch unavailable"} · {formatDhakaTimestamp(selected.opens_at)} – {formatDhakaTimestamp(selected.closes_at)}</p></Card><QuizQuestionEditor key={selected.id} quizId={selected.id}/><Card title="Question distribution"><p className="text-[14px] text-[var(--text-secondary)]">{selected.questions_to_ask == null ? `Every student gets all ${selectedQuestionCount}` : `Pool of ${selectedQuestionCount} questions, each student gets ${selected.questions_to_ask}`}</p>{selected.questions_to_ask != null && <p className="mt-2 text-[14px] text-[var(--status-warning-text)]">When using a question pool, all questions must have the same marks.</p>}</Card></div>}
  </div>
  <Modal open={formOpen} onOpenChange={setFormOpen} title={editing ? "Edit quiz" : "Create quiz"} description="Set the quiz window and timing rules." fullScreen footer={<><Button variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>Cancel</Button><Button type="submit" form="quiz-form" loading={saving}>{saving ? "Saving…" : "Save quiz"}</Button></>}>
    <form id="quiz-form" onSubmit={saveQuiz} className="space-y-4"><Select label="Batch" required value={form.batch_id} onChange={event => setForm(current => ({ ...current, batch_id: event.target.value }))}><option value="">Choose a batch</option>{batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}</Select><Input label="Title" required value={form.title} onChange={event => setForm(current => ({ ...current, title: event.target.value }))}/><Textarea label="Description" rows={3} value={form.description} onChange={event => setForm(current => ({ ...current, description: event.target.value }))}/><Input label="Opens at (Dhaka)" type="datetime-local" required value={form.opens_at} onChange={event => setForm(current => ({ ...current, opens_at: event.target.value }))}/><Input label="Closes at (Dhaka)" type="datetime-local" required value={form.closes_at} onChange={event => setForm(current => ({ ...current, closes_at: event.target.value }))}/><div className="grid gap-4 sm:grid-cols-2"><Input label="Seconds per question" type="number" min="1" step="1" required value={form.per_question_seconds} onChange={event => setForm(current => ({ ...current, per_question_seconds: event.target.value }))}/><Input label="Full marks within (seconds)" type="number" min="0" step="1" required value={form.full_marks_seconds} onChange={event => setForm(current => ({ ...current, full_marks_seconds: event.target.value }))}/><Input label="Marks at time limit (%)" type="number" min="0" max="100" step="any" required value={form.min_fraction_percent} onChange={event => setForm(current => ({ ...current, min_fraction_percent: event.target.value }))}/><Input label="Negative marking" type="number" min="0" step="any" required value={form.negative_marking} onChange={event => setForm(current => ({ ...current, negative_marking: event.target.value }))}/><Input label="Grace seconds" type="number" min="0" step="1" required value={form.grace_seconds} onChange={event => setForm(current => ({ ...current, grace_seconds: event.target.value }))}/></div><Checkbox label="Shuffle questions" checked={form.shuffle_questions} onChange={event => setForm(current => ({ ...current, shuffle_questions: event.target.checked }))}/><div className="grid gap-4 sm:grid-cols-2"><Input label="Questions per student" type="number" min="1" step="1" value={form.questions_to_ask} disabled={allocationReadOnly} helper="Leave empty to give everyone all questions. Use a smaller number to give each student a random set from a bigger pool" onChange={event => setForm(current => ({ ...current, questions_to_ask: event.target.value }))}/><div className="space-y-1"><p className="text-[14px] font-medium text-[var(--text-secondary)]">Shuffle answer options for each student</p><Toggle label="Shuffle answer options for each student" checked={form.shuffle_options} disabled={allocationReadOnly} onChange={value => setForm(current => ({ ...current, shuffle_options: value }))}/></div></div>{allocationReadOnly && <p className="text-[12px] text-[var(--text-muted)]">These settings are read-only because students have started this quiz.</p>}{form.questions_to_ask.trim() && <p className="text-[14px] text-[var(--status-warning-text)]">When using a question pool, all questions must have the same marks.</p>}<Select label="Show answers" value={form.show_answers_after} onChange={event => setForm(current => ({ ...current, show_answers_after: event.target.value as ShowAnswers }))}><option value="never">Never</option><option value="after_close">After close</option><option value="immediately">Immediately</option></Select><Card title="Scoring preview"><p className="text-[14px] text-[var(--text-secondary)]">{preview}</p></Card>{error && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{error}</p>}</form>
  </Modal>
  <ConfirmDialog open={!!confirmTarget} onOpenChange={open => { if (!open) setConfirmTarget(null); }} title={confirmTarget?.action === "publish" ? "Publish quiz?" : "Close quiz?"} description={confirmTarget?.action === "publish" ? "Review the quiz before publishing." : "Students still taking this quiz will be finished with 0 for unanswered questions."} onConfirm={() => void runAction()} loading={actionLoading} confirmVariant={confirmTarget?.action === "publish" ? "primary" : "danger"} confirmLabel={confirmTarget?.action === "publish" ? "Publish quiz" : "Close quiz"}>
    {confirmTarget?.action === "publish" && <div className="space-y-2 text-[14px] text-[var(--text-secondary)]"><p>Questions: {questionCounts[confirmTarget.quiz.id] ?? 0}</p><p>Questions with answers: {answerCounts[confirmTarget.quiz.id] ?? 0}</p><p>Batch: {batches.find(batch => batch.id === confirmTarget.quiz.batch_id)?.name ?? "Batch unavailable"}</p><p>Opens: {formatDhakaTimestamp(confirmTarget.quiz.opens_at)}</p><p>Closes: {formatDhakaTimestamp(confirmTarget.quiz.closes_at)}</p><p className="font-medium text-[var(--status-danger-text)]">After students start, questions and scoring settings can no longer be changed.</p></div>}
  </ConfirmDialog>
  </>;
}
