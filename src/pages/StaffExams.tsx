import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { AlertCircle, Download, Pencil, Plus, Save, Trophy } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Badge, Button, Card, Checkbox, EmptyState, Input, Modal, PageHeader, ResponsiveList, Select, Skeleton } from "@/components/design-system";
import { formatDhakaDate } from "@/lib/dhakaDate";
import { supabase } from "@/lib/supabase";

type Role = "admin" | "teacher";
type Batch = { id: string; name: string };
type Topic = { id: string; name: string; is_active: boolean; sort_order: number };
type Exam = { id: string; batch_id: string; title: string; exam_date: string; total_marks: number; published: boolean; topic_id: string | null; exam_type: "mcq" | "written" | "practical" | "mixed" };
type Roster = { batch_id: string; student_id: string; full_name: string; phone: string };
type SavedResult = { id: string; exam_id: string; student_id: string; marks: number | null; is_absent: boolean; note: string | null };
type MarkRow = { student_id: string; full_name: string; phone: string; marks: string; is_absent: boolean; note: string | null };
type RankedRow = MarkRow & { numericMarks: number; rank: number };
type ExamForm = { batch_id: string; title: string; exam_date: string; total_marks: string; topic_id: string; exam_type: Exam["exam_type"] };
const emptyExam: ExamForm = { batch_id: "", title: "", exam_date: "", total_marks: "100", topic_id: "", exam_type: "mixed" };
function csvCell(value: string | number) { let text = String(value ?? ""); if (/^[=+\-@]/.test(text)) text = `'${text}`; return `"${text.replace(/"/g, '""')}"`; }

export default function StaffExams() {
  const { user, profile, loading: authLoading } = useAuth();
  const rolePath = useLocation().pathname.startsWith("/admin") ? "admin" : "teacher";
  const [batches, setBatches] = useState<Batch[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [batchId, setBatchId] = useState("");
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [roster, setRoster] = useState<Roster[]>([]);
  const [marks, setMarks] = useState<MarkRow[]>([]);
  const [savedMarks, setSavedMarks] = useState<MarkRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [marksLoading, setMarksLoading] = useState(false);
  const [savingMarks, setSavingMarks] = useState(false);
  const [savingExam, setSavingExam] = useState(false);
  const [error, setError] = useState("");
  const [examModal, setExamModal] = useState(false);
  const [examForm, setExamForm] = useState<ExamForm>(emptyExam);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [publishTarget, setPublishTarget] = useState<Exam | null>(null);
  const [publishSaving, setPublishSaving] = useState(false);

  const loadBatches = useCallback(async () => {
    const [batchResult, topicResult] = await Promise.all([supabase.from("batches").select("id, name").order("name"), supabase.from("topics").select("id, name, is_active, sort_order").eq("is_active", true).order("sort_order")]);
    if (batchResult.error || topicResult.error) setError(batchResult.error?.message ?? topicResult.error?.message ?? "Could not load form data.");
    else { const rows = (batchResult.data ?? []) as Batch[]; setBatches(rows); setTopics((topicResult.data ?? []) as Topic[]); setBatchId(current => current || rows[0]?.id || ""); }
  }, []);
  const loadExams = useCallback(async () => {
    if (!batchId) { setExams([]); setSelectedExam(null); setLoading(false); return; }
    setLoading(true); setError("");
    const { data, error: queryError } = await supabase.from("exams").select("id, batch_id, title, exam_date, total_marks, published, topic_id, exam_type").eq("batch_id", batchId).order("exam_date", { ascending: false });
    if (queryError) setError(queryError.message);
    else {
      const rows = (data ?? []) as Exam[];
      setExams(rows);
      setSelectedExam(current => current?.batch_id === batchId ? rows.find(row => row.id === current.id) ?? null : null);
    }
    setLoading(false);
  }, [batchId]);
  const loadMarks = useCallback(async (exam: Exam) => {
    setMarksLoading(true); setError(""); setRoster([]); setMarks([]); setSavedMarks([]);
    const [rosterResult, resultResult] = await Promise.all([
      supabase.from("batch_roster").select("batch_id, student_id, full_name, phone").eq("batch_id", exam.batch_id).order("full_name"),
      supabase.from("exam_results").select("id, exam_id, student_id, marks, is_absent, note").eq("exam_id", exam.id),
    ]);
    if (rosterResult.error || resultResult.error) { setError(rosterResult.error?.message ?? resultResult.error?.message ?? "Could not load exam marks."); setMarksLoading(false); return; }
    const rosterRows = (rosterResult.data ?? []) as Roster[];
    const savedRows = (resultResult.data ?? []) as SavedResult[];
    setRoster(rosterRows);
    const loadedMarks = rosterRows.map(student => {
      const saved = savedRows.find(row => row.student_id === student.student_id);
      return { student_id: student.student_id, full_name: student.full_name, phone: student.phone, marks: saved?.marks == null ? "" : String(saved.marks), is_absent: saved?.is_absent ?? false, note: saved?.note ?? null };
    });
    setMarks(loadedMarks);
    setSavedMarks(loadedMarks);
    setMarksLoading(false);
  }, []);
  useEffect(() => { if (profile?.role === rolePath) void loadBatches(); }, [profile?.role, rolePath, loadBatches]);
  useEffect(() => { if (profile?.role === rolePath) void loadExams(); }, [profile?.role, rolePath, loadExams]);
  useEffect(() => { if (selectedExam && profile?.role === rolePath) void loadMarks(selectedExam); }, [selectedExam, profile?.role, rolePath, loadMarks]);

  const ranked = useMemo(() => {
    const rows = savedMarks.filter(row => !row.is_absent && row.marks.trim() !== "" && Number.isFinite(Number(row.marks))).map(row => ({ ...row, numericMarks: Number(row.marks), rank: 0 })).sort((a, b) => b.numericMarks - a.numericMarks || a.full_name.localeCompare(b.full_name));
    let lastMarks: number | null = null; let rank = 0;
    return rows.map((row, index) => { if (row.numericMarks !== lastMarks) rank = index + 1; lastMarks = row.numericMarks; return { ...row, rank }; });
  }, [savedMarks]);
  const average = ranked.length ? ranked.reduce((total, row) => total + row.numericMarks, 0) / ranked.length : null;
  const rankByStudent = new Map(ranked.map(row => [row.student_id, row.rank]));
  const resultRows = savedMarks.map(row => ({ ...row, marksLabel: row.is_absent ? "Absent" : row.marks.trim() ? `${row.marks} / ${selectedExam?.total_marks ?? "—"}` : "Missing", rankLabel: rankByStudent.has(row.student_id) ? `#${rankByStudent.get(row.student_id)}` : "—" }));
  const enteredCount = marks.filter(row => row.is_absent || row.marks.trim() !== "").length;
  const missingCount = Math.max(0, roster.length - enteredCount);

  if (authLoading) return <><Skeleton className="mx-auto h-64 max-w-5xl"/></>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== rolePath) return <Navigate to={`/${profile.role}`} replace/>;

  const startCreate = () => { setEditingExam(null); setExamForm({ ...emptyExam, batch_id: batchId }); setError(""); setExamModal(true); };
  const startEdit = (exam: Exam) => { setEditingExam(exam); setExamForm({ batch_id: exam.batch_id, title: exam.title, exam_date: exam.exam_date.slice(0, 10), total_marks: String(exam.total_marks), topic_id: exam.topic_id ?? "", exam_type: exam.exam_type ?? "mixed" }); setError(""); setExamModal(true); };
  const saveExam = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(""); setSavingExam(true);
    const totalMarks = Number(examForm.total_marks);
    if (!Number.isFinite(totalMarks) || totalMarks <= 0) { setError("Total marks must be greater than zero."); setSavingExam(false); return; }
    const values = { batch_id: examForm.batch_id, title: examForm.title.trim(), exam_date: examForm.exam_date, total_marks: totalMarks, topic_id: examForm.topic_id || null, exam_type: examForm.exam_type };
    const result = editingExam ? await supabase.from("exams").update(values).eq("id", editingExam.id) : await supabase.from("exams").insert({ ...values, published: false });
    if (result.error) { setError(result.error.message); setSavingExam(false); return; }
    setSavingExam(false); setExamModal(false); await loadExams();
  };
  const updateMark = (studentId: string, update: Partial<Pick<MarkRow, "marks" | "is_absent">>) => setMarks(rows => rows.map(row => row.student_id === studentId ? { ...row, ...update, ...(update.is_absent ? { marks: "" } : {}) } : row));
  const saveMarks = async () => {
    if (!selectedExam) return;
    setSavingMarks(true); setError("");
    const invalid = marks.find(row => !row.is_absent && row.marks.trim() !== "" && !Number.isFinite(Number(row.marks)));
    if (invalid) { setError(`Enter a valid mark for ${invalid.full_name}.`); setSavingMarks(false); return; }
    const rows = marks.map(row => ({ exam_id: selectedExam.id, student_id: row.student_id, marks: row.is_absent || row.marks.trim() === "" ? null : Number(row.marks), is_absent: row.is_absent, note: row.note }));
    const { error: saveError } = await supabase.from("exam_results").upsert(rows, { onConflict: "exam_id,student_id" });
    if (saveError) setError(saveError.message);
    else await loadMarks(selectedExam);
    setSavingMarks(false);
  };
  const publish = async () => {
    if (!publishTarget) return;
    setPublishSaving(true); setError("");
    const { error: publishError } = await supabase.from("exams").update({ published: !publishTarget.published }).eq("id", publishTarget.id);
    if (publishError) setError(publishError.message);
    else {
      setExams(rows => rows.map(row => row.id === publishTarget.id ? { ...row, published: !publishTarget.published } : row));
      setSelectedExam(current => current?.id === publishTarget.id ? { ...current, published: !publishTarget.published } : current);
    }
    setPublishSaving(false); setPublishTarget(null);
  };
  const exportCsv = () => {
    if (!selectedExam) return;
    const rankMap = new Map(ranked.map(row => [row.student_id, row.rank]));
    const csvRows = [["Student", "Phone", "Marks", "Total marks", "Rank", "Status", "Note"], ...savedMarks.map(row => [row.full_name, row.phone, row.is_absent ? "" : row.marks, selectedExam.total_marks, rankMap.get(row.student_id) ?? "", row.is_absent ? "Absent" : row.marks.trim() ? "Entered" : "Missing", row.note ?? ""] as (string | number)[])];
    const csv = csvRows.map(row => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `${selectedExam.title.replace(/[^a-zA-Z0-9-]+/g, "-")}-results.csv`; anchor.click(); URL.revokeObjectURL(url);
  };

  return <><div className="mx-auto max-w-[1120px] space-y-5 px-4 py-5 md:px-6 md:py-8 lg:px-8">
    <PageHeader title="Exams" actions={<Button onClick={startCreate} disabled={!batches.length}><Plus size={20}/>Create exam</Button>}/>
    {error && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{error}</p>}
    <Card><Select label="Batch" value={batchId} onChange={event => { setBatchId(event.target.value); setSelectedExam(null); }}><option value="">Choose a batch</option>{batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}</Select></Card>
    {loading ? <div className="space-y-3">{[0,1,2].map(item => <Skeleton key={item} className="h-24 w-full"/>)}</div> : !batchId ? <EmptyState title="Choose a batch" help="Select a batch to manage exams."/> : exams.length === 0 ? <EmptyState title="No exams yet" help="Create an exam for this batch." action={<Button onClick={startCreate}><Plus size={20}/>Create exam</Button>}/> : <div className="grid gap-4 lg:grid-cols-[minmax(260px,.8fr)_minmax(0,1.2fr)]"><div className="space-y-3">{exams.map(exam => <Card key={exam.id} className="space-y-3"><button type="button" onClick={() => setSelectedExam(exam)} className="min-h-11 w-full text-left"><span className="block text-[16px] font-semibold">{exam.title}</span><span className="text-[14px] text-[var(--text-secondary)]">{formatDhakaDate(exam.exam_date)} · {exam.total_marks} marks</span></button><div className="flex items-center justify-between gap-2"><Badge tone={exam.published ? "success" : "neutral"}>{exam.published ? "Published" : "Draft"}</Badge><Button variant="secondary" aria-label={`Edit ${exam.title}`} onClick={() => startEdit(exam)}><Pencil size={18}/></Button></div></Card>)}</div>
      {selectedExam ? <Card title={selectedExam.title} action={<div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={exportCsv}><Download size={18}/>CSV</Button><Button variant={selectedExam.published ? "secondary" : "primary"} onClick={() => setPublishTarget(selectedExam)}><Trophy size={18}/>{selectedExam.published ? "Unpublish" : "Publish results"}</Button></div>}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><p className="text-[14px] text-[var(--text-secondary)]">{enteredCount} entered · {missingCount} missing · Average {average === null ? "—" : average.toFixed(2)}</p><Button onClick={() => void saveMarks()} disabled={marksLoading || savingMarks} loading={savingMarks}><Save size={18}/>Save marks</Button></div>
        {marksLoading ? <div className="space-y-2">{[0,1,2].map(item => <Skeleton key={item} className="h-16 w-full"/>)}</div> : roster.length === 0 ? <EmptyState title="No students in this batch" help="The batch roster is currently empty."/> : <>
          <ResponsiveList rows={resultRows} rowKey={row => row.student_id} primary="full_name" columns={[{ key: "full_name", label: "Student" }, { key: "phone", label: "Phone" }, { key: "marksLabel", label: "Marks" }, { key: "rankLabel", label: "Rank", align: "right" }]} empty="No marks entered yet."/>
          <div className="mt-4 space-y-2">{marks.map(row => <div key={row.student_id} className="grid gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 sm:grid-cols-[minmax(0,1fr)_8rem_8rem]"><div className="min-w-0"><p className="break-words font-medium">{row.full_name}</p><p className="text-[12px] text-[var(--text-muted)]">{row.phone}</p></div><Input aria-label={`Marks for ${row.full_name}`} type="number" min="0" step="any" disabled={row.is_absent} value={row.marks} onChange={event => updateMark(row.student_id, { marks: event.target.value })} placeholder="Marks"/><Checkbox label="Absent" checked={row.is_absent} onChange={event => updateMark(row.student_id, { is_absent: event.target.checked })}/></div>)}</div>
        </>}
      </Card> : <EmptyState title="Select an exam" help="Choose an exam to enter marks and view results."/>}</div>}
  </div>
  <Modal open={examModal} onOpenChange={setExamModal} title={editingExam ? "Edit exam" : "Create exam"} description="Set exam batch, date, and total marks." footer={<><Button variant="secondary" onClick={() => setExamModal(false)} disabled={savingExam}>Cancel</Button><Button type="submit" form="exam-form" loading={savingExam}>{savingExam ? "Saving…" : "Save exam"}</Button></>}>
    <form id="exam-form" onSubmit={saveExam} className="space-y-4"><Select label="Batch" required value={examForm.batch_id} onChange={event => setExamForm(current => ({ ...current, batch_id: event.target.value }))}><option value="">Choose a batch</option>{batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}</Select><Input label="Title" required value={examForm.title} onChange={event => setExamForm(current => ({ ...current, title: event.target.value }))}/><Input label="Exam date" required type="date" value={examForm.exam_date} onChange={event => setExamForm(current => ({ ...current, exam_date: event.target.value }))}/><Select label="Exam type" value={examForm.exam_type} onChange={event => setExamForm(current => ({ ...current, exam_type: event.target.value as Exam["exam_type"] }))}><option value="mcq">MCQ</option><option value="written">Written</option><option value="practical">Practical</option><option value="mixed">Mixed</option></Select><Select label="Topic (only if this exam covers one chapter)" value={examForm.topic_id} onChange={event => setExamForm(current => ({ ...current, topic_id: event.target.value }))}><option value="">No single topic</option>{topics.map(topic => <option key={topic.id} value={topic.id}>{topic.name}</option>)}</Select><Input label="Total marks" required type="number" min="0.01" step="any" value={examForm.total_marks} onChange={event => setExamForm(current => ({ ...current, total_marks: event.target.value }))}/>{error && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{error}</p>}</form>
  </Modal>
  <Modal open={!!publishTarget} onOpenChange={open => { if (!open) setPublishTarget(null); }} title={publishTarget?.published ? "Unpublish results?" : "Publish results?"} description={publishTarget?.published ? "Students will no longer see these results." : "Students will be able to see these published results."} footer={<><Button variant="secondary" onClick={() => setPublishTarget(null)}>Cancel</Button><Button loading={publishSaving} onClick={() => void publish()}>{publishTarget?.published ? "Unpublish" : "Publish"}</Button></>}>{null}</Modal>
  </>;
}
