import { useCallback, useEffect, useMemo, useState, type DragEvent, type FormEvent } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { AlertCircle, File, FileText, Image as ImageIcon, Link2, MoreHorizontal, Pencil, Plus, Search, Share2, Trash2, Users } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Badge, Button, Card, ConfirmDialog, EmptyState, Input, Modal, PageHeader, Select, Skeleton, Textarea } from "@/components/design-system";
import { supabase } from "@/lib/supabase";
import "@/components/staff-materials-library.css";

type Kind = "note" | "pdf" | "question" | "video" | "link";
export type Batch = { id: string; name: string; branch: string | null; course_id: string; is_active: boolean; courseName: string };
type Topic = { id: string; name: string };
type Material = { id: string; title: string; description: string | null; kind: Kind; file_path: string | null; external_url: string | null; status: "draft" | "published"; topic_id: string | null; share_count: number; batch_ids: string[]; created_at?: string };
type MaterialForm = { title: string; description: string; kind: Kind; topic_id: string; status: "draft" | "published"; external_url: string; file: File | null; batchIds: string[] };
const kinds: Kind[] = ["note", "pdf", "question", "video", "link"];
const maxFileSize = 10 * 1024 * 1024;
const branches: Record<string, string> = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };
const emptyForm = (): MaterialForm => ({ title: "", description: "", kind: "note", topic_id: "", status: "draft", external_url: "", file: null, batchIds: [] });
const safeFileName = (name: string) => name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(-120) || "file";

export function BatchPicker({ batches, selected, onChange }: { batches: Batch[]; selected: string[]; onChange: (ids: string[]) => void }) {
  const [course, setCourse] = useState("");
  const [searchValue, setSearchValue] = useState("");
  const courses = useMemo(() => [...new Map(batches.map(batch => [batch.course_id, batch.courseName])).entries()], [batches]);
  const matching = batches.filter(batch => `${batch.name} ${batch.branch ? branches[batch.branch] ?? batch.branch : ""}`.toLocaleLowerCase().includes(searchValue.trim().toLocaleLowerCase()));
  const branchNames = [...new Set(matching.map(batch => batch.branch ? branches[batch.branch] ?? batch.branch : "Other"))];
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter(value => value !== id) : [...selected, id]);
  const choose = (rows: Batch[], add: boolean) => onChange(add ? [...new Set([...selected, ...rows.map(batch => batch.id)])] : selected.filter(id => !rows.some(batch => batch.id === id)));
  const renderBatch = (batch: Batch) => <label key={batch.id} className={`staff-batch-chip ${selected.includes(batch.id) ? "is-selected" : ""}`}><input type="checkbox" checked={selected.includes(batch.id)} onChange={() => toggle(batch.id)}/><span>{batch.name} - {batch.branch ? branches[batch.branch] ?? batch.branch : "—"}</span></label>;
  return <section className="staff-batch-picker">
    <div className="staff-batch-heading"><div><h3>Select batches</h3><p>New batches created later will not be selected automatically.</p></div><strong>{selected.length} of {batches.length} batches selected</strong></div>
    {!!selected.length && <div className="staff-selected-batches">{batches.filter(batch => selected.includes(batch.id)).map(batch => <button type="button" key={batch.id} onClick={() => toggle(batch.id)} aria-label={`Remove ${batch.name}`}><span>{batch.name}</span><span aria-hidden="true">×</span></button>)}</div>}
    <label className="staff-picker-search"><Search size={16}/><input aria-label="Search batches" value={searchValue} onChange={event => setSearchValue(event.target.value)} placeholder="Search batch or branch"/></label>
    <div className="staff-batch-shortcuts"><Button type="button" variant="ghost" onClick={() => choose(batches, true)}>Select all</Button><Button type="button" variant="ghost" onClick={() => onChange([])}>Clear</Button><Select aria-label="Select all batches of a course" value={course} onChange={event => setCourse(event.target.value)}><option value="">Select course</option>{courses.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</Select><Button type="button" variant="ghost" disabled={!course} onClick={() => choose(batches.filter(batch => batch.course_id === course), true)}>Select course batches</Button></div>
    <div className="staff-picker-groups">{[true, false].map(active => { const rows = matching.filter(batch => batch.is_active === active); if (!rows.length) return null; return <div key={String(active)} className={!active ? "staff-inactive-group" : ""}>{!active && <h4>Inactive batches</h4>}{active && <h4>Active batches</h4>}{branchNames.map(branch => { const branchRows = rows.filter(batch => (batch.branch ? branches[batch.branch] ?? batch.branch : "Other") === branch); if (!branchRows.length) return null; const isAll = branchRows.every(batch => selected.includes(batch.id)); return <section key={`${active}-${branch}`} className="staff-picker-branch"><div><h5>{branch}</h5><button type="button" onClick={() => choose(branchRows, !isAll)}>{isAll ? "Clear" : "Select all"} in this branch</button></div><div className="staff-batch-grid">{branchRows.map(renderBatch)}</div></section>; })}</div>; })}</div>
  </section>;
}

function BatchChecklist(props: { batches: Batch[]; selected: string[]; onChange: (ids: string[]) => void }) { return <BatchPicker {...props}/>; }

export default function StaffMaterials() {
  const { user, profile, loading: authLoading } = useAuth();
  const rolePath = useLocation().pathname.startsWith("/admin") ? "admin" : "teacher";
  const [batches, setBatches] = useState<Batch[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [batchFilter, setBatchFilter] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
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
  const [pendingPublishId, setPendingPublishId] = useState("");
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
    if (form.status === "published" && form.batchIds.length === 0 && !window.confirm("Published but not shared with any batch - students cannot see it. Continue?")) return;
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
    if (pendingPublishId && shareIds.length === 0) { setError("Select at least one batch before publishing."); return; }
    const removed = (sharing?.batch_ids ?? []).filter(id => !shareIds.includes(id)).length;
    if (removed && !confirmShare) { setConfirmShare(true); return; }
    setBusy(true); setError("");
    const { error: issue } = await supabase.rpc("set_material_shares", { p_material_id: sharing?.id, p_batch_ids: shareIds });
    if (issue) setError(issue.message);
    else {
      if (pendingPublishId && shareIds.length) {
        const { error: publishIssue } = await supabase.from("materials").update({ status: "published" }).eq("id", pendingPublishId);
        if (publishIssue) setError(publishIssue.message);
        setPendingPublishId("");
      }
      setSharing(null); setConfirmShare(false); await loadMaterials();
    }
    setBusy(false);
  };
  const openShare = (item: Material) => { setSharing(item); setShareIds(item.batch_ids ?? []); setConfirmShare(false); };
  const setStatus = async (item: Material) => {
    if (item.status === "draft" && (item.share_count ?? item.batch_ids?.length ?? 0) === 0) { setPendingPublishId(item.id); openShare(item); return; }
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

  const visibleMaterials = materials.filter(item => statusFilter === "all" || item.status === statusFilter);
  const acceptFile = (file: File | undefined) => {
    if (!file) return;
    setField("file", file);
    setField("external_url", "");
  };
  const dragOver = (event: DragEvent<HTMLLabelElement>) => { event.preventDefault(); };
  const dropFile = (event: DragEvent<HTMLLabelElement>) => { event.preventDefault(); acceptFile(event.dataTransfer.files[0]); };
  const materialActions = (item: Material) => <details className="staff-row-menu"><summary aria-label={`More actions for ${item.title}`}><MoreHorizontal size={19}/></summary><div className="staff-row-menu-panel"><button type="button" onClick={() => openShare(item)}><Share2 size={16}/>Share</button><button type="button" onClick={() => startEdit(item)}><Pencil size={16}/>Edit</button><button type="button" onClick={() => void setStatus(item)}>{item.status === "published" ? "Unpublish" : "Publish"}</button><button type="button" className="is-danger" onClick={() => setDeleteItem(item)}><Trash2 size={16}/>Delete</button></div></details>;
  const materialIcon = (item: Material) => { const iconType = item.kind === "pdf" ? "pdf" : item.kind === "link" || item.external_url ? "link" : item.kind === "video" ? "video" : "file"; const Icon = iconType === "pdf" ? FileText : iconType === "link" ? Link2 : iconType === "video" ? ImageIcon : File; return <span className={`staff-file-icon staff-file-icon-${iconType}`}><Icon size={20}/></span>; };
  const batchChips = (item: Material) => { const ids = item.batch_ids ?? []; const count = item.share_count ?? ids.length; return <div className="staff-shared-cell"><span className="staff-share-count"><Users size={14}/>Shared with {count} {count === 1 ? "batch" : "batches"}</span>{count === 0 ? <span className="staff-unshared-hint">Not shared with any batch</span> : <div className="staff-batch-tags">{ids.slice(0, 2).map(id => { const batch = batches.find(row => row.id === id); return batch ? <span key={id}>{batch.name}</span> : null; })}{count > 2 && <span>+{count - 2}</span>}</div>}</div>; };
  const materialRows = (rows: Material[]) => rows.map(item => <article key={item.id} className="staff-library-row"><div className="staff-file-cell">{materialIcon(item)}<div><h2>{item.title}</h2><p>{item.topic_id ? topics.find(topic => topic.id === item.topic_id)?.name ?? "Topic" : "No topic"}</p></div></div><div className="staff-row-status"><Badge tone={item.status === "published" ? "success" : "neutral"}>{item.status === "published" ? "Published" : "Draft"}</Badge></div>{batchChips(item)}<div className="staff-added-date">{item.created_at ? new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(item.created_at)) : "—"}</div><div className="staff-row-actions"><Button variant="secondary" className="staff-phone-share" onClick={() => openShare(item)}><Share2 size={16}/>Share</Button>{materialActions(item)}</div></article>);
  return <main className="staff-library-page mx-auto min-h-screen max-w-6xl space-y-5 px-4 py-5 md:px-6 md:py-8">
    <PageHeader title="Materials" subtitle="শিক্ষাসামগ্রী" actions={<Button onClick={startAdd}><Plus size={18}/>Add material</Button>}/>
    <Card className="staff-library-filters"><div className="staff-library-search"><Search size={18}/><Input aria-label="Search library" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search materials…"/></div><Select label="Batch" value={batchFilter} onChange={event => setBatchFilter(event.target.value)}><option value="">All batches</option>{batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name} - {batch.branch ? branches[batch.branch] ?? batch.branch : "—"}</option>)}</Select><div className="staff-status-segment" role="group" aria-label="Filter by status">{[{ value: "all", label: "All" }, { value: "published", label: "Published" }, { value: "draft", label: "Draft" }].map(option => <button key={option.value} type="button" aria-pressed={statusFilter === option.value} onClick={() => setStatusFilter(option.value)}>{option.label}</button>)}</div></Card>
    {error && <div role="alert" className="staff-library-error"><span><AlertCircle size={18}/>{error}</span><Button variant="secondary" onClick={() => { void load(); void loadMaterials(); }}>Retry</Button></div>}
    {loading ? <div className="staff-library-list">{[1,2,3,4].map(i => <div key={i} className="staff-library-skeleton"><span/><i/><i/><b/></div>)}</div> : visibleMaterials.length === 0 ? <div className="staff-library-empty"><svg viewBox="0 0 120 90" role="img" aria-label="An open book"><path d="M12 25c17-7 31-4 48 6v43c-17-10-31-13-48-6zM108 25c-17-7-31-4-48 6v43c17-10 31-13 48-6z" fill="#F0FDFA" stroke="#0F766E" strokeWidth="3"/><path d="M60 31v43M23 37c10-2 19 0 27 4m47-4c-10-2-19 0-27 4" fill="none" stroke="#0F766E" strokeWidth="3" strokeLinecap="round"/></svg><h2>{materials.length ? "No materials match these filters" : "Your library is empty"}</h2><p>{materials.length ? "Try a different status or search." : "Add a learning resource to get started."}</p><Button onClick={startAdd}><Plus size={18}/>Add material</Button></div> : <section className="staff-library-list" aria-label="Materials"><div className="staff-library-column-head"><span>File</span><span>Status</span><span>Shared with</span><span>Added</span><span className="sr-only">Actions</span></div>{materialRows(visibleMaterials)}</section>}
    <Modal open={formOpen} onOpenChange={open => { if (!open && !busy) setFormOpen(false); }} title={editing ? "Edit material" : "Add material"} description="Build a resource for your batch library." fullScreen footer={<><Button variant="secondary" disabled={busy} onClick={() => setFormOpen(false)}>Cancel</Button><Button type="submit" form="library-form" loading={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Add material"}</Button></>}>
      <form id="library-form" onSubmit={event => void saveMaterial(event)} className="space-y-4"><Input label="Title" required value={form.title} onChange={event => setField("title", event.target.value)}/><Textarea label="Description" rows={3} value={form.description} onChange={event => setField("description", event.target.value)}/><div className="grid gap-3 sm:grid-cols-2"><Select label="Kind" value={form.kind} onChange={event => setField("kind", event.target.value as Kind)}>{kinds.map(kind => <option key={kind} value={kind}>{kind}</option>)}</Select><Select label="Topic (optional)" value={form.topic_id} onChange={event => setField("topic_id", event.target.value)}><option value="">No topic</option>{topics.map(topic => <option key={topic.id} value={topic.id}>{topic.name}</option>)}</Select></div><Input label="File (PDF, JPG, PNG · max 10 MB)" type="file" accept="application/pdf,image/jpeg,image/png" onChange={event => { setField("file", event.target.files?.[0] ?? null); if (event.target.files?.[0]) setField("external_url", ""); }}/><Input label="External link" type="url" value={form.external_url} onChange={event => { setField("external_url", event.target.value); if (event.target.value) setField("file", null); }} placeholder="https://…" helper={editing ? "Keep the existing source or select a replacement file." : "Provide a file or an external link."}/><Select label="Status" value={form.status} onChange={event => setField("status", event.target.value as MaterialForm["status"])}><option value="draft">Draft</option><option value="published">Published</option></Select>{!editing && <BatchChecklist batches={batches} selected={form.batchIds} onChange={ids => setField("batchIds", ids)}/ >}{error && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)]">{error}</p>}</form>
    </Modal>
    <Modal open={!!sharing} onOpenChange={open => { if (!open && !busy) setSharing(null); }} title="Share material" description={sharing?.title} footer={<><Button variant="secondary" disabled={busy} onClick={() => setSharing(null)}>Cancel</Button><Button loading={busy} onClick={() => void saveShares()}>{busy ? "Saving…" : "Save sharing"}</Button></>}><div className="space-y-3">{sharing && <BatchChecklist batches={batches} selected={shareIds} onChange={setShareIds}/>}</div></Modal>
    <ConfirmDialog open={confirmShare} onOpenChange={setConfirmShare} title="Remove batch access?" description={`This removes access for ${(sharing?.batch_ids ?? []).filter(id => !shareIds.includes(id)).length} batches. The file is NOT deleted.`} onConfirm={() => { setConfirmShare(false); void saveShares(); }} loading={busy} confirmLabel="Remove access"/>
    <ConfirmDialog open={!!deleteItem} onOpenChange={open => { if (!open && !removing) setDeleteItem(null); }} title="Delete material?" description={`Shared with ${deleteItem?.share_count ?? deleteItem?.batch_ids?.length ?? 0} batches. Deleting removes it for all of them.`} onConfirm={() => void removeMaterial()} loading={removing} confirmLabel="Delete material"/>
  </main>;
}
