import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { AlertCircle, Pencil, Pin, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import AdminNavigation from "@/components/AdminNavigation";
import StaffNavigation from "@/components/StaffNavigation";
import { Badge, Button, Card, Checkbox, EmptyState, Input, Modal, PageHeader, Select, Skeleton } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type Role = "admin" | "teacher";
type Audience = "all" | "batch" | "branch";
type Branch = "muktarpara" | "satpai" | "online";
type Notice = { id: string; title: string; body: string; audience: Audience; batch_id: string | null; branch: Branch | null; is_pinned: boolean; expires_at: string | null; created_by: string; created_at: string };
type Batch = { id: string; name: string; branch: Branch };
type FormState = { title: string; body: string; audience: Audience; batch_id: string; branch: Branch; expires_at: string; is_pinned: boolean };
const blankForm: FormState = { title: "", body: "", audience: "all", batch_id: "", branch: "muktarpara", expires_at: "", is_pinned: false };
const branchNames: Record<Branch, string> = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };
const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "Asia/Dhaka" });

export default function StaffNotices() {
  const { user, profile, loading: authLoading } = useAuth();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Notice | null>(null);
  const [form, setForm] = useState<FormState>(blankForm);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    const [noticeResult, batchResult] = await Promise.all([
      supabase.from("notices").select("id, title, body, audience, batch_id, branch, is_pinned, expires_at, created_by, created_at").order("created_at", { ascending: false }),
      supabase.from("batches").select("id, name, branch").order("name"),
    ]);
    if (noticeResult.error || batchResult.error) {
      setError(noticeResult.error?.message ?? batchResult.error?.message ?? "Could not load notices.");
    } else {
      setNotices(((noticeResult.data ?? []) as Notice[]).sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned) || Date.parse(b.created_at) - Date.parse(a.created_at)));
      setBatches((batchResult.data ?? []) as Batch[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => { if (profile?.role === "admin" || profile?.role === "teacher") void load(); }, [profile?.role, load]);

  if (authLoading) return <main className="min-h-screen p-4 md:p-8"><Skeleton className="mx-auto h-12 max-w-5xl"/><Skeleton className="mx-auto mt-5 h-64 max-w-5xl"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin" && profile.role !== "teacher") return <Navigate to={`/${profile.role}`} replace/>;

  const role: Role = profile.role;
  const canEdit = (notice: Notice) => role === "admin" || notice.created_by === user.id;
  const closeForm = () => { if (!saving) { setFormOpen(false); setEditing(null); setForm(blankForm); } };
  const startNew = () => { setEditing(null); setForm(blankForm); setError(""); setFormOpen(true); };
  const startEdit = (notice: Notice) => {
    setEditing(notice);
    setForm({ title: notice.title, body: notice.body, audience: notice.audience, batch_id: notice.batch_id ?? "", branch: notice.branch ?? "muktarpara", expires_at: notice.expires_at ? notice.expires_at.slice(0, 10) : "", is_pinned: notice.is_pinned });
    setError(""); setFormOpen(true);
  };
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(""); setSaving(true);
    const values = {
      title: form.title.trim(), body: form.body, audience: form.audience,
      batch_id: form.audience === "batch" ? form.batch_id : null,
      branch: form.audience === "branch" ? form.branch : null,
      is_pinned: form.is_pinned,
      expires_at: form.expires_at ? `${form.expires_at}T23:59:59+06:00` : null,
    };
    const result = editing
      ? await supabase.from("notices").update(values).eq("id", editing.id).select("id").maybeSingle()
      : await supabase.from("notices").insert({ ...values, created_by: user.id }).select("id").maybeSingle();
    if (result.error) { setError(result.error.message); setSaving(false); return; }
    if (!result.data) { setError("This notice could not be changed. You may not have permission."); setSaving(false); return; }
    setSaving(false); closeForm(); await load();
  };
  const deleteNotice = async (notice: Notice) => {
    if (!window.confirm(`Delete “${notice.title}”? This cannot be undone.`)) return;
    setDeletingId(notice.id); setError("");
    const { error: deleteError } = await supabase.from("notices").delete().eq("id", notice.id);
    if (deleteError) setError(deleteError.message);
    else setNotices(rows => rows.filter(row => row.id !== notice.id));
    setDeletingId("");
  };
  const audienceLabel = (notice: Notice) => notice.audience === "batch" ? `Batch: ${batches.find(batch => batch.id === notice.batch_id)?.name ?? "Unavailable"}` : notice.audience === "branch" ? `Branch: ${notice.branch ? branchNames[notice.branch] : "Unavailable"}` : "All students";

  return <main className="min-h-screen bg-[var(--page-background)] pb-[calc(80px+env(safe-area-inset-bottom))] text-[var(--text-primary)] md:pb-8">
    {role === "admin" ? <AdminNavigation/> : <StaffNavigation/>}
    <div className="mx-auto max-w-[1120px] space-y-5 px-4 py-5 md:px-6 md:py-8 lg:px-8">
      <PageHeader title="Notices" actions={<Button onClick={startNew}><Plus size={20}/>New Notice</Button>}/>
      {error && <p role="alert" className="flex items-start gap-2 rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]"><AlertCircle size={20}/><span className="break-words">{error}</span></p>}
      {loading ? <div className="space-y-3">{[0,1,2].map(item => <Skeleton key={item} className="h-36 w-full"/>)}</div> : notices.length === 0 ? <EmptyState title="No notices yet" help="Create a notice to share an update with students." action={<Button variant="secondary" onClick={startNew}><Plus size={20}/>New Notice</Button>}/> : <div className="space-y-3">{notices.map(notice => <Card key={notice.id} className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="break-words text-[18px] font-semibold">{notice.title}</h2>{notice.is_pinned && <Badge tone="info"><span className="inline-flex items-center gap-1"><Pin size={14}/>Pinned</span></Badge>}</div><div className="mt-2 flex flex-wrap gap-2"><Badge tone="neutral">{audienceLabel(notice)}</Badge><span className="text-[12px] text-[var(--text-muted)]">{dateFormat.format(new Date(notice.created_at))}</span>{notice.expires_at && <span className="text-[12px] text-[var(--text-muted)]">Expires {dateFormat.format(new Date(notice.expires_at))}</span>}</div></div>{canEdit(notice) && <div className="flex gap-2"><Button variant="secondary" onClick={() => startEdit(notice)} aria-label={`Edit ${notice.title}`}><Pencil size={18}/><span className="hidden sm:inline">Edit</span></Button><Button variant="danger" disabled={deletingId === notice.id} loading={deletingId === notice.id} onClick={() => void deleteNotice(notice)} aria-label={`Delete ${notice.title}`}><Trash2 size={18}/><span className="hidden sm:inline">Delete</span></Button></div>}</div>
        <p className="whitespace-pre-wrap break-words text-[14px] text-[var(--text-secondary)]">{notice.body}</p>
      </Card>)}</div>}
    </div>
    <Modal open={formOpen} onOpenChange={open => { if (!open) closeForm(); }} title={editing ? "Edit notice" : "New notice"} description="Share an update with students." fullScreen footer={<><Button variant="secondary" type="button" onClick={closeForm} disabled={saving}>Cancel</Button><Button type="submit" form="notice-form" loading={saving}>{saving ? "Saving…" : editing ? "Save changes" : "Publish notice"}</Button></>}>
      <form id="notice-form" onSubmit={save} className="space-y-4">
        <Input label="Title" required maxLength={160} value={form.title} onChange={event => setForm(current => ({ ...current, title: event.target.value }))} placeholder="Notice title"/>
        <label className="block text-[14px] font-medium text-[var(--text-secondary)]">Body<textarea required rows={6} value={form.body} onChange={event => setForm(current => ({ ...current, body: event.target.value }))} className="ds-input mt-1.5 min-h-32 w-full resize-y whitespace-pre-wrap" placeholder="Write your notice. Line breaks will be preserved."/></label>
        <Select label="Audience" value={form.audience} onChange={event => setForm(current => ({ ...current, audience: event.target.value as Audience }))}><option value="all">All students</option><option value="batch">A batch</option><option value="branch">A branch</option></Select>
        {form.audience === "batch" && <Select label="Batch" required value={form.batch_id} onChange={event => setForm(current => ({ ...current, batch_id: event.target.value }))}><option value="">Choose a batch</option>{batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name}{batch.branch ? ` · ${branchNames[batch.branch]}` : ""}</option>)}</Select>}
        {form.audience === "branch" && <Select label="Branch" value={form.branch} onChange={event => setForm(current => ({ ...current, branch: event.target.value as Branch }))}>{Object.entries(branchNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>}
        <Input label="Expiry date (optional)" type="date" value={form.expires_at} onChange={event => setForm(current => ({ ...current, expires_at: event.target.value }))}/>
        <Checkbox label="Pin this notice" checked={form.is_pinned} onChange={event => setForm(current => ({ ...current, is_pinned: event.target.checked }))}/>
        {error && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{error}</p>}
      </form>
    </Modal>
  </main>;
}
