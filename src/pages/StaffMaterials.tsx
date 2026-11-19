import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { AlertCircle, BookOpen, ExternalLink, Pencil, Plus, Share2, Trash2 } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Badge, Button, Card, ConfirmDialog, EmptyState, Input, Modal, PageHeader, Select, Skeleton, Textarea } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type Kind = "note" | "pdf" | "question" | "video" | "link";
type Batch = { id: string; name: string; branch: string | null; course_id: string; is_active: boolean; courseName: string };
type Topic = { id: string; name: string };
type Material = { id: string; title: string; description: string | null; kind: Kind; file_path: string | null; external_url: string | null; status: "draft" | "published"; topic_id: string | null; share_count: number; batch_ids: string[] };
type MaterialForm = { title: string; description: string; kind: Kind; topic_id: string; status: "draft" | "published"; external_url: string; file: File | null; batchIds: string[] };
const kinds: Kind[] = ["note", "pdf", "question", "video", "link"];
const maxFileSize = 10 * 1024 * 1024;
const branches: Record<string, string> = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };
const emptyForm = (): MaterialForm => ({ title: "", description: "", kind: "note", topic_id: "", status: "draft", external_url: "", file: null, batchIds: [] });
const safeFileName = (name: string) => name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(-120) || "file";

function BatchChecklist({ batches, selected, onChange }: { batches: Batch[]; selected: string[]; onChange: (ids: string[]) => void }) {
  const [course, setCourse] = useState("");
  const courses = useMemo(() => [...new Map(batches.map(batch => [batch.course_id, batch.courseName])).entries()], [batches]);
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter(value => value !== id) : [...selected, id]);
  return <section className="space-y-3 rounded-xl border border-[var(--border)] p-3">
    <div><h3 className="text-sm font-semibold text-[var(--text-primary)]">Share with batches</h3><p className="mt-1 text-xs text-[var(--text-muted)]">New batches created later will not be selected automatically.</p></div>
    <div className="flex flex-wrap gap-2"><Button type="button" variant="secondary" onClick={() => onChange(batches.map(batch => batch.id))}>All batches</Button><Select aria-label="Course" value={course} onChange={event => setCourse(event.target.value)} className="min-w-40"><option value="">Choose course</option>{courses.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</Select><Button type="button" variant="secondary" disabled={!course} onClick={() => onChange([...new Set([...selected, ...batches.filter(batch => batch.course_id === course).map(batch => batch.id)])])}>All batches of a course</Button><Button type="button" variant="ghost" onClick={() => onChange([])}>Clear</Button></div>
    <div className="max-h-52 space-y-1 overflow-y-auto">{[...batches].sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.name.localeCompare(b.name)).map(batch => <label key={batch.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 text-sm text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"><input type="checkbox" className="h-4 w-4 accent-[var(--accent-600)]" checked={selected.includes(batch.id)} onChange={() => toggle(batch.id)}/><span>{batch.name} - {batch.branch ? branches[batch.branch] ?? batch.branch : "—"}</span>{!batch.is_active && <span className="text-xs text-[var(--text-muted)]">Inactive</span>}</label>)}</div>
  </section>;
}

export default function StaffMaterials() {
  const { user, profile, loading: authLoading } = useAuth();
  const rolePath = useLocation().pathname.startsWith("/admin") ? "admin" : "teacher";
  const [batches, setBatches] = useState<Batch[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [batchFilter, setBatchFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<MaterialForm>(emptyForm());
  const [editing, setEditing] = useState<Material | null>(null);
  const [sharing, setSharing] = useState<Material | null>(null);
  const [shareIds, setShareIds] = useState<string[]>([]);
  const [deleteItem, setDeleteItem] = useState<Material | null>(null);
  const [confirmShare, setConfirmShare] = useState(false);
  const [removing, setRemoving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    const [batchResult, topicResult] = await Promise.all([
      supabase.from("batches").select("id, name, branch, course_id, is_active").order("name"),
      supabase.from("topics").select("id, name").order("name"),
    ]);
    if (batchResult.error || topicResult.error) { setError("Could not load library filters."); setLoading(false); return; }
    const courseIds = [...new Set((batchResult.data ?? []).map(row => row.course_id))];
    const courseResult = courseIds.length ? await supabase.from("courses").select("id, name").in("id", courseIds) : { data: [], error: null };
    if (courseResult.error) { setError("Could not load batch courses."); setLoading(false); return; }
    const courseNames = new Map((courseResult.data ?? []).map(row => [row.id, row.name]));
    setBatches((batchResult.data ?? []).map(batch => ({ ...batch, courseName: courseNames.get(batch.course_id) ?? "Unknown course" })) as Batch[]);
    setTopics((topicResult.data ?? []) as Topic[]);
    setLoading(false);
  }, []);

  const loadMaterials = useCallback(async () => {
    setLoading(true); setError("");
    const { data, error: issue } = await supabase.rpc("staff_materials_library", { p_batch_id: batchFilter || null, p_search: search.trim() || null });
    if (issue) setError("Could not load materials. Please retry.");
    else setMaterials((data ?? []) as Material[]);
    setLoading(false);
  }, [batchFilter, search]);
  useEffect(() => { if (profile?.role === rolePath) void load(); }, [profile?.role, rolePath, load]);
  useEffect(() => { if (profile?.role === rolePath) void loadMaterials(); }, [profile?.role, rolePath, loadMaterials]);

  if (authLoading) return <div className="mx-auto max-w-5xl space-y-4 px-4 py-8"><Skeleton className="h-16"/><Skeleton className="h-40"/></div>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== rolePath) return <Navigate to={`/${profile.role}`} replace/>;

  const setField = <K extends keyof MaterialForm>(key: K, value: MaterialForm[K]) => setForm(current => ({ ...current, [key]: value }));
  const startAdd = () => { setEditing(null); setForm(emptyForm()); setError(""); setFormOpen(true); };
  const startEdit = (item: Material) => { setEditing(item); setForm({ title: item.title, description: item.description ?? "", kind: item.kind, topic_id: item.topic_id ?? "", status: item.status, external_url: item.external_url ?? "", file: null, batchIds: item.batch_ids ?? [] }); setError(""); setFormOpen(true); };
  const saveMaterial = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError("");
    if (Boolean(form.file) === Boolean(form.external_url.trim()) && !editing) { setError("Choose either a file or an external link."); return; }
    if (form.file && (!(["application/pdf", "image/jpeg", "image/png"].includes(form.file.type)) || form.file.size > maxFileSize)) { setError("Choose a PDF, JPG, or PNG file up to 10 MB."); return; }
    if (form.external_url.trim() && !/^https:\/\//i.test(form.external_url.trim())) { setError("External links must use HTTPS."); return; }
    setBusy(true);
    const id = editing?.id ?? crypto.randomUUID();
    let filePath = editing?.file_path ?? null;
    let uploaded = false;
    if (form.file) {
      filePath = `${id}/${safeFileName(form.file.name)}`;
      const { error: uploadIssue } = await supabase.storage.from("materials").upload(filePath, form.file, { contentType: form.file.type, upsert: false });
      if (uploadIssue) { setError(uploadIssue.message); setBusy(false); return; }
      uploaded = true;
    }
    const values = { title: form.title.trim(), description: form.description.trim() || null, kind: form.kind, topic_id: form.topic_id || null, status: form.status, file_path: form.file ? filePath : editing ? editing.file_path : null, external_url: form.file ? null : form.external_url.trim() || (editing ? editing.external_url : null) };
    const result = editing ? await supabase.from("materials").update(values).eq("id", id) : await supabase.from("materials").insert({ id, ...values });
    if (result.error) {
      if (uploaded && filePath) await supabase.storage.from("materials").remove([filePath]);
      setError(result.error.message); setBusy(false); return;
    }
    if (!editing) {
      const { error: shareIssue } = await supabase.rpc("set_material_shares", { p_material_id: id, p_batch_ids: form.batchIds });
      if (shareIssue) { setError("Material added, but batch sharing could not be saved. Retry using Share."); setBusy(false); await loadMaterials(); return; }
    }
    setBusy(false); setFormOpen(false); await loadMaterials();
  };
  const saveShares = async () => {
    const removed = (sharing?.batch_ids ?? []).filter(id => !shareIds.includes(id)).length;
    if (removed && !confirmShare) { setConfirmShare(true); return; }
    setBusy(true); setError("");
    const { error: issue } = await supabase.rpc("set_material_shares", { p_material_id: sharing?.id, p_batch_ids: shareIds });
    if (issue) setError(issue.message);
    else { setSharing(null); setConfirmShare(false); await loadMaterials(); }
    setBusy(false);
  };
  const openShare = (item: Material) => { setSharing(item); setShareIds(item.batch_ids ?? []); setConfirmShare(false); };
  const setStatus = async (item: Material) => {
    const { error: issue } = await supabase.from("materials").update({ status: item.status === "published" ? "draft" : "published" }).eq("id", item.id);
    if (issue) setError(issue.message); else await loadMaterials();
  };
  const removeMaterial = async () => {
    if (!deleteItem) return;
    setRemoving(true); setError("");
    const { error: issue } = await supabase.from("materials").delete().eq("id", deleteItem.id);
    if (issue) { setError(issue.message); setRemoving(false); return; }
    if (deleteItem.file_path) {
      const { error: storageIssue } = await supabase.storage.from("materials").remove([deleteItem.file_path]);
      if (storageIssue) setError(`Material deleted, but its file could not be removed: ${storageIssue.message}`);
    }
    setDeleteItem(null); setRemoving(false); await loadMaterials();
  };
  const view = async (item: Material) => {
    if (item.external_url) { window.open(item.external_url, "_blank", "noopener,noreferrer"); return; }
    if (!item.file_path) return;
    const { data, error: issue } = await supabase.storage.from("materials").createSignedUrl(item.file_path, 60);
    if (issue || !data?.signedUrl) { setError("Could not create a temporary file link."); return; }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  };

  return <main className="mx-auto min-h-screen max-w-6xl space-y-5 px-4 py-5 md:px-6 md:py-8">
    <PageHeader title="Library" subtitle="লাইব্রেরি" actions={<Button onClick={startAdd}><Plus size={18}/>Add material</Button>}/>
    <Card className="grid gap-3 sm:grid-cols-2"><Select label="Batch" value={batchFilter} onChange={event => setBatchFilter(event.target.value)}><option value="">All batches</option>{batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name} - {batch.branch ? branches[batch.branch] ?? batch.branch : "—"}</option>)}</Select><Input label="Search library" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search materials…"/></Card>
    {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)]"><span className="flex items-center gap-2"><AlertCircle size={18}/>{error}</span><Button variant="secondary" onClick={() => { void load(); void loadMaterials(); }}>Retry</Button></div>}
    {loading ? <div className="grid gap-3 md:grid-cols-2">{[1,2,3,4].map(i => <Skeleton key={i} className="h-48"/>)}</div> : materials.length === 0 ? <EmptyState title="Your library is empty" help="Try another search or add a learning resource." action={<Button onClick={startAdd}><Plus size={18}/>Add material</Button>} icon={BookOpen}/> : <div className="grid gap-3 md:grid-cols-2">{materials.map(item => <Card key={item.id} className="space-y-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="break-words text-lg font-semibold text-[var(--text-primary)]">{item.title}</h2><p className="mt-1 text-sm text-[var(--text-secondary)]">{item.topic_id ? topics.find(topic => topic.id === item.topic_id)?.name ?? "Topic" : "No topic"}</p></div><div className="flex shrink-0 flex-wrap justify-end gap-1.5"><Badge tone="info">{item.kind}</Badge><Badge tone={item.status === "published" ? "success" : "warning"}>{item.status === "published" ? "Published" : "Draft"}</Badge></div></div>{item.description && <p className="line-clamp-2 whitespace-pre-wrap text-sm text-[var(--text-secondary)]">{item.description}</p>}<div><p className="text-sm font-medium text-[var(--text-secondary)]">Shared with {item.share_count ?? item.batch_ids?.length ?? 0} batches</p><div className="mt-2 flex flex-wrap gap-1.5">{(item.batch_ids ?? []).map(id => { const batch = batches.find(row => row.id === id); return batch ? <span key={id} className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 text-xs text-[var(--text-secondary)]">{batch.name}</span> : null; })}</div></div><div className="flex flex-wrap gap-2 border-t border-[var(--border)] pt-3">{(item.file_path || item.external_url) && <Button variant="secondary" onClick={() => void view(item)}><ExternalLink size={16}/>View</Button>}<Button variant="secondary" onClick={() => openShare(item)}><Share2 size={16}/>Share</Button><Button variant="secondary" onClick={() => startEdit(item)}><Pencil size={16}/>Edit</Button><Button variant="secondary" onClick={() => void setStatus(item)}>{item.status === "published" ? "Unpublish" : "Publish"}</Button><Button variant="danger" aria-label={`Delete ${item.title}`} onClick={() => setDeleteItem(item)}><Trash2 size={16}/><span className="sr-only">Delete</span></Button></div></Card>)}</div>}
    <Modal open={formOpen} onOpenChange={open => { if (!open && !busy) setFormOpen(false); }} title={editing ? "Edit material" : "Add material"} description="Build a resource for your batch library." fullScreen footer={<><Button variant="secondary" disabled={busy} onClick={() => setFormOpen(false)}>Cancel</Button><Button type="submit" form="library-form" loading={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Add material"}</Button></>}>
      <form id="library-form" onSubmit={event => void saveMaterial(event)} className="space-y-4"><Input label="Title" required value={form.title} onChange={event => setField("title", event.target.value)}/><Textarea label="Description" rows={3} value={form.description} onChange={event => setField("description", event.target.value)}/><div className="grid gap-3 sm:grid-cols-2"><Select label="Kind" value={form.kind} onChange={event => setField("kind", event.target.value as Kind)}>{kinds.map(kind => <option key={kind} value={kind}>{kind}</option>)}</Select><Select label="Topic (optional)" value={form.topic_id} onChange={event => setField("topic_id", event.target.value)}><option value="">No topic</option>{topics.map(topic => <option key={topic.id} value={topic.id}>{topic.name}</option>)}</Select></div><Input label="File (PDF, JPG, PNG · max 10 MB)" type="file" accept="application/pdf,image/jpeg,image/png" onChange={event => { setField("file", event.target.files?.[0] ?? null); if (event.target.files?.[0]) setField("external_url", ""); }}/><Input label="External link" type="url" value={form.external_url} onChange={event => { setField("external_url", event.target.value); if (event.target.value) setField("file", null); }} placeholder="https://…" helper={editing ? "Keep the existing source or select a replacement file." : "Provide a file or an external link."}/><Select label="Status" value={form.status} onChange={event => setField("status", event.target.value as MaterialForm["status"])}><option value="draft">Draft</option><option value="published">Published</option></Select>{!editing && <BatchChecklist batches={batches} selected={form.batchIds} onChange={ids => setField("batchIds", ids)}/ >}{error && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)]">{error}</p>}</form>
    </Modal>
    <Modal open={!!sharing} onOpenChange={open => { if (!open && !busy) setSharing(null); }} title="Share material" description={sharing?.title} footer={<><Button variant="secondary" disabled={busy} onClick={() => setSharing(null)}>Cancel</Button><Button loading={busy} onClick={() => void saveShares()}>{busy ? "Saving…" : "Save sharing"}</Button></>}><div className="space-y-3">{sharing && <BatchChecklist batches={batches} selected={shareIds} onChange={setShareIds}/>}</div></Modal>
    <ConfirmDialog open={confirmShare} onOpenChange={setConfirmShare} title="Remove batch access?" description={`This removes access for ${(sharing?.batch_ids ?? []).filter(id => !shareIds.includes(id)).length} batches. The file is NOT deleted.`} onConfirm={() => { setConfirmShare(false); void saveShares(); }} loading={busy} confirmLabel="Remove access"/>
    <ConfirmDialog open={!!deleteItem} onOpenChange={open => { if (!open && !removing) setDeleteItem(null); }} title="Delete material?" description={`Shared with ${deleteItem?.share_count ?? deleteItem?.batch_ids?.length ?? 0} batches. Deleting removes it for all of them.`} onConfirm={() => void removeMaterial()} loading={removing} confirmLabel="Delete material"/>
  </main>;
}
