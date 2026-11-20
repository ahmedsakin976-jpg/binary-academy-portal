import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { AlertCircle, Pencil, Plus, Trash2, Calendar, Clock, Video, MonitorPlay, Users, ExternalLink, PlayCircle, Share2 } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Button, ConfirmDialog, Input, Modal, Select, Skeleton } from "@/components/design-system";
import { BatchPicker, type Batch as PickerBatch } from "@/pages/StaffMaterials";
import { formatDhakaTimestamp } from "@/lib/dhakaDate";
import { supabase } from "@/lib/supabase";

type Role = "admin" | "teacher";
type Platform = "zoom" | "meet" | "youtube" | "other" | "offline";
type Batch = { id: string; name: string };
type Chapter = { id: string; name: string; sort_order: number };
type Topic = { id: string; chapter_id: string; name: string; sort_order: number };
type Session = { id: string; batch_id: string; chapter_id: string | null; topic_id: string | null; title: string; starts_at: string; duration_minutes: number; platform: Platform; join_url: string | null; recording_url: string | null; note: string | null };
type RecordingShare = { session_id: string; batch_id: string };
type SessionForm = { title: string; chapter_id: string; topic_id: string; starts_at: string; duration_minutes: string; platform: Platform; join_url: string; recording_url: string; note: string };

const blank: SessionForm = { title: "", chapter_id: "", topic_id: "", starts_at: "", duration_minutes: "60", platform: "zoom", join_url: "", recording_url: "", note: "" };
const platforms: Platform[] = ["zoom", "meet", "youtube", "other", "offline"];
const dateTimeFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const dateFormat = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "2-digit", year: "numeric" });
function toDhakaInput(value: string) { const parts = Object.fromEntries(dateTimeFormat.formatToParts(new Date(value)).map(part => [part.type, part.value])); return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`; }
function isHttps(value: string) { return !value || value.startsWith("https://"); }

export default function StaffClasses() {
  const { user, profile, loading: authLoading } = useAuth();
  const rolePath = useLocation().pathname.startsWith("/admin") ? "admin" : "teacher";
  const [batches, setBatches] = useState<Batch[]>([]);
  const [pickerBatches, setPickerBatches] = useState<PickerBatch[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [batchId, setBatchId] = useState("");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [recordingShares, setRecordingShares] = useState<RecordingShare[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Session | null>(null);
  const [form, setForm] = useState<SessionForm>(blank);
  const [confirmDelete, setConfirmDelete] = useState<Session | null>(null);
  const [sharingSession, setSharingSession] = useState<Session | null>(null);
  const [shareIds, setShareIds] = useState<string[]>([]);
  const [shareError, setShareError] = useState("");
  const [confirmRemoveShares, setConfirmRemoveShares] = useState(false);

  const loadBatches = useCallback(async () => {
    const result = await supabase.from("batches").select("id, name, branch, course_id, is_active").order("name");
    if (result.error) { setError(result.error.message); return; }
    const rows = result.data ?? [];
    const courseIds = [...new Set(rows.map(row => row.course_id))];
    const courses = courseIds.length ? await supabase.from("courses").select("id, name").in("id", courseIds) : { data: [], error: null };
    if (courses.error) { setError(courses.error.message); return; }
    const names = new Map((courses.data ?? []).map(course => [course.id, course.name]));
    setBatches(rows.map(row => ({ id: row.id, name: row.name })));
    setPickerBatches(rows.map(row => ({ ...row, courseName: names.get(row.course_id) ?? "Unknown course" })) as PickerBatch[]);
    setBatchId(current => current || rows[0]?.id || "");
  }, []);
  const loadAssignments = useCallback(async () => {
    const [chapterResult, topicResult] = await Promise.all([
      supabase.from("chapters").select("id, name, sort_order").eq("is_active", true).order("sort_order"),
      supabase.from("topics").select("id, chapter_id, name, sort_order").eq("is_active", true).order("sort_order"),
    ]);
    if (chapterResult.error) setError(chapterResult.error.message); else setChapters((chapterResult.data ?? []) as Chapter[]);
    if (topicResult.error) setError(topicResult.error.message); else setTopics((topicResult.data ?? []) as Topic[]);
  }, []);
  const loadSessions = useCallback(async () => {
    if (!batchId) { setSessions([]); setRecordingShares([]); setLoading(false); return; }
    setLoading(true); setError("");
    const result = await supabase.from("class_sessions").select("id, batch_id, chapter_id, topic_id, title, starts_at, duration_minutes, platform, join_url, recording_url, note").eq("batch_id", batchId).order("starts_at", { ascending: true });
    if (result.error) { setError(result.error.message); setLoading(false); return; }
    const rows = ((result.data ?? []) as Session[]).sort((a, b) => (a.starts_at < new Date().toISOString() ? 1 : 0) - (b.starts_at < new Date().toISOString() ? 1 : 0) || Date.parse(a.starts_at) - Date.parse(b.starts_at));
    setSessions(rows);
    const ids = rows.filter(row => row.recording_url).map(row => row.id);
    if (!ids.length) setRecordingShares([]);
    else {
      const shares = await supabase.from("class_recording_shares").select("session_id, batch_id").in("session_id", ids);
      if (shares.error) setError(shares.error.message); else setRecordingShares((shares.data ?? []) as RecordingShare[]);
    }
    setLoading(false);
  }, [batchId]);
  useEffect(() => { if (profile?.role === rolePath) { void loadBatches(); void loadAssignments(); } }, [profile?.role, rolePath, loadBatches, loadAssignments]);
  useEffect(() => { if (profile?.role === rolePath) void loadSessions(); }, [profile?.role, rolePath, loadSessions]);

  if (authLoading) return <div className="mx-auto max-w-7xl px-4 py-8"><Skeleton className="h-[200px] w-full rounded-[2.5rem]" /></div>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== rolePath) return <Navigate to={`/${profile.role}`} replace/>;
  const startNew = () => { setEditing(null); setForm(blank); setError(""); setFormOpen(true); };
  const startEdit = (session: Session) => { setEditing(session); setForm({ title: session.title, chapter_id: session.chapter_id ?? "", topic_id: session.topic_id ?? "", starts_at: toDhakaInput(session.starts_at), duration_minutes: String(session.duration_minutes), platform: session.platform, join_url: session.join_url ?? "", recording_url: session.recording_url ?? "", note: session.note ?? "" }); setError(""); setFormOpen(true); };
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError("");
    if (!batchId) { setError("Choose a batch first."); return; }
    if (!isHttps(form.join_url) || !isHttps(form.recording_url)) { setError("Links must start with https://."); return; }
    const duration = Number(form.duration_minutes);
    if (!Number.isInteger(duration) || duration < 1) { setError("Duration must be a positive number of minutes."); return; }
    setSaving(true);
    const values = { batch_id: batchId, chapter_id: form.chapter_id || null, topic_id: form.topic_id || null, title: form.title.trim(), starts_at: `${form.starts_at}:00+06:00`, duration_minutes: duration, platform: form.platform, join_url: form.join_url.trim() || null, recording_url: form.recording_url.trim() || null, note: form.note.trim() || null };
    const result = editing ? await supabase.from("class_sessions").update(values).eq("id", editing.id) : await supabase.from("class_sessions").insert(values);
    if (result.error) { setError(result.error.message); setSaving(false); return; }
    setSaving(false); setFormOpen(false); setEditing(null); await loadSessions();
  };
  const remove = async () => {
    if (!confirmDelete) return;
    setDeletingId(confirmDelete.id); setError("");
    const { error: deleteError } = await supabase.from("class_sessions").delete().eq("id", confirmDelete.id);
    if (deleteError) setError(deleteError.message); else setSessions(rows => rows.filter(row => row.id !== confirmDelete.id));
    setDeletingId(""); setConfirmDelete(null);
  };
  const openShare = (session: Session) => {
    setSharingSession(session);
    setShareIds(recordingShares.filter(row => row.session_id === session.id).map(row => row.batch_id));
    setShareError(""); setConfirmRemoveShares(false);
  };
  const saveShares = async () => {
    const removed = recordingShares.filter(row => row.session_id === sharingSession?.id && !shareIds.includes(row.batch_id)).length;
    if (removed && !confirmRemoveShares) { setConfirmRemoveShares(true); return; }
    if (!sharingSession) return;
    setSaving(true); setShareError("");
    const { data, error: issue } = await supabase.rpc("set_recording_shares", { p_session_id: sharingSession.id, p_batch_ids: shareIds });
    if (issue) setShareError(issue.message === "Add a recording link first" ? "Add a recording link to this class before sharing it." : issue.message);
    else {
      setRecordingShares(rows => [...rows.filter(row => row.session_id !== sharingSession.id), ...shareIds.map(id => ({ session_id: sharingSession.id, batch_id: id }))]);
      setSharingSession(null); setConfirmRemoveShares(false);
      if (!data) await loadSessions();
    }
    setSaving(false);
  };
  const platformIcons = { zoom: <Video size={16} className="text-blue-500" />, meet: <Video size={16} className="text-emerald-500" />, youtube: <MonitorPlay size={16} className="text-red-500" />, offline: <Users size={16} className="text-slate-500" />, other: <ExternalLink size={16} className="text-indigo-500" /> };
  return <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 md:px-8 md:py-10 min-h-screen bg-slate-50/50 pb-24">
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 bg-white/90 backdrop-blur-md p-6 sm:p-8 rounded-[2.5rem] border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] animate-in fade-in slide-in-from-top-4"><div><h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">Classes</h1><p className="text-xs font-bold text-slate-400 mt-2 uppercase tracking-widest">Schedule & Recordings</p></div><div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto"><select value={batchId} onChange={e => setBatchId(e.target.value)} className="w-full sm:w-64 px-4 h-12 bg-slate-50 border-transparent rounded-xl text-sm font-bold text-slate-600 focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer shadow-sm"><option value="">Choose a batch</option>{batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}</select><button onClick={startNew} disabled={!batches.length} className="w-full sm:w-auto flex items-center justify-center gap-2 h-12 px-6 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-sm font-bold transition-all shadow-md"><Plus size={18} strokeWidth={2.5}/> Add Class</button></div></div>
    {error && <div role="alert" className="p-4 bg-red-50 text-red-700 font-bold text-sm rounded-2xl shadow-sm flex items-center gap-2 border border-red-100"><AlertCircle size={20}/><span className="flex-1">{error}</span><Button variant="secondary" onClick={() => { void loadBatches(); void loadAssignments(); void loadSessions(); }}>Retry</Button></div>}
    {loading ? <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">{[1,2,3,4,5,6].map(n => <Skeleton key={n} className="h-48 w-full rounded-[2rem]" />)}</div> : !batchId ? <div className="py-24 bg-white rounded-[3rem] border border-slate-100 shadow-sm flex flex-col items-center justify-center text-center"><div className="h-16 w-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-400 mb-3"><Users size={24}/></div><p className="text-sm font-bold text-slate-500">Select a batch above to view scheduled classes.</p></div> : sessions.length === 0 ? <div className="py-24 bg-white rounded-[3rem] border border-slate-100 shadow-sm flex flex-col items-center justify-center text-center"><p className="text-sm font-bold text-slate-500 mb-4">No classes scheduled for this batch.</p><button onClick={startNew} className="flex items-center gap-2 px-6 py-3 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-700 font-bold text-sm transition-colors"><Plus size={16}/> Add First Class</button></div> : <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">{sessions.map(session => {
      const isPast = new Date(session.starts_at) < new Date();
      const sharedCount = recordingShares.filter(row => row.session_id === session.id).length;
      return <article key={session.id} className={`group relative flex flex-col bg-white rounded-[2rem] p-6 shadow-sm border border-slate-100 hover:shadow-xl hover:border-blue-200 transition-all duration-300 transform hover:-translate-y-1 ${isPast ? "opacity-80 hover:opacity-100" : ""}`}>
        <div className="flex items-center justify-between gap-4 mb-4"><div className="flex items-center gap-2 bg-slate-50 px-2.5 py-1.5 rounded-lg">{platformIcons[session.platform]}<span className="text-[10px] font-black uppercase tracking-widest text-slate-600">{session.platform}</span></div>{isPast && <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 bg-slate-100 px-2 py-1 rounded-md">Past</span>}</div>
        <div className="mb-5 flex-1"><h2 className="text-lg font-black text-slate-900 leading-tight mb-3">{session.title}</h2><div className="space-y-1.5"><p className="flex items-center gap-2 text-xs font-bold text-slate-500"><Calendar size={14} className="text-slate-400"/> {formatDhakaTimestamp(session.starts_at)}</p><p className="flex items-center gap-2 text-xs font-bold text-slate-500"><Clock size={14} className="text-slate-400"/> {session.duration_minutes} minutes</p><p className="text-xs text-slate-400">{dateFormat.format(new Date(session.starts_at))}</p></div>{session.topic_id && <div className="mt-4 flex flex-wrap gap-1.5"><span className="bg-blue-50 text-blue-600 rounded-lg px-2.5 py-1 text-[9px] font-black uppercase tracking-widest truncate max-w-[200px]">{topics.find(t => t.id === session.topic_id)?.name ?? "Topic"}</span></div>}{session.note && <p className="mt-4 text-xs font-medium text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-100 italic break-words">{session.note}</p>}</div>
        {(session.join_url || session.recording_url) && <div className="flex flex-wrap gap-2 mb-6">{session.join_url && <a href={session.join_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded-xl px-4 py-2 text-xs font-bold transition-colors"><ExternalLink size={14}/> Join Link</a>}{session.recording_url && <a href={session.recording_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-xl px-4 py-2 text-xs font-bold transition-colors"><PlayCircle size={14}/> Recording</a>}</div>}
        {session.recording_url && <div className="mb-4 flex flex-wrap items-center gap-2"><Button variant="secondary" className="h-10" onClick={() => openShare(session)}><Share2 size={16}/>Share recording</Button><span className="rounded-full bg-violet-50 px-3 py-1.5 text-xs font-bold text-violet-700">Shared with {sharedCount} {sharedCount === 1 ? "batch" : "batches"}</span></div>}
        <div className="flex items-center gap-2 mt-auto pt-4 border-t border-slate-50"><button onClick={() => startEdit(session)} className="flex-1 flex items-center justify-center gap-2 h-10 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl text-[11px] font-black uppercase tracking-widest transition-colors shadow-sm"><Pencil size={14} strokeWidth={2.5}/> Edit</button><button onClick={() => setConfirmDelete(session)} className="flex items-center justify-center h-10 w-10 shrink-0 bg-white border border-transparent text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600 rounded-xl transition-colors" title="Delete Class"><Trash2 size={16} strokeWidth={2.5}/></button></div>
      </article>;
    })}</div>}
    <Modal open={formOpen} onOpenChange={setFormOpen} title={editing ? "Edit Class" : "Add Class"} description="Schedule a live session or upload a recording." fullScreen footer={<><Button variant="secondary" onClick={() => setFormOpen(false)} disabled={saving} className="rounded-xl h-12 px-6">Cancel</Button><Button type="submit" form="class-form" loading={saving} className="bg-slate-900 rounded-xl h-12 px-6">{saving ? "Saving…" : "Save Class"}</Button></>}>
      <form id="class-form" onSubmit={save} className="space-y-6"><div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 space-y-4"><h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Class Details</h3><Input label="Title" required value={form.title} onChange={e => setForm(c => ({ ...c, title: e.target.value }))} className="bg-white"/><div className="grid gap-4 sm:grid-cols-2"><Select label="Chapter (Optional)" value={form.chapter_id} onChange={e => setForm(c => ({ ...c, chapter_id: e.target.value, topic_id: "" }))} className="bg-white"><option value="">No specific chapter</option>{chapters.map(chapter => <option key={chapter.id} value={chapter.id}>{chapter.name}</option>)}</Select><Select label="Topic (Optional)" value={form.topic_id} disabled={!form.chapter_id} onChange={e => setForm(c => ({ ...c, topic_id: e.target.value }))} className="bg-white"><option value="">{form.chapter_id ? "No specific topic" : "Select a chapter first"}</option>{topics.filter(topic => topic.chapter_id === form.chapter_id).map(topic => <option key={topic.id} value={topic.id}>{topic.name}</option>)}</Select></div><label className="block"><span className="mb-2 block text-xs font-black uppercase tracking-widest text-slate-500">Note for students</span><textarea rows={3} value={form.note} onChange={e => setForm(c => ({ ...c, note: e.target.value }))} className="w-full bg-white border border-slate-200 rounded-xl p-3 text-sm font-medium focus:ring-2 focus:ring-blue-500 outline-none resize-y"/></label></div><div className="bg-blue-50/50 p-6 rounded-3xl border border-blue-100/50 space-y-4"><h3 className="text-[10px] font-black uppercase tracking-widest text-blue-500">Schedule & Platform</h3><div className="grid gap-4 sm:grid-cols-3"><div className="sm:col-span-2"><Input label="Date and time (Dhaka)" type="datetime-local" required value={form.starts_at} onChange={e => setForm(c => ({ ...c, starts_at: e.target.value }))} className="bg-white"/></div><div><Input label="Duration (mins)" type="number" min="1" step="1" required value={form.duration_minutes} onChange={e => setForm(c => ({ ...c, duration_minutes: e.target.value }))} className="bg-white"/></div></div><Select label="Platform" value={form.platform} onChange={e => setForm(c => ({ ...c, platform: e.target.value as Platform }))} className="bg-white">{platforms.map(platform => <option key={platform} value={platform}>{platform.charAt(0).toUpperCase() + platform.slice(1)}</option>)}</Select>{form.platform !== "offline" && <Input label="Join link (Optional)" type="url" value={form.join_url} onChange={e => setForm(c => ({ ...c, join_url: e.target.value }))} helper="Must start with https://" className="bg-white"/>}<Input label="Recording link (Optional)" type="url" value={form.recording_url} onChange={e => setForm(c => ({ ...c, recording_url: e.target.value }))} helper="Must start with https://" className="bg-white"/></div>{error && <p role="alert" className="p-4 bg-red-50 text-red-700 font-bold text-sm rounded-xl border border-red-100">{error}</p>}</form>
    </Modal>
    <Modal open={!!sharingSession} onOpenChange={open => { if (!open && !saving) { setSharingSession(null); setShareError(""); } }} title="Share recording" description={sharingSession?.title} fullScreen footer={<><Button variant="secondary" disabled={saving} onClick={() => setSharingSession(null)}>Cancel</Button><Button loading={saving} onClick={() => void saveShares()}>{saving ? "Saving…" : "Save"}</Button></>}>
      <div className="space-y-4"><p className="rounded-xl bg-blue-50 px-4 py-3 text-sm font-medium text-blue-800">This class's own batch already has access</p>{sharingSession && <BatchPicker batches={pickerBatches.filter(batch => batch.id !== sharingSession.batch_id)} selected={shareIds} onChange={setShareIds}/ >}{shareError && <p role="alert" className="rounded-xl border border-red-100 bg-red-50 p-4 text-sm font-semibold text-red-700">{shareError}</p>}</div>
    </Modal>
    <ConfirmDialog open={confirmRemoveShares} onOpenChange={setConfirmRemoveShares} title="Remove access?" description={`This removes access for ${recordingShares.filter(row => row.session_id === sharingSession?.id && !shareIds.includes(row.batch_id)).length} batches. The class itself is not deleted.`} onConfirm={() => { setConfirmRemoveShares(false); void saveShares(); }} loading={saving} confirmLabel="Remove access"/>
    <ConfirmDialog open={!!confirmDelete} onOpenChange={open => { if (!open) setConfirmDelete(null); }} title="Delete Class?" description={`Are you sure you want to delete “${confirmDelete?.title ?? "this session"}”? This action cannot be undone.`} onConfirm={() => void remove()} loading={!!deletingId} confirmVariant="danger" confirmLabel="Delete Class"/>
  </main>;
}
