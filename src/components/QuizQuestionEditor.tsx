import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AlertCircle, ArrowDown, ArrowUp, Check, Download, Plus, Trash2, Upload } from "lucide-react";
import { Badge, Button, Card, EmptyState, Input, Modal, Select, Skeleton, Textarea } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type Option = "a" | "b" | "c" | "d";
type QuizQuestion = { id: string; quiz_id: string; sort_order: number; question: string; option_a: string; option_b: string; option_c: string; option_d: string; marks: number };
type AnswerKey = { question_id: string; correct_option: Option; explanation: string | null };
type QuestionForm = { question: string; option_a: string; option_b: string; option_c: string; option_d: string; correct_option: Option; explanation: string; marks: string };
type CsvItem = Omit<QuestionForm, "correct_option" | "marks"> & { correct_option: Option; marks: number; row: number; errors: string[] };
const blank: QuestionForm = { question: "", option_a: "", option_b: "", option_c: "", option_d: "", correct_option: "a", explanation: "", marks: "1" };
const headers = ["question", "option_a", "option_b", "option_c", "option_d", "correct", "explanation", "marks"];
const optionNames: Option[] = ["a", "b", "c", "d"];

function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = []; let cell = ""; let quoted = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') { cell += '"'; index++; }
      else quoted = !quoted;
    } else if (char === "," && !quoted) { row.push(cell); cell = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[index + 1] === "\n") index++;
      row.push(cell); cell = "";
      if (row.some(value => value.trim())) rows.push(row);
      row = [];
    } else cell += char;
  }
  if (quoted) return { rows: [], error: "The CSV contains an unmatched quote." };
  row.push(cell);
  if (row.some(value => value.trim())) rows.push(row);
  return { rows, error: "" };
}

export default function QuizQuestionEditor({ quizId }: { quizId: string }) {
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answerKeys, setAnswerKeys] = useState<Record<string, AnswerKey>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [editing, setEditing] = useState<QuizQuestion | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<QuestionForm>(blank);
  const [deleteTarget, setDeleteTarget] = useState<QuizQuestion | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [csvPreview, setCsvPreview] = useState<CsvItem[]>([]);
  const [csvError, setCsvError] = useState("");
  const [importing, setImporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    const { data: questionData, error: questionError } = await supabase.from("quiz_questions").select("id, quiz_id, sort_order, question, option_a, option_b, option_c, option_d, marks").eq("quiz_id", quizId).order("sort_order");
    if (questionError) { setError(questionError.message); setLoading(false); return; }
    const rows = (questionData ?? []) as QuizQuestion[];
    const { data: keyData, error: keyError } = rows.length ? await supabase.from("quiz_answer_keys").select("question_id, correct_option, explanation").in("question_id", rows.map(row => row.id)) : { data: [], error: null };
    if (keyError) setError(keyError.message);
    else setAnswerKeys(Object.fromEntries(((keyData ?? []) as AnswerKey[]).map(key => [key.question_id, key])));
    setQuestions(rows); setLoading(false);
  }, [quizId]);
  useEffect(() => { void load(); }, [load]);

  const startNew = () => { setEditing(null); setForm(blank); setError(""); setFormOpen(true); };
  const startEdit = (question: QuizQuestion) => {
    const key = answerKeys[question.id]; setEditing(question);
    setForm({ question: question.question, option_a: question.option_a, option_b: question.option_b, option_c: question.option_c, option_d: question.option_d, correct_option: key?.correct_option ?? "a", explanation: key?.explanation ?? "", marks: String(question.marks) });
    setError(""); setFormOpen(true);
  };
  const saveQuestion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(""); setSaving(true);
    const marks = Number(form.marks);
    if (!Number.isFinite(marks) || marks <= 0) { setError("Marks must be greater than zero."); setSaving(false); return; }
    const values = { question: form.question.trim(), option_a: form.option_a.trim(), option_b: form.option_b.trim(), option_c: form.option_c.trim(), option_d: form.option_d.trim(), marks };
    const keyValues = { correct_option: form.correct_option, explanation: form.explanation.trim() || null };
    if (editing) {
      const { error: questionError } = await supabase.from("quiz_questions").update(values).eq("id", editing.id);
      if (questionError) { setError(questionError.message); setSaving(false); return; }
      const { error: keyError } = await supabase.from("quiz_answer_keys").upsert({ question_id: editing.id, ...keyValues }, { onConflict: "question_id" });
      if (keyError) { setError(keyError.message); setSaving(false); return; }
    } else {
      const { data, error: questionError } = await supabase.from("quiz_questions").insert({ ...values, quiz_id: quizId, sort_order: questions.length + 1 }).select("id").single();
      if (questionError || !data) { setError(questionError?.message ?? "Could not create the question."); setSaving(false); return; }
      const { error: keyError } = await supabase.from("quiz_answer_keys").insert({ question_id: data.id, ...keyValues });
      if (keyError) {
        await supabase.from("quiz_questions").delete().eq("id", data.id);
        setError(`${keyError.message} The new question was rolled back.`); setSaving(false); return;
      }
    }
    setSaving(false); setFormOpen(false); await load();
  };
  const removeQuestion = async () => {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id); setError("");
    const { error: keyError } = await supabase.from("quiz_answer_keys").delete().eq("question_id", deleteTarget.id);
    if (keyError) { setError(keyError.message); setDeletingId(""); setDeleteTarget(null); return; }
    const { error: questionError } = await supabase.from("quiz_questions").delete().eq("id", deleteTarget.id);
    if (questionError) setError(questionError.message);
    else { setQuestions(rows => rows.filter(row => row.id !== deleteTarget.id)); setAnswerKeys(keys => { const updated = { ...keys }; delete updated[deleteTarget.id]; return updated; }); }
    setDeletingId(""); setDeleteTarget(null);
  };
  const reorder = async (question: QuizQuestion, direction: -1 | 1) => {
    const index = questions.findIndex(row => row.id === question.id); const target = questions[index + direction];
    if (!target) return;
    setError("");
    const [first, second] = await Promise.all([
      supabase.from("quiz_questions").update({ sort_order: target.sort_order }).eq("id", question.id),
      supabase.from("quiz_questions").update({ sort_order: question.sort_order }).eq("id", target.id),
    ]);
    if (first.error || second.error) setError(first.error?.message ?? second.error?.message ?? "Could not reorder questions.");
    else await load();
  };
  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([`${headers.join(",")}\r\n`], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "quiz-question-template.csv"; link.click(); URL.revokeObjectURL(url);
  };
  const previewCsv = async (file: File | undefined) => {
    setCsvPreview([]); setCsvError("");
    if (!file) return;
    const parsed = parseCsv(await file.text());
    if (parsed.error) { setCsvError(parsed.error); return; }
    if (!parsed.rows.length) { setCsvError("The CSV is empty."); return; }
    const fileHeaders = parsed.rows[0].map(value => value.trim().toLowerCase());
    if (headers.some(header => !fileHeaders.includes(header))) { setCsvError(`CSV headers must include: ${headers.join(", ")}.`); return; }
    const col = (record: string[], name: string) => record[fileHeaders.indexOf(name)]?.trim() ?? "";
    const dataRows = parsed.rows.slice(1);
    if (dataRows.length > 200) { setCsvError("A maximum of 200 questions can be imported at once."); return; }
    const preview = dataRows.map((record, index) => {
      const correct = col(record, "correct").toLowerCase(); const points = Number(col(record, "marks")); const errors: string[] = [];
      if (!col(record, "question")) errors.push("Question is required.");
      for (const option of ["option_a", "option_b", "option_c", "option_d"]) if (!col(record, option)) errors.push(`${option} is required.`);
      if (!optionNames.includes(correct as Option)) errors.push("Correct must be a, b, c, or d.");
      if (!col(record, "marks") || !Number.isFinite(points) || points <= 0) errors.push("Marks must be greater than zero.");
      return { question: col(record, "question"), option_a: col(record, "option_a"), option_b: col(record, "option_b"), option_c: col(record, "option_c"), option_d: col(record, "option_d"), correct_option: optionNames.includes(correct as Option) ? correct as Option : "a", explanation: col(record, "explanation"), marks: points, row: index + 2, errors };
    });
    setCsvPreview(preview);
  };
  const importQuestions = async () => {
    if (!csvPreview.length || csvPreview.some(item => item.errors.length)) return;
    setImporting(true); setCsvError("");
    const { data, error: insertError } = await supabase.from("quiz_questions").insert(csvPreview.map((item, index) => ({ quiz_id: quizId, sort_order: questions.length + index + 1, question: item.question, option_a: item.option_a, option_b: item.option_b, option_c: item.option_c, option_d: item.option_d, marks: item.marks }))).select("id");
    if (insertError || !data) { setCsvError(insertError?.message ?? "Could not import questions."); setImporting(false); return; }
    const inserted = data as { id: string }[];
    const { error: keyError } = await supabase.from("quiz_answer_keys").insert(inserted.map((row, index) => ({ question_id: row.id, correct_option: csvPreview[index].correct_option, explanation: csvPreview[index].explanation || null })));
    if (keyError) {
      const ids = inserted.map(row => row.id);
      await supabase.from("quiz_answer_keys").delete().in("question_id", ids);
      await supabase.from("quiz_questions").delete().in("id", ids);
      setCsvError(`${keyError.message} Imported questions were rolled back.`); setImporting(false); return;
    }
    setImporting(false); setImportOpen(false); setCsvPreview([]); await load();
  };

  const validImport = csvPreview.length > 0 && csvPreview.every(item => item.errors.length === 0);
  return <Card title="Questions" action={<div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={downloadTemplate}><Download size={18}/>CSV template</Button><Button variant="secondary" onClick={() => { setCsvPreview([]); setCsvError(""); setImportOpen(true); }}><Upload size={18}/>Import CSV</Button><Button onClick={startNew}><Plus size={18}/>Add</Button></div>}>
    {error && <p role="alert" className="mb-3 flex items-start gap-2 rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]"><AlertCircle size={18}/>{error}</p>}
    {loading ? <div className="space-y-2">{[0,1,2].map(item => <Skeleton key={item} className="h-20 w-full"/>)}</div> : questions.length === 0 ? <EmptyState title="No questions yet" help="Add a question or import a CSV."/> : <div className="space-y-2">{questions.map((question, index) => <div key={question.id} className="rounded-lg border border-[var(--border)] p-3"><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0 flex-1"><p className="font-medium">{index + 1}. {question.question}</p><div className="mt-2 grid gap-1 text-[14px] text-[var(--text-secondary)] sm:grid-cols-2">{optionNames.map(option => { const value = question[`option_${option}` as "option_a" | "option_b" | "option_c" | "option_d"]; const correct = answerKeys[question.id]?.correct_option === option; return <p key={option} className="break-words">{option.toUpperCase()}. {value} {correct && <Badge tone="success"><span className="inline-flex items-center gap-1"><Check size={14}/>Correct</span></Badge>}</p>; })}</div><p className="mt-1 text-[12px] text-[var(--text-muted)]">{question.marks} marks{answerKeys[question.id]?.explanation ? ` · ${answerKeys[question.id].explanation}` : ""}</p></div><div className="flex gap-1"><Button variant="ghost" aria-label="Move up" disabled={index === 0} onClick={() => void reorder(question, -1)}><ArrowUp size={18}/></Button><Button variant="ghost" aria-label="Move down" disabled={index === questions.length - 1} onClick={() => void reorder(question, 1)}><ArrowDown size={18}/></Button><Button variant="secondary" onClick={() => startEdit(question)}>Edit</Button><Button variant="danger" aria-label="Delete question" onClick={() => setDeleteTarget(question)}><Trash2 size={18}/></Button></div></div></div>)}</div>}
    <Modal open={formOpen} onOpenChange={setFormOpen} title={editing ? "Edit question" : "Add question"} description="The correct option is visible to staff only." fullScreen footer={<><Button variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>Cancel</Button><Button type="submit" form="question-form" loading={saving}>{saving ? "Saving…" : "Save question"}</Button></>}>
      <form id="question-form" onSubmit={saveQuestion} className="space-y-4"><Textarea label="Question" required rows={3} value={form.question} onChange={event => setForm(current => ({ ...current, question: event.target.value }))}/><Input label="Option A" required value={form.option_a} onChange={event => setForm(current => ({ ...current, option_a: event.target.value }))}/><Input label="Option B" required value={form.option_b} onChange={event => setForm(current => ({ ...current, option_b: event.target.value }))}/><Input label="Option C" required value={form.option_c} onChange={event => setForm(current => ({ ...current, option_c: event.target.value }))}/><Input label="Option D" required value={form.option_d} onChange={event => setForm(current => ({ ...current, option_d: event.target.value }))}/><Select label="Correct option" value={form.correct_option} onChange={event => setForm(current => ({ ...current, correct_option: event.target.value as Option }))}>{optionNames.map(option => <option key={option} value={option}>{option.toUpperCase()}</option>)}</Select><Textarea label="Explanation (optional)" rows={3} value={form.explanation} onChange={event => setForm(current => ({ ...current, explanation: event.target.value }))}/><Input label="Marks" required type="number" min="0.01" step="any" value={form.marks} onChange={event => setForm(current => ({ ...current, marks: event.target.value }))}/>{error && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{error}</p>}</form>
    </Modal>
    <Modal open={importOpen} onOpenChange={setImportOpen} title="Import questions from CSV" description="Choose a CSV file with the supplied template columns." fullScreen footer={<><Button variant="secondary" onClick={() => setImportOpen(false)} disabled={importing}>Cancel</Button><Button onClick={() => void importQuestions()} loading={importing} disabled={!validImport}>{importing ? "Importing…" : `Import ${csvPreview.length} questions`}</Button></>}>
      <div className="space-y-4"><Input label="CSV file" type="file" accept=".csv,text/csv" onChange={event => void previewCsv(event.target.files?.[0])}/>{csvError && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{csvError}</p>}{csvPreview.length > 0 && <><p className="text-[14px] text-[var(--text-secondary)]">{csvPreview.length} question rows · {validImport ? "Ready to import" : "Fix every row before importing"}</p><div className="max-h-72 space-y-2 overflow-y-auto">{csvPreview.map(item => <Card key={item.row}><p className="font-medium">Row {item.row}: {item.question || "(empty question)"}</p><p className="mt-1 text-[12px] text-[var(--text-secondary)]">{item.errors.length ? item.errors.join(" ") : `Correct: ${item.correct_option.toUpperCase()} · ${item.marks} marks`}</p></Card>)}</div></>}</div>
    </Modal>
    <Modal open={!!deleteTarget} onOpenChange={open => { if (!open) setDeleteTarget(null); }} title="Delete question?" description="This removes the question and its answer key." footer={<><Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" loading={!!deletingId} onClick={() => void removeQuestion()}>Delete</Button></>}>{null}</Modal>
  </Card>;
}
