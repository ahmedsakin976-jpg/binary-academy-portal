import { useCallback, useEffect, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, BookOpenCheck, CalendarCheck2, ClipboardCheck, Sparkles } from "lucide-react";
import { Badge, BadgeTone, Button, Card, ConfirmDialog, EmptyState, Input, Modal, SegmentedControl, Select, Skeleton, Textarea, Toggle } from "@/components/design-system";
import { useAuth } from "@/auth/AuthContext";
import { supabase } from "@/lib/supabase";

export type Audience = "staff" | "student" | "guardian";
type IndexData = { index: number | null; band: string; enough_data: boolean; exam: number | null; quiz: number | null; attendance: number | null; consistency: number | null; quiz_participation: number | null; attendance_regularity: number | null; exam_count: number; quiz_taken: number; quiz_total: number; attendance_days: number; attendance_counts: { present: number; late: number; absent: number; excused: number }; focus: string | null; trend: string; trend_change: number | null; last30_index: number | null; prev30_index: number | null; window_days: number };
type History = { week_end: string; index_score: number | null; exam_pct: number | null; quiz_pct: number | null; attendance_pct: number | null; consistency_pct: number | null };
type Topic = { topic_id: string; topic_name: string; answered: number; accuracy: number | null; avg_seconds: number | null; exam_count: number; exam_avg: number | null; combined: number | null };
type ExamType = { exam_type: string; exam_count: number; avg_percent: number | null };
type Mistakes = { answered: number; accuracy: number | null; easy_total: number; easy_wrong: number; hard_total: number; hard_correct: number; timeouts: number; avg_seconds: number | null; avg_seconds_correct: number | null };
const val = (value: number | null | undefined) => value == null ? "No data yet" : `${value.toFixed(1)}%`;
const dateLabel = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", timeZone: "Asia/Dhaka" }).format(new Date(`${iso.slice(0, 10)}T00:00:00+06:00`));
const request = async <T,>(rpc: string, args: Record<string, unknown>) => {
  const { data, error } = await supabase.rpc(rpc, args);
  if (error) throw new Error(error.message);
  return data as T;
};
function useRpc<T>(rpc: string, args: Record<string, unknown>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  useEffect(() => { let active = true; setLoading(true); setError(""); request<T>(rpc, args).then(result => { if (active) setData(result); }).catch(issue => { if (active) setError(issue instanceof Error ? issue.message : "Could not load insights."); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, deps);
  return { data, loading, error };
}
function Status({ loading, error, retry }: { loading: boolean; error: string; retry: () => void }) { if (loading) return <Skeleton className="h-36 w-full"/>; return error ? <div role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-4 text-sm text-[var(--status-danger-text)]">{error}<Button variant="ghost" onClick={retry}>Retry</Button></div> : null; }
const bandLabel = (band: string, audience: Audience) => band === "strong" ? "Strong" : band === "on_track" ? "On track" : audience === "staff" ? "Needs attention" : "Needs focus";
const focusMessages: Record<string, string> = { exam: "Exam results are the area to lift next", quiz: "Quiz results are the area to lift next", attendance: "Attendance is the area to lift next", consistency: "Regular quiz taking and attendance is the area to lift next" };
export function IndexSummaryCard({ studentId, audience }: { studentId: string; audience: Audience }) {
  const [days, setDays] = useState(90);
  const { data, loading, error } = useRpc<IndexData>("student_index", { p_student_id: studentId, p_days: days }, [studentId, days]);
  if (loading || error || !data) return <section className="rounded-[2.5rem] bg-gradient-to-br from-slate-900 to-slate-800 p-8 text-white shadow-2xl"><h2 className="text-sm font-bold uppercase tracking-[0.2em] text-slate-300">Learning index</h2><div className="mt-5"><Status loading={loading} error={error} retry={() => setDays(value => value)}/></div></section>;
  const dataLine = `Based on ${data.exam_count} exams, ${data.quiz_taken} quizzes, ${data.attendance_days} class days.`;
  const trend = data.trend === "up" ? `Improving: +${Math.abs(data.trend_change ?? 0).toFixed(1)} points in the last 30 days` : data.trend === "down" ? `Dipped: -${Math.abs(data.trend_change ?? 0).toFixed(1)} points` : data.trend === "steady" ? "Steady" : "Not enough history yet";
  const bandStyle = data.band === "strong" ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-300" : data.band === "on_track" ? "border-sky-400/50 bg-sky-400/15 text-sky-200" : "border-amber-400/50 bg-amber-400/15 text-amber-200";
  const metrics = [
    { title: "Exams · 40%", value: val(data.exam), detail: `${data.exam_count} exams`, icon: BookOpenCheck },
    { title: "Quizzes · 25%", value: val(data.quiz), detail: `${data.quiz_taken} taken`, icon: ClipboardCheck },
    { title: "Attendance · 20%", value: val(data.attendance), detail: `${data.attendance_days} class days`, icon: CalendarCheck2 },
    { title: "Consistency · 15%", value: val(data.consistency), detail: `${data.quiz_taken} of ${data.quiz_total} quizzes`, icon: Activity },
  ];
  return <section className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-slate-900 to-slate-800 p-6 text-white shadow-2xl sm:p-8">
    <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-teal-400/10 blur-3xl"/>
    <div className="relative flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.22em] text-slate-300">Learning index</p><p className="mt-2 text-sm text-slate-400">A snapshot of your learning journey</p></div><Select aria-label="Index window" value={days} onChange={event => setDays(Number(event.target.value))} className="min-h-10 w-auto border-slate-600 bg-slate-800 text-white focus:ring-teal-400"><option value={30}>30 days</option><option value={90}>90 days</option><option value={180}>180 days</option></Select></div>
    {!data.enough_data && <p className="relative mt-5 rounded-2xl border border-slate-700 bg-slate-800/70 p-3 text-sm text-slate-200">Not enough data yet. The index appears after a few exams, quizzes and class days. Missing: {[data.exam_count < 1 && "exams", data.quiz_taken < 1 && "quizzes", data.attendance_days < 1 && "class days"].filter(Boolean).join(", ") || "more activity"}.</p>}
    <div className="relative mt-7 flex flex-wrap items-end gap-4"><p className="bg-gradient-to-r from-teal-300 to-emerald-300 bg-clip-text text-6xl font-black leading-none tabular-nums text-transparent sm:text-8xl">{data.index == null ? "—" : data.index.toFixed(1)}<span className="ml-2 text-2xl font-semibold text-slate-400 sm:text-3xl">/ 100</span></p><span className={`mb-1 inline-flex rounded-full border px-4 py-2 text-sm font-bold shadow-[0_0_24px_rgba(45,212,191,0.12)] ${bandStyle}`}>{bandLabel(data.band, audience)}</span></div>
    <p className="relative mt-4 text-sm font-semibold text-teal-100">{trend}</p><p className="relative mt-1 text-sm text-slate-400">{dataLine}</p>
    {data.focus && <p className="relative mt-4 flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-800/60 p-3 text-sm text-slate-200"><Sparkles size={16} className="shrink-0 text-teal-300"/>{focusMessages[data.focus]}</p>}
    <div className="relative mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(item => { const Icon = item.icon; return <div key={item.title} className="rounded-2xl border border-slate-700 bg-slate-800/50 p-4 backdrop-blur"><div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300"><Icon size={16} className="text-teal-300"/>{item.title}</div><p className="mt-3 text-xl font-bold text-white">{item.value}</p><p className="mt-1 text-xs text-slate-400">{item.detail}</p></div>; })}</div>
    <p className="relative mt-4 text-xs text-slate-500">Weights are rescaled when a parameter has no data. Present/late attendance regularity: {data.attendance_regularity == null ? "no attendance data" : `${data.attendance_regularity.toFixed(1)}%`}.</p>
  </section>;
}
export function IndexTrendChart({ studentId, audience: _audience }: { studentId: string; audience: Audience }) {
  const { data, loading, error } = useRpc<History[]>("student_index_history", { p_student_id: studentId, p_weeks: 12 }, [studentId]);
  const [mode, setMode] = useState("index");
  if (loading || error || !data) return <Card title="Index trend" className="rounded-[2.5rem] border border-slate-100 bg-white/80 p-6 shadow-sm backdrop-blur-xl"><Status loading={loading} error={error} retry={() => {}}/></Card>;
  const points = data.map(row => ({ ...row, label: dateLabel(row.week_end) }));
  const available = points.filter(point => (mode === "index" ? point.index_score : point.exam_pct ?? point.quiz_pct ?? point.attendance_pct ?? point.consistency_pct) != null);
  return <Card title="Index trend" className="rounded-[2.5rem] border border-slate-100 bg-white/80 p-6 shadow-sm backdrop-blur-xl" action={<SegmentedControl value={mode} onChange={setMode} items={[{ value: "index", label: "Index" }, { value: "parameters", label: "Parameters" }]}/>}>{available.length < 2 ? <EmptyState title="Not enough history to draw a trend yet."/> : <><div className="h-[240px] md:h-[300px]"><ResponsiveContainer width="100%" height="100%"><LineChart data={points} margin={{ top: 14, right: 18, left: -18, bottom: 2 }}><CartesianGrid stroke="var(--border)" strokeDasharray="3 3"/><XAxis dataKey="label" tick={{ fontSize: 11 }}/><YAxis domain={[0, 100]} ticks={[0,25,50,75,100]} tick={{ fontSize: 11 }}/><Tooltip labelFormatter={(_, rows) => rows[0]?.payload?.week_end ? dateLabel(rows[0].payload.week_end) : ""} formatter={(value: number | null, name: string) => [value == null ? "No data" : `${value.toFixed(1)}%`, name]}/><ReferenceLine y={75} stroke="var(--status-success-text)" strokeDasharray="5 5" label={{ value: "Strong", position: "insideTopRight", fontSize: 11 }}/><ReferenceLine y={55} stroke="var(--text-muted)" strokeDasharray="5 5" label={{ value: "On track", position: "insideTopRight", fontSize: 11 }}/>{mode === "index" ? <Line name="Index" dataKey="index_score" stroke="var(--accent-600)" strokeWidth={3} connectNulls={false} dot={{ r: 3 }}/> : <><Line name="Exams" dataKey="exam_pct" stroke="var(--accent-600)" strokeDasharray="0" connectNulls={false}/><Line name="Quizzes" dataKey="quiz_pct" stroke="var(--status-success-text)" strokeDasharray="6 3" connectNulls={false}/><Line name="Attendance" dataKey="attendance_pct" stroke="var(--status-warning-text)" strokeDasharray="2 3" connectNulls={false}/><Line name="Consistency" dataKey="consistency_pct" stroke="var(--text-secondary)" strokeDasharray="8 3 2 3" connectNulls={false}/></>}</LineChart></ResponsiveContainer></div>{mode === "parameters" && <p className="mt-2 text-xs text-[var(--text-secondary)]">Exams · Quizzes · Attendance · Consistency (line patterns distinguish each series)</p>}<p className="mt-3 text-sm text-[var(--text-secondary)]">{available.length >= 2 ? `Index moved from ${Number(available[0].index_score).toFixed(1)} (${available[0].label}) to ${Number(available[available.length - 1].index_score).toFixed(1)} (${available[available.length - 1].label}). ${Number(available[available.length - 1].index_score) >= Number(available[0].index_score) ? "Up" : "Down"}.` : ""} Each point uses the 28 days before that date.</p></>}</Card>;
}
export function TopicBars({ studentId, audience: _audience }: { studentId: string; audience: Audience }) {
  const { data, loading, error } = useRpc<Topic[]>("student_topic_performance", { p_student_id: studentId, p_days: 90 }, [studentId]);
  if (loading || error || !data) return <Card title="Topic performance"><Status loading={loading} error={error} retry={() => {}}/></Card>;
  if (!data.length) return <Card title="Topic performance"><EmptyState title="No topic data yet. Quiz questions need topic tags."/></Card>;
  return <Card title="Topic performance" className="rounded-[2rem] border border-slate-100 bg-white/80 p-6 shadow-sm backdrop-blur-xl"><div className="space-y-5">{[...data].sort((a,b) => (a.combined ?? a.accuracy ?? 0) - (b.combined ?? b.accuracy ?? 0)).map(topic => { const score = topic.combined ?? topic.accuracy; const insufficient = topic.answered < 5 && !topic.exam_count; const label = insufficient ? "Not enough data" : score != null && score >= 75 ? "Doing well" : score != null && score < 60 ? "Practice more" : "Getting there"; const barColor = label === "Doing well" ? "bg-emerald-500" : label === "Practice more" ? "bg-rose-500" : "bg-amber-400"; return <div key={topic.topic_id} className="space-y-2"><div className="flex flex-wrap justify-between gap-2 text-sm"><span className="font-semibold text-slate-900">{topic.topic_name}</span><span className="text-slate-500">{insufficient ? "Not enough data" : `${score?.toFixed(1) ?? "—"}% · ${label}`} · {topic.answered} questions</span></div><div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full transition-[width] duration-700 ${barColor}`} style={{ width: `${insufficient ? 0 : Math.max(0, Math.min(100, score ?? 0))}%` }}/></div></div>; })}</div></Card>;
}
export function ExamTypeSplit({ studentId, audience }: { studentId: string; audience: Audience }) {
  const { data, loading, error } = useRpc<ExamType[]>("student_exam_breakdown", { p_student_id: studentId, p_days: 90 }, [studentId]);
  if (loading || error || !data) return <Card title="Exam types"><Status loading={loading} error={error} retry={() => {}}/></Card>;
  if (!data.length) return <Card title="Exam types"><EmptyState title="No exam results in this period."/></Card>;
  const label: Record<string,string> = { mcq: "MCQ", written: "Written", practical: "Practical", mixed: "Mixed" };
  const mcq = data.find(row => row.exam_type === "mcq"), written = data.find(row => row.exam_type === "written");
  return <Card title="Exam types"><div className="grid grid-cols-2 gap-3">{data.map(row => <div key={row.exam_type} className="rounded-xl border border-[var(--border)] p-3"><p className="text-sm text-[var(--text-secondary)]">{label[row.exam_type] ?? row.exam_type}</p><p className="mt-1 text-xl font-semibold">{row.avg_percent == null ? "—" : `${row.avg_percent.toFixed(1)}%`}</p><p className="text-xs text-[var(--text-muted)]">{row.exam_count} exams</p></div>)}</div>{audience === "staff" && mcq?.avg_percent != null && written?.avg_percent != null && mcq.avg_percent - written.avg_percent >= 15 && <p className="mt-3 text-sm text-[var(--text-secondary)]">Written answers are lower than MCQ</p>}</Card>;
}
export function MistakePatterns({ studentId, audience }: { studentId: string; audience: Audience }) {
  const { data, loading, error } = useRpc<Mistakes>("student_mistake_patterns", { p_student_id: studentId, p_days: 90 }, [studentId]);
  if (audience !== "staff") return null;
  if (loading || error || !data) return <Card title="Mistake patterns"><Status loading={loading} error={error} retry={() => {}}/></Card>;
  return <Card title="Mistake patterns"><div className="space-y-2 text-sm text-[var(--text-secondary)]">{data.easy_total > 0 && <p>Missed {data.easy_wrong} of {data.easy_total} easy questions (most of the class got these right)</p>}{data.hard_total > 0 && <p>Solved {data.hard_correct} of {data.hard_total} hard questions</p>}<p>Timed out on {data.timeouts} answers</p>{data.avg_seconds != null && <p>Average {data.avg_seconds.toFixed(0)} s per answer{data.avg_seconds_correct != null ? `, ${data.avg_seconds_correct.toFixed(0)} s when correct` : ""}</p>}<p className="pt-2 text-xs">Easy means 70% or more of the class got it right; hard means under 40%. Needs at least 5 class answers per question.</p></div></Card>;
}
export function StudentPerformanceTab({ studentId, audience }: { studentId: string; audience: Audience }) {
  return <div className="space-y-4"><IndexSummaryCard studentId={studentId} audience={audience}/><IndexTrendChart studentId={studentId} audience={audience}/><TopicBars studentId={studentId} audience={audience}/><ExamTypeSplit studentId={studentId} audience={audience}/>{audience === "staff" && <MistakePatterns studentId={studentId} audience="staff"/>}</div>;
}

type Note = { id: string; student_id: string; note_type: string; body: string; contact_with: string | null; outcome: string | null; follow_up_on: string | null; follow_up_done: boolean; created_by: string; created_at: string; author_name: string | null; author_role: string | null };
type ProfileRow = { student_id: string; prior_result: string | null; entry_score: number | null; target_result: string | null; goal_text: string | null; interests: string | null; updated_at: string | null };

const NOTE_TYPES: { value: string; label: string }[] = [
  { value: "observation", label: "Observation" },
  { value: "strength", label: "Strength" },
  { value: "concern", label: "Concern" },
  { value: "intervention", label: "Intervention" },
  { value: "parent_contact", label: "Parent contact" },
];
const typeLabel = (value: string) => NOTE_TYPES.find(t => t.value === value)?.label ?? value;
const typeTone: Record<string, BadgeTone> = { observation: "info", strength: "success", concern: "danger", intervention: "warning", parent_contact: "neutral" };
const dhakaDate = (iso: string | null) => iso ? new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso.length === 10 ? `${iso}T00:00:00+06:00` : iso)) : "—";
const isOverdue = (dateStr: string | null) => dateStr ? dateStr < new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()) : false;

export function StudentNotesTab({ studentId, audience }: { studentId: string; audience: Audience }) {
  const { user, profile } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [deleting, setDeleting] = useState<Note | null>(null);
  const [saving, setSaving] = useState(false);
  const [type, setType] = useState("observation");
  const [body, setBody] = useState("");
  const [contactWith, setContactWith] = useState("");
  const [outcome, setOutcome] = useState("");
  const [followUpOn, setFollowUpOn] = useState("");

  const loadNotes = useCallback(async () => {
    if (!studentId) return;
    setLoading(true); setError("");
    const { data, error: notesError } = await supabase
      .from("student_notes")
      .select("id, student_id, note_type, body, contact_with, outcome, follow_up_on, follow_up_done, created_by, created_at")
      .eq("student_id", studentId)
      .order("created_at", { ascending: false });
    if (notesError) { setError("Could not load notes."); setLoading(false); return; }
    const rows = (data ?? []) as Note[];
    const authorIds = profile?.role === "admin" ? [...new Set(rows.map(r => r.created_by).filter(Boolean))] : [];
    let authorMap: Record<string, { full_name: string | null; role: string | null }> = {};
    if (authorIds.length) {
      const { data: profData } = await supabase.from("profiles").select("id, full_name, role").in("id", authorIds);
      authorMap = Object.fromEntries((profData ?? []).map(p => [p.id, { full_name: p.full_name, role: p.role }]));
    }
    setNotes(rows.map(r => ({ ...r, author_name: authorMap[r.created_by]?.full_name ?? null, author_role: authorMap[r.created_by]?.role ?? null })));
    setLoading(false);
  }, [studentId, profile?.role]);

  useEffect(() => { void loadNotes(); }, [loadNotes]);

  const canEdit = (note: Note) => audience === "staff" && (note.created_by === user?.id || profile?.role === "admin");
  const canDelete = canEdit;
  const isAdmin = profile?.role === "admin";
  const authorName = (note: Note) => note.created_by === user?.id ? "You" : (note.author_name || (isAdmin ? (note.author_role === "teacher" ? "Staff" : note.author_name) : "Staff"));

  const openAdd = () => { setEditing(null); setType("observation"); setBody(""); setContactWith(""); setOutcome(""); setFollowUpOn(""); setOpen(true); };
  const openEdit = (note: Note) => { setEditing(note); setType(note.note_type); setBody(note.body); setContactWith(note.contact_with ?? ""); setOutcome(note.outcome ?? ""); setFollowUpOn(note.follow_up_on ?? ""); setOpen(true); };

  const saveNote = async () => {
    if (body.trim().length < 3 || body.length > 2000) return;
    setSaving(true);
    const payload: Record<string, unknown> = { student_id: studentId, note_type: type, body: body.trim(), contact_with: type === "parent_contact" ? (contactWith.trim() || null) : null, outcome: outcome.trim() || null, follow_up_on: followUpOn || null };
    if (editing) {
      const { error: updateError } = await supabase.from("student_notes").update(payload).eq("id", editing.id);
      if (updateError) { setError("Could not update note."); setSaving(false); return; }
    } else {
      const { error: insertError } = await supabase.from("student_notes").insert(payload);
      if (insertError) { setError("Could not add note."); setSaving(false); return; }
    }
    setOpen(false); setEditing(null); setBody(""); setContactWith(""); setOutcome(""); setFollowUpOn(""); setError(""); await loadNotes(); setSaving(false);
  };

  const deleteNote = async (note: Note) => {
    setDeleting(null);
    const { error: delError } = await supabase.from("student_notes").delete().eq("id", note.id);
    if (delError) { setError("Could not delete note."); return; }
    setError(""); await loadNotes();
  };

  const toggleDone = async (note: Note) => {
    const { error: toggleError } = await supabase.from("student_notes").update({ follow_up_done: !note.follow_up_done }).eq("id", note.id);
    if (toggleError) { setError("Could not update follow-up status."); return; }
    await loadNotes();
  };

  const filtered = notes.filter(n => filter === "all" || n.note_type === filter);

  if (loading) return <Card title="Notes"><Skeleton className="h-32 w-full"/><Skeleton className="h-32 w-full mt-3"/></Card>;
  if (error) return <Card title="Notes"><div role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)]">{error}<Button variant="ghost" onClick={() => void loadNotes()}>Retry</Button></div></Card>;

  return <div className="space-y-4">
    <div className="rounded-[2rem] border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
      <p className="mb-4 text-sm text-slate-500">Write facts that you would be comfortable showing the family. Do not record fees, health or family problems.</p>
      <div className="space-y-3">
        <Select label="Type" value={type} onChange={e => setType(e.target.value)} className="rounded-full border-slate-100 bg-slate-50 focus:bg-white focus:ring-teal-500">
          {NOTE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
        </Select>
        <Textarea label="Note" value={body} onChange={e => setBody(e.target.value)} helper="3 to 2000 characters" className="min-h-[100px] rounded-2xl border-slate-100 bg-slate-50 focus:bg-white focus:ring-teal-500"/>
        {type === "parent_contact" && <Input label="Spoke with" value={contactWith} onChange={e => setContactWith(e.target.value)} helper="e.g. Mother" className="rounded-full border-slate-100 bg-slate-50 focus:bg-white focus:ring-teal-500"/>}
        <Input label="Outcome or agreement (optional)" value={outcome} onChange={e => setOutcome(e.target.value)} className="rounded-full border-slate-100 bg-slate-50 focus:bg-white focus:ring-teal-500"/>
        <Input type="date" label="Follow up on (optional)" value={followUpOn} onChange={e => setFollowUpOn(e.target.value)} className="rounded-full border-slate-100 bg-slate-50 focus:bg-white focus:ring-teal-500"/>
        <Button type="button" onClick={() => void saveNote()} loading={saving} disabled={body.trim().length < 3 || body.length > 2000}>{editing ? "Update note" : "Add note"}</Button>
      </div>
    </div>

    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider">Filter by type</span>
      <SegmentedControl value={filter} onChange={setFilter} items={[{ value: "all", label: "All" }, ...NOTE_TYPES.map(t => ({ value: t.value, label: t.label }))]}/>
    </div>

    {!filtered.length ? <EmptyState title="No notes yet" help="Add a note to get started."/> : <div className="space-y-3">
      {filtered.map(note => {
        const overdue = !note.follow_up_done && note.follow_up_on && isOverdue(note.follow_up_on);
        return <article key={note.id} className="mb-4 rounded-r-2xl border-l-4 border-teal-400 bg-white p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${note.note_type === "strength" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : note.note_type === "concern" ? "border-rose-200 bg-rose-50 text-rose-700" : note.note_type === "intervention" ? "border-amber-200 bg-amber-50 text-amber-800" : "border-teal-200 bg-teal-50 text-teal-800"}`}>{typeLabel(note.note_type)}</span>
            {overdue && <Badge tone="warning">Overdue follow-up</Badge>}
            <span className="text-xs font-medium text-slate-500">{dhakaDate(note.created_at)}</span>
          </div>
          <p className="mb-1 text-xs text-[var(--text-muted)]">{authorName(note)}</p>
          <p className="mb-2 text-sm text-[var(--text-primary)]">{note.body}</p>
          {note.contact_with && <p className="mb-2 text-sm text-[var(--text-secondary)]"><span className="font-medium">Spoke with:</span> {note.contact_with}</p>}
          {note.outcome && <p className="mb-2 text-sm text-[var(--text-secondary)]"><span className="font-medium">Outcome:</span> {note.outcome}</p>}
          {note.follow_up_on && <p className="mb-2 flex items-start gap-2 text-sm text-[var(--text-secondary)]"><span className="font-medium shrink-0">Follow up on:</span> <span>{dhakaDate(note.follow_up_on)}</span>{overdue ? <span className="ml-1 text-xs font-medium text-[var(--status-danger-text)]">· Overdue</span> : null}</p>}
          {note.follow_up_on && canEdit(note) && <Toggle checked={note.follow_up_done} onChange={() => void toggleDone(note)} label={`Mark follow-up as ${note.follow_up_done ? "not done" : "done"}`} disabled={saving}/>}
          {canEdit(note) && <div className="mt-3 flex items-center gap-2">
            <Button variant="ghost" onClick={() => openEdit(note)} disabled={saving}>Edit</Button>
            <Button variant="danger" onClick={() => setDeleting(note)} disabled={saving}>Delete</Button>
          </div>}
        </article>;
      })}
    </div>}

    <ConfirmDialog open={!!deleting} onOpenChange={open => { if (!open) setDeleting(null); }} title="Delete note?" description="This note will be removed permanently." onConfirm={() => deleting && deleteNote(deleting)} loading={saving} confirmLabel="Delete"/>
    <Modal open={open} onOpenChange={setOpen} title="Edit note" description="Make your changes and save." footer={<><Button variant="secondary" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button><Button type="button" onClick={() => void saveNote()} loading={saving} disabled={body.trim().length < 3 || body.length > 2000}>Update note</Button></>}>
      <div className="space-y-3">
        <Select label="Type" value={type} onChange={e => setType(e.target.value)} className="rounded-full border-slate-100 bg-slate-50 focus:bg-white focus:ring-teal-500">
          {NOTE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
        </Select>
        <Textarea label="Note" value={body} onChange={e => setBody(e.target.value)} helper="3 to 2000 characters" className="min-h-[100px] rounded-2xl border-slate-100 bg-slate-50 focus:bg-white focus:ring-teal-500"/>
        {type === "parent_contact" && <Input label="Spoke with" value={contactWith} onChange={e => setContactWith(e.target.value)} helper="e.g. Mother" className="rounded-full border-slate-100 bg-slate-50 focus:bg-white focus:ring-teal-500"/>}
        <Input label="Outcome or agreement (optional)" value={outcome} onChange={e => setOutcome(e.target.value)} className="rounded-full border-slate-100 bg-slate-50 focus:bg-white focus:ring-teal-500"/>
        <Input type="date" label="Follow up on (optional)" value={followUpOn} onChange={e => setFollowUpOn(e.target.value)} className="rounded-full border-slate-100 bg-slate-50 focus:bg-white focus:ring-teal-500"/>
      </div>
    </Modal>
  </div>;
}

export function StudentGoalsTab({ studentId, audience }: { studentId: string; audience: Audience }) {
  const { user, profile } = useAuth();
  const [profileData, setProfileData] = useState<ProfileRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [priorResult, setPriorResult] = useState("");
  const [entryScore, setEntryScore] = useState("");
  const [targetResult, setTargetResult] = useState("");
  const [goalText, setGoalText] = useState("");
  const [interests, setInterests] = useState("");

  const loadProfile = useCallback(async () => {
    if (!studentId) return;
    setLoading(true); setError("");
    const { data, error: profError } = await supabase.from("student_profiles").select("*").eq("student_id", studentId).maybeSingle();
    if (profError) { setError("Could not load goals."); setLoading(false); return; }
    setProfileData((data ?? null) as ProfileRow | null);
    if (data) {
      setPriorResult(data.prior_result ?? "");
      setEntryScore(data.entry_score != null ? String(data.entry_score) : "");
      setTargetResult(data.target_result ?? "");
      setGoalText(data.goal_text ?? "");
      setInterests(data.interests ?? "");
    }
    setLoading(false);
  }, [studentId]);

  useEffect(() => { void loadProfile(); }, [loadProfile]);

  const saveProfile = async () => {
    if (goalText.length > 500) { setError("Goal text must be 500 characters or less."); return; }
    if (interests.length > 300) { setError("Interests must be 300 characters or less."); return; }
    const score = entryScore.trim() ? Number(entryScore) : null;
    if (score != null && (score < 0 || score > 100)) { setError("Entry score must be between 0 and 100."); return; }
    setSaving(true); setError("");
    const payload = { student_id: studentId, prior_result: priorResult.trim() || null, entry_score: score, target_result: targetResult.trim() || null, goal_text: goalText.trim(), interests: interests.trim() || null };
    const { error: upsertError } = await supabase.from("student_profiles").upsert(payload, { onConflict: "student_id" });
    if (upsertError) { setError("Could not save goals."); setSaving(false); return; }
    setError(""); await loadProfile(); setSaving(false);
  };

  if (loading) return <Card title="Goals"><Skeleton className="h-32 w-full"/><Skeleton className="h-32 w-full mt-3"/></Card>;
  if (error) return <Card title="Goals"><div role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)]">{error}<Button variant="ghost" onClick={() => void loadProfile()}>Retry</Button></div></Card>;

  return <div className="space-y-4">
    <Card title="Student goals" className="rounded-[2rem] border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
      <p className="mb-4 text-sm text-slate-500">Shown to the student and guardian.</p>
      <div className="space-y-3">
        <Input label="Prior result (e.g. SSC ICT: A+)" value={priorResult} onChange={e => setPriorResult(e.target.value)} className="rounded-full border-slate-100 bg-slate-50 focus:bg-white focus:ring-teal-500"/>
        <Input type="number" label="Entry score (0-100)" value={entryScore} onChange={e => setEntryScore(e.target.value)} helper="0 to 100" className="rounded-full border-slate-100 bg-slate-50 focus:bg-white focus:ring-teal-500"/>
        <Input label="Target result" value={targetResult} onChange={e => setTargetResult(e.target.value)} className="rounded-full border-slate-100 bg-slate-50 focus:bg-white focus:ring-teal-500"/>
        <Textarea label="Goal text" value={goalText} onChange={e => setGoalText(e.target.value)} helper="Max 500 characters" className="min-h-[100px] rounded-2xl border-slate-100 bg-slate-50 focus:bg-white focus:ring-teal-500"/>
        <Textarea label="Interests" value={interests} onChange={e => setInterests(e.target.value)} helper="Max 300 characters" className="min-h-[100px] rounded-2xl border-slate-100 bg-slate-50 focus:bg-white focus:ring-teal-500"/>
        <Button type="button" onClick={() => void saveProfile()} loading={saving} disabled={saving}>Save goals</Button>
      </div>
      {profileData?.updated_at && <p className="mt-3 text-xs text-[var(--text-muted)]">Last updated {dhakaDate(profileData.updated_at)}</p>}
    </Card>
  </div>;
}
