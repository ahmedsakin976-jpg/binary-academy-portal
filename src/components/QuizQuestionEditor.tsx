import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AlertCircle, ArrowDown, ArrowUp, Check, Clipboard, Plus, Trash2 } from "lucide-react";
import { Badge, Button, Card, EmptyState, Input, Modal, Select, Skeleton, Textarea } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type Option = "a" | "b" | "c" | "d";
type Topic = { id: string; name: string; is_active: boolean; sort_order: number };
type QuizQuestion = { id: string; quiz_id: string; sort_order: number; question: string; option_a: string; option_b: string; option_c: string; option_d: string; marks: number; topic_id: string | null };
type AnswerKey = { question_id: string; correct_option: Option; explanation: string | null };
type QuestionForm = { question: string; option_a: string; option_b: string; option_c: string; option_d: string; correct_option: Option; explanation: string; marks: string; topic_id: string };
type JsonItem = { question: string; options: [string, string, string, string]; correct: Option; explanation: string; marks: number; topic: string; topic_id: string | null; errors: string[] };
const blank: QuestionForm = { question: "", option_a: "", option_b: "", option_c: "", option_d: "", correct_option: "a", explanation: "", marks: "1", topic_id: "" };
const optionNames: Option[] = ["a", "b", "c", "d"];
const exampleJson = JSON.stringify({ questions: [{ question: "What is 2 + 2?", options: ["3", "4", "5", "6"], correct: "b", explanation: "Two plus two equals four.", marks: 1 }] }, null, 2);

export default function QuizQuestionEditor({ quizId }: { quizId: string }) {
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkTopic, setBulkTopic] = useState("");
  const [createMissingTopics, setCreateMissingTopics] = useState(true);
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
  const [jsonText, setJsonText] = useState("");
  const [jsonPreview, setJsonPreview] = useState<JsonItem[]>([]);
  const [jsonError, setJsonError] = useState("");
  const [jsonNotice, setJsonNotice] = useState("");
  const [showExample, setShowExample] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importSuccess, setImportSuccess] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    const [questionResult, topicResult] = await Promise.all([supabase.from("quiz_questions").select("id, quiz_id, sort_order, question, option_a, option_b, option_c, option_d, marks, topic_id").eq("quiz_id", quizId).order("sort_order"), supabase.from("topics").select("id, name, is_active, sort_order").eq("is_active", true).order("sort_order")]);
    const questionData = questionResult.data, questionError = questionResult.error;
    if (questionError || topicResult.error) { setError(questionError?.message ?? topicResult.error?.message ?? "Could not load topics."); setLoading(false); return; }
    setTopics((topicResult.data ?? []) as Topic[]);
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
    setForm({ question: question.question, option_a: question.option_a, option_b: question.option_b, option_c: question.option_c, option_d: question.option_d, correct_option: key?.correct_option ?? "a", explanation: key?.explanation ?? "", marks: String(question.marks), topic_id: question.topic_id ?? "" });
    setError(""); setFormOpen(true);
  };
  const saveQuestion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(""); setSaving(true);
    const marks = Number(form.marks);
    if (!Number.isFinite(marks) || marks <= 0) { setError("Marks must be greater than zero."); setSaving(false); return; }
    const values = { question: form.question.trim(), option_a: form.option_a.trim(), option_b: form.option_b.trim(), option_c: form.option_c.trim(), option_d: form.option_d.trim(), marks, topic_id: form.topic_id || null };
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

  const checkJson = () => {
    setJsonError(""); setJsonNotice(""); setJsonPreview([]);
    let source = jsonText.replace(/^\uFEFF/, "").trim();
    source = source.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    let decoded: unknown;
    try { decoded = JSON.parse(source); }
    catch (parseError) {
      const parserMessage = parseError instanceof Error ? parseError.message : "The JSON could not be read.";
      setJsonError(`${parserMessage} Check for a missing quote, comma or bracket.`); return;
    }
    const entries = Array.isArray(decoded) ? decoded : decoded && typeof decoded === "object" && Array.isArray((decoded as { questions?: unknown }).questions) ? (decoded as { questions: unknown[] }).questions : null;
    if (!entries) { setJsonError('JSON must be an array of questions or an object with a "questions" array.'); return; }
    if (entries.length > 200) setJsonError("A maximum of 200 questions can be imported at once.");
    const preview: JsonItem[] = entries.map((entry, index) => {
      const errors: string[] = [];
      const item = entry && typeof entry === "object" && !Array.isArray(entry) ? entry as Record<string, unknown> : {};
      const question = typeof item.question === "string" ? item.question.trim() : "";
      if (!question) errors.push(`Question ${index + 1}: question must be a non-empty string`);
      const rawOptions = Array.isArray(item.options) ? item.options : [];
      if (rawOptions.length !== 4 || rawOptions.some(option => typeof option !== "string" || !option.trim())) errors.push(`Question ${index + 1}: options must contain exactly 4 non-empty strings`);
      const options = [0, 1, 2, 3].map(optionIndex => typeof rawOptions[optionIndex] === "string" ? rawOptions[optionIndex].trim() : "") as [string, string, string, string];
      const correctText = typeof item.correct === "string" ? item.correct.toLowerCase().trim() : "";
      if (!optionNames.includes(correctText as Option)) errors.push(`Question ${index + 1}: correct must be a, b, c, or d`);
      const marks = item.marks === undefined ? 1 : item.marks;
      if (typeof marks !== "number" || !Number.isFinite(marks) || marks <= 0) errors.push(`Question ${index + 1}: marks must be a number above 0`);
      if (item.explanation !== undefined && typeof item.explanation !== "string") errors.push(`Question ${index + 1}: explanation must be a string`);
      if (item.topic !== undefined && typeof item.topic !== "string") errors.push(`Question ${index + 1}: topic must be a string`);
      const topic = typeof item.topic === "string" ? item.topic.trim() : "";
      const normalizedTopic = topic.toLowerCase().replace(/\\s+/g, " ");
      const matchedTopic = topics.find(existing => existing.name.trim().toLowerCase().replace(/\\s+/g, " ") === normalizedTopic);
      return { question, options, correct: optionNames.includes(correctText as Option) ? correctText as Option : "a", explanation: typeof item.explanation === "string" ? item.explanation.trim() : "", marks: typeof marks === "number" ? marks : 1, topic, topic_id: matchedTopic?.id ?? null, errors };
    });
    const seen = new Set<string>();
    const duplicates = preview.filter(item => { const key = item.question; if (!key || !seen.has(key)) { if (key) seen.add(key); return false; } return true; }).length;
    setJsonPreview(preview);
    if (duplicates) setJsonNotice(`${duplicates} exact duplicate question${duplicates === 1 ? "" : "s"} found. This is a warning; duplicates can still be imported.`);
  };

  const importQuestions = async () => {
    if (!jsonPreview.length || jsonPreview.some(item => item.errors.length) || jsonPreview.length > 200) return;
    setImporting(true); setJsonError(""); setImportSuccess("");
    const insertedIds: string[] = [];
    const topicIds = new Map(topics.map(topic => [topic.name.trim().toLowerCase().replace(/\\s+/g, " "), topic.id]));
    const missingNames = [...new Set(jsonPreview.map(item => item.topic.trim()).filter(Boolean).filter(topic => !topicIds.has(topic.toLowerCase().replace(/\\s+/g, " "))))];
    if (createMissingTopics && missingNames.length) {
      const { data: createdTopics, error: topicError } = await supabase.from("topics").insert(missingNames.map((name, index) => ({ name, sort_order: topics.length + index + 1, is_active: true }))).select("id, name");
      if (topicError) { setJsonError(topicError.message); setImporting(false); return; }
      (createdTopics ?? []).forEach(topic => topicIds.set(topic.name.trim().toLowerCase().replace(/\\s+/g, " "), topic.id));
    }
    let nextOrder = questions.reduce((highest, question) => Math.max(highest, question.sort_order), 0) + 1;
    for (let offset = 0; offset < jsonPreview.length; offset += 50) {
      const chunk = jsonPreview.slice(offset, offset + 50);
      const { data, error: questionError } = await supabase.from("quiz_questions").insert(chunk.map((item, index) => ({ quiz_id: quizId, sort_order: nextOrder + index, question: item.question, option_a: item.options[0], option_b: item.options[1], option_c: item.options[2], option_d: item.options[3], marks: item.marks, topic_id: topicIds.get(item.topic.trim().toLowerCase().replace(/\\s+/g, " ")) ?? null }))).select("id");
      if (questionError || !data) {
        if (insertedIds.length) {
          await supabase.from("quiz_answer_keys").delete().in("question_id", insertedIds);
          await supabase.from("quiz_questions").delete().in("id", insertedIds);
        }
        const message = questionError?.message ?? "Could not import questions.";
        setJsonError(/attempt/i.test(message) ? "This quiz has already been started by students, so questions can no longer be changed." : message);
        setImporting(false); return;
      }
      const newRows = data as { id: string }[];
      insertedIds.push(...newRows.map(row => row.id));
      const { error: keyError } = await supabase.from("quiz_answer_keys").insert(newRows.map((row, index) => ({ question_id: row.id, correct_option: chunk[index].correct, explanation: chunk[index].explanation || null })));
      if (keyError) {
        await supabase.from("quiz_answer_keys").delete().in("question_id", insertedIds);
        await supabase.from("quiz_questions").delete().in("id", insertedIds);
        setJsonError(/attempt/i.test(keyError.message) ? "This quiz has already been started by students, so questions can no longer be changed." : keyError.message);
        setImporting(false); return;
      }
      nextOrder += chunk.length;
    }
    setImportSuccess(`${jsonPreview.length} questions imported`);
    setImporting(false); await load();
  };

  const setSelectedTopic = async () => {
    if (!selectedIds.length) return;
    setSaving(true); setError("");
    const { error: topicError } = await supabase.from("quiz_questions").update({ topic_id: bulkTopic || null }).in("id", selectedIds);
    if (topicError) setError(topicError.message); else { setSelectedIds([]); await load(); }
    setSaving(false);
  };
  const validCount = jsonPreview.filter(item => item.errors.length === 0).length;
  const invalidCount = jsonPreview.length - validCount;
  const totalMarks = jsonPreview.reduce((total, item) => total + (item.errors.length === 0 ? item.marks : 0), 0);
  const validImport = jsonPreview.length > 0 && invalidCount === 0 && jsonPreview.length <= 200;
  return <Card title="Questions" action={<div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => { setJsonPreview([]); setJsonError(""); setJsonNotice(""); setImportSuccess(""); setImportOpen(true); }}><Clipboard size={18}/>Add questions from JSON</Button><Button onClick={startNew}><Plus size={18}/>Add</Button></div>}>
    {error && <p role="alert" className="mb-3 flex items-start gap-2 rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]"><AlertCircle size={18}/>{error}</p>}
    {loading ? <div className="space-y-2">{[0,1,2].map(item => <Skeleton key={item} className="h-20 w-full"/>)}</div> : questions.length === 0 ? <EmptyState title="No questions yet" help="Add a question or paste JSON to import."/> : <div className="space-y-2">{selectedIds.length > 0 && <div className="flex flex-wrap items-end gap-2 rounded-lg bg-[var(--surface-subtle)] p-3"><Select label="Set topic for selected" value={bulkTopic} onChange={event => setBulkTopic(event.target.value)}><option value="">No topic</option>{topics.map(topic => <option key={topic.id} value={topic.id}>{topic.name}</option>)}</Select><Button loading={saving} onClick={() => void setSelectedTopic()}>Apply to {selectedIds.length}</Button></div>}{questions.map((question, index) => <div key={question.id} className="rounded-lg border border-[var(--border)] p-3"><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><input type="checkbox" aria-label={`Select question ${index + 1}`} checked={selectedIds.includes(question.id)} onChange={event => setSelectedIds(ids => event.target.checked ? [...ids, question.id] : ids.filter(id => id !== question.id))}/><p className="font-medium">{index + 1}. {question.question}</p>{question.topic_id && <Badge tone="neutral">{topics.find(topic => topic.id === question.topic_id)?.name ?? "Topic"}</Badge>}</div><div className="mt-2 grid gap-1 text-[14px] text-[var(--text-secondary)] sm:grid-cols-2">{optionNames.map(option => { const value = question[`option_${option}` as "option_a" | "option_b" | "option_c" | "option_d"]; const correct = answerKeys[question.id]?.correct_option === option; return <p key={option} className="break-words">{option.toUpperCase()}. {value} {correct && <Badge tone="success"><span className="inline-flex items-center gap-1"><Check size={14}/>Correct</span></Badge>}</p>; })}</div><p className="mt-1 text-[12px] text-[var(--text-muted)]">{question.marks} marks{answerKeys[question.id]?.explanation ? ` · ${answerKeys[question.id].explanation}` : ""}</p></div><div className="flex gap-1"><Button variant="ghost" aria-label="Move up" disabled={index === 0} onClick={() => void reorder(question, -1)}><ArrowUp size={18}/></Button><Button variant="ghost" aria-label="Move down" disabled={index === questions.length - 1} onClick={() => void reorder(question, 1)}><ArrowDown size={18}/></Button><Button variant="secondary" onClick={() => startEdit(question)}>Edit</Button><Button variant="danger" aria-label="Delete question" onClick={() => setDeleteTarget(question)}><Trash2 size={18}/></Button></div></div></div>)}</div>}
    <Modal open={formOpen} onOpenChange={setFormOpen} title={editing ? "Edit question" : "Add question"} description="The correct option is visible to staff only." fullScreen footer={<><Button variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>Cancel</Button><Button type="submit" form="question-form" loading={saving}>{saving ? "Saving…" : "Save question"}</Button></>}>
      <form id="question-form" onSubmit={saveQuestion} className="space-y-4"><Textarea label="Question" required rows={3} value={form.question} onChange={event => setForm(current => ({ ...current, question: event.target.value }))}/><Input label="Option A" required value={form.option_a} onChange={event => setForm(current => ({ ...current, option_a: event.target.value }))}/><Input label="Option B" required value={form.option_b} onChange={event => setForm(current => ({ ...current, option_b: event.target.value }))}/><Input label="Option C" required value={form.option_c} onChange={event => setForm(current => ({ ...current, option_c: event.target.value }))}/><Input label="Option D" required value={form.option_d} onChange={event => setForm(current => ({ ...current, option_d: event.target.value }))}/><Select label="Correct option" value={form.correct_option} onChange={event => setForm(current => ({ ...current, correct_option: event.target.value as Option }))}>{optionNames.map(option => <option key={option} value={option}>{option.toUpperCase()}</option>)}</Select><Select label="Topic" value={form.topic_id} onChange={event => setForm(current => ({ ...current, topic_id: event.target.value }))}><option value="">No topic</option>{topics.map(topic => <option key={topic.id} value={topic.id}>{topic.name}</option>)}</Select><Textarea label="Explanation (optional)" rows={3} value={form.explanation} onChange={event => setForm(current => ({ ...current, explanation: event.target.value }))}/><Input label="Marks" required type="number" min="0.01" step="any" value={form.marks} onChange={event => setForm(current => ({ ...current, marks: event.target.value }))}/>{error && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{error}</p>}</form>
    </Modal>
    <Modal open={importOpen} onOpenChange={setImportOpen} title="Paste questions from JSON" description="Paste a JSON array or an object containing a questions array." fullScreen footer={<><Button variant="secondary" onClick={() => setImportOpen(false)} disabled={importing}>Close</Button><Button onClick={() => void importQuestions()} loading={importing} disabled={!validImport}>{importing ? "Importing…" : `Import ${jsonPreview.length} questions`}</Button></>}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3"><Button variant="secondary" disabled={importing} onClick={async () => { setJsonNotice(""); try { setJsonText(await navigator.clipboard.readText()); } catch { setJsonNotice("Clipboard access was blocked by your browser. Paste directly into the text area instead."); } }}><Clipboard size={18}/>Paste from clipboard</Button><Button variant="ghost" disabled={importing} onClick={() => { setJsonText(""); setJsonPreview([]); setJsonError(""); setJsonNotice(""); }}>Clear</Button><button type="button" className="text-[14px] text-[var(--accent-700)] underline" onClick={() => setShowExample(value => !value)}>{showExample ? "Hide example" : "Show example"}</button></div>
        <Textarea aria-label="JSON questions" rows={12} spellCheck={false} autoCapitalize="off" autoCorrect="off" className="min-h-[320px] font-mono text-[16px]" value={jsonText} onChange={event => { setJsonText(event.target.value); setJsonPreview([]); setJsonError(""); setJsonNotice(""); }} />
        {showExample && <div className="rounded-lg border border-[var(--border)] p-3"><p className="mb-2 text-[14px] font-medium">Copy this sample JSON:</p><pre className="overflow-x-auto whitespace-pre-wrap break-words font-mono text-[14px]">{exampleJson}</pre></div>}
        <Button variant="secondary" onClick={checkJson} disabled={importing}>Check JSON</Button>
        {jsonNotice && <p role="status" className="rounded-lg bg-[var(--surface-subtle)] p-3 text-[14px] text-[var(--text-secondary)]">{jsonNotice}</p>}
        {jsonError && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{jsonError}</p>}
        {importSuccess && <p role="status" className="rounded-lg bg-[var(--status-success-bg)] p-3 text-[14px] text-[var(--status-success-text)]">{importSuccess}</p>}
        {jsonPreview.length > 0 && <><p className="text-[14px] text-[var(--text-secondary)]">{validCount} valid · {invalidCount} invalid · {totalMarks} total marks</p><div className="space-y-2">{jsonPreview.map((item, index) => <Card key={`${index}-${item.question}`} title={`Question ${index + 1}`}><p className="font-medium">{item.question || "(empty question)"}</p><div className="mt-2 grid gap-1 text-[14px] text-[var(--text-secondary)] sm:grid-cols-2">{item.options.map((option, optionIndex) => <p key={optionIndex} className={`break-words ${optionNames[optionIndex] === item.correct ? "font-semibold text-[var(--status-success-text)]" : ""}`}>{optionNames[optionIndex].toUpperCase()}. {option || "(empty)"}{optionNames[optionIndex] === item.correct ? " ✓ Correct" : ""}</p>)}</div><p className="mt-2 text-[12px] text-[var(--text-muted)]">{item.marks} marks{item.explanation ? ` · ${item.explanation}` : ""}</p>{item.errors.length > 0 && <p role="alert" className="mt-2 text-[14px] text-[var(--status-danger-text)]">{item.errors.join("; ")}</p>}</Card>)}</div></>}
      </div>
    </Modal>
    <Modal open={!!deleteTarget} onOpenChange={open => { if (!open) setDeleteTarget(null); }} title="Delete question?" description="This removes the question and its answer key." footer={<><Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" loading={!!deletingId} onClick={() => void removeQuestion()}>Delete</Button></>}>{null}</Modal>
  </Card>;
}
