import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { AlertCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Badge, Button, Card, EmptyState, Input, Modal, PageHeader, Select, Skeleton } from "@/components/design-system";
import { formatDhakaTimestamp } from "@/lib/dhakaDate";
import { supabase } from "@/lib/supabase";

type Role = "admin" | "teacher";
type Platform = "zoom" | "meet" | "youtube" | "other" | "offline";
type Batch = { id: string; name: string };
type Chapter = { id: string; name: string; sort_order: number };
type Topic = { id: string; chapter_id: string; name: string; sort_order: number };
type Session = { id: string; batch_id: string; chapter_id: string | null; topic_id: string | null; title: string; starts_at: string; duration_minutes: number; platform: Platform; join_url: string | null; recording_url: string | null; note: string | null };
type SessionForm = { title: string; chapter_id: string; topic_id: string; starts_at: string; duration_minutes: string; platform: Platform; join_url: string; recording_url: string; note: string };
const blank: SessionForm = { title: "", chapter_id: "", topic_id: "", starts_at: "", duration_minutes: "60", platform: "zoom", join_url: "", recording_url: "", note: "" };
const platforms: Platform[] = ["zoom", "meet", "youtube", "other", "offline"];
const dateTimeFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
function toDhakaInput(value: string) { const parts = Object.fromEntries(dateTimeFormat.formatToParts(new Date(value)).map(part => [part.type, part.value])); return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`; }
function isHttps(value: string) { return !value || value.startsWith("https://"); }

export default function StaffClasses() {
  const { user, profile, loading: authLoading } = useAuth();
  const rolePath = useLocation().pathname.startsWith("/admin") ? "admin" : "teacher";
  const [batches, setBatches] = useState<Batch[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [batchId, setBatchId] = useState("");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Session | null>(null);
  const [form, setForm] = useState<SessionForm>(blank);
  const [confirmDelete, setConfirmDelete] = useState<Session | null>(null);

  const loadBatches = useCallback(async () => {
    const { data, error: loadError } = await supabase.from("batches").select("id, name").order("name");
    if (loadError) setError(loadError.message);
    else { const rows = (data ?? []) as Batch[]; setBatches(rows); setBatchId(current => current || rows[0]?.id || ""); }
  }, []);
  const loadAssignments = useCallback(async () => {
    const [chapterResult, topicResult] = await Promise.all([
      supabase.from("chapters").select("id, name, sort_order").eq("is_active", true).order("sort_order"),
      supabase.from("topics").select("id, chapter_id, name, sort_order").eq("is_active", true).order("sort_order"),
    ]);
    if (chapterResult.error) setError(chapterResult.error.message);
    else setChapters((chapterResult.data ?? []) as Chapter[]);
    if (topicResult.error) setError(topicResult.error.message);
    else setTopics((topicResult.data ?? []) as Topic[]);
  }, []);
  const loadSessions = useCallback(async () => {
    if (!batchId) { setSessions([]); setLoading(false); return; }
    setLoading(true); setError("");
    const { data, error: loadError } = await supabase.from("class_sessions").select("id, batch_id, chapter_id, topic_id, title, starts_at, duration_minutes, platform, join_url, recording_url, note").eq("batch_id", batchId).order("starts_at", { ascending: true });
    if (loadError) setError(loadError.message);
    else setSessions(((data ?? []) as Session[]).sort((a, b) => (a.starts_at < new Date().toISOString() ? 1 : 0) - (b.starts_at < new Date().toISOString() ? 1 : 0) || Date.parse(a.starts_at) - Date.parse(b.starts_at)));
    setLoading(false);
  }, [batchId]);
  useEffect(() => { if (profile?.role === rolePath) { void loadBatches(); void loadAssignments(); } }, [profile?.role, rolePath, loadBatches, loadAssignments]);
  useEffect(() => { if (profile?.role === rolePath) void loadSessions(); }, [profile?.role, rolePath, loadSessions]);

  if (authLoading) return <><Skeleton className="mx-auto h-64 max-w-5xl"/></>;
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
    if (deleteError) setError(deleteError.message);
    else setSessions(rows => rows.filter(row => row.id !== confirmDelete.id));
    setDeletingId(""); setConfirmDelete(null);
  };

  return <><div className="mx-auto max-w-[1120px] space-y-5 px-4 py-5 md:px-6 md:py-8 lg:px-8">
    <PageHeader title="Classes" actions={<Button onClick={startNew} disabled={!batches.length}><Plus size={20}/>Add class</Button>}/>
    <Card><Select label="Batch" value={batchId} onChange={event => setBatchId(event.target.value)}><option value="">Choose a batch</option>{batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}</Select></Card>
    {error && <p role="alert" className="flex items-start gap-2 rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]"><AlertCircle size={20}/><span className="break-words">{error}</span></p>}
    {loading ? <div className="space-y-3">{[0,1,2].map(item => <Skeleton key={item} className="h-32 w-full"/>)}</div> : !batchId ? <EmptyState title="Choose a batch" help="Select a batch to view class sessions."/> : sessions.length === 0 ? <EmptyState title="No classes scheduled" help="Add a class session for this batch." action={<Button onClick={startNew}><Plus size={20}/>Add class</Button>}/> : <div className="space-y-3">{sessions.map(session => <Card key={session.id} className="space-y-3"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-[18px] font-semibold">{session.title}</h2><p className="mt-1 text-[14px] text-[var(--text-secondary)]">{formatDhakaTimestamp(session.starts_at)} · {session.duration_minutes} min</p><div className="mt-1 flex flex-wrap items-center gap-2"><Badge tone="neutral">{session.platform}</Badge>{session.topic_id && <Badge tone="info">{topics.find(topic => topic.id === session.topic_id)?.name ?? "Topic"}</Badge>}</div></div><div className="flex gap-2"><Button variant="secondary" aria-label="Edit class" onClick={() => startEdit(session)}><Pencil size={18}/></Button><Button variant="danger" aria-label="Delete class" onClick={() => setConfirmDelete(session)}><Trash2 size={18}/></Button></div></div>{session.note && <p className="whitespace-pre-wrap text-[14px] text-[var(--text-secondary)]">{session.note}</p>}{session.join_url && <a href={session.join_url} target="_blank" rel="noopener noreferrer" className="break-all text-[14px] text-[var(--accent-700)]">Join link</a>}{session.recording_url && <a href={session.recording_url} target="_blank" rel="noopener noreferrer" className="break-all text-[14px] text-[var(--accent-700)]">Recording</a>}</Card>)}</div>}
  </div>
  <Modal open={formOpen} onOpenChange={setFormOpen} title={editing ? "Edit class" : "Add class"} description="Set the batch, schedule, and class details." fullScreen footer={<><Button variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>Cancel</Button><Button type="submit" form="class-form" loading={saving}>{saving ? "Saving…" : "Save class"}</Button></>}>
    <form id="class-form" onSubmit={save} className="space-y-4"><Input label="Title" required value={form.title} onChange={event => setForm(current => ({ ...current, title: event.target.value }))}/><Select label="Chapter" value={form.chapter_id} onChange={event => setForm(current => ({ ...current, chapter_id: event.target.value, topic_id: "" }))}><option value="">No specific chapter</option>{chapters.map(chapter => <option key={chapter.id} value={chapter.id}>{chapter.name}</option>)}</Select><Select label="Topic" value={form.topic_id} disabled={!form.chapter_id} onChange={event => setForm(current => ({ ...current, topic_id: event.target.value }))}><option value="">{form.chapter_id ? "No specific topic" : "Select a chapter first"}</option>{topics.filter(topic => topic.chapter_id === form.chapter_id).map(topic => <option key={topic.id} value={topic.id}>{topic.name}</option>)}</Select><Input label="Date and time (Dhaka)" type="datetime-local" required value={form.starts_at} onChange={event => setForm(current => ({ ...current, starts_at: event.target.value }))}/><Input label="Duration (minutes)" type="number" min="1" step="1" required value={form.duration_minutes} onChange={event => setForm(current => ({ ...current, duration_minutes: event.target.value }))}/><Select label="Platform" value={form.platform} onChange={event => setForm(current => ({ ...current, platform: event.target.value as Platform }))}>{platforms.map(platform => <option key={platform} value={platform}>{platform}</option>)}</Select>{form.platform !== "offline" && <Input label="Join link (optional)" type="url" value={form.join_url} onChange={event => setForm(current => ({ ...current, join_url: event.target.value }))} helper="Must start with https://"/>}<Input label="Recording link (optional)" type="url" value={form.recording_url} onChange={event => setForm(current => ({ ...current, recording_url: event.target.value }))} helper="Must start with https://"/><label className="block text-[14px] font-medium text-[var(--text-secondary)]">Note<textarea rows={4} value={form.note} onChange={event => setForm(current => ({ ...current, note: event.target.value }))} className="ds-input mt-1.5 min-h-24 w-full resize-y"/></label>{error && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{error}</p>}</form>
  </Modal>
  <Modal open={!!confirmDelete} onOpenChange={open => { if (!open) setConfirmDelete(null); }} title="Delete class?" description={`Delete “${confirmDelete?.title ?? "this session"}”? This cannot be undone.`} footer={<><Button variant="secondary" onClick={() => setConfirmDelete(null)}>Cancel</Button><Button variant="danger" loading={!!deletingId} onClick={() => void remove()}>Delete class</Button></>}>{null}</Modal>
  </>;
}
