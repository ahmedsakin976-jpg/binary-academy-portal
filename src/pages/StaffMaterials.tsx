import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { AlertCircle, Download, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import AdminNavigation from "@/components/AdminNavigation";
import StaffNavigation from "@/components/StaffNavigation";
import { Badge, Button, Card, EmptyState, Input, Modal, PageHeader, Select, Skeleton } from "@/components/design-system";
import { formatDhakaTimestamp } from "@/lib/dhakaDate";
import { supabase } from "@/lib/supabase";

type Role = "admin" | "teacher";
type Kind = "note" | "pdf" | "question" | "video" | "link";
type Batch = { id: string; name: string };
type Material = { id: string; batch_id: string; title: string; description: string | null; kind: Kind; file_path: string | null; external_url: string | null; created_at: string };
const kinds: Kind[] = ["note", "pdf", "question", "video", "link"];
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MIME_TYPES = ["application/pdf", "image/jpeg", "image/png"];
function safeFileName(name: string) { return name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(-120) || "file"; }

export default function StaffMaterials() {
  const { user, profile, loading: authLoading } = useAuth();
  const rolePath = useLocation().pathname.startsWith("/admin") ? "admin" : "teacher";
  const [batches, setBatches] = useState<Batch[]>([]);
  const [batchId, setBatchId] = useState("");
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Material | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [kind, setKind] = useState<Kind>("note");
  const [externalUrl, setExternalUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const loadBatches = useCallback(async () => {
    const { data, error: loadError } = await supabase.from("batches").select("id, name").order("name");
    if (loadError) setError(loadError.message);
    else { const rows = (data ?? []) as Batch[]; setBatches(rows); setBatchId(current => current || rows[0]?.id || ""); }
  }, []);
  const loadMaterials = useCallback(async () => {
    if (!batchId) { setMaterials([]); setLoading(false); return; }
    setLoading(true); setError("");
    const { data, error: loadError } = await supabase.from("materials").select("id, batch_id, title, description, kind, file_path, external_url, created_at").eq("batch_id", batchId).order("created_at", { ascending: false });
    if (loadError) setError(loadError.message);
    else setMaterials((data ?? []) as Material[]);
    setLoading(false);
  }, [batchId]);
  useEffect(() => { if (profile?.role === rolePath) void loadBatches(); }, [profile?.role, rolePath, loadBatches]);
  useEffect(() => { if (profile?.role === rolePath) void loadMaterials(); }, [profile?.role, rolePath, loadMaterials]);

  if (authLoading) return <main className="min-h-screen p-4 md:p-8"><Skeleton className="mx-auto h-64 max-w-5xl"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== rolePath) return <Navigate to={`/${profile.role}`} replace/>;
  const resetForm = () => { setTitle(""); setDescription(""); setKind("note"); setExternalUrl(""); setFile(null); setError(""); };
  const startNew = () => { resetForm(); setFormOpen(true); };
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError("");
    if (!batchId) { setError("Choose a batch first."); return; }
    if (Boolean(file) === Boolean(externalUrl.trim())) { setError("Choose either a file to upload or an external HTTPS link."); return; }
    if (externalUrl && !externalUrl.startsWith("https://")) { setError("Links must start with https://."); return; }
    if (file && !MIME_TYPES.includes(file.type)) { setError("Only PDF, JPEG, and PNG files are allowed."); return; }
    if (file && file.size > MAX_FILE_SIZE) { setError("Files must be 10 MB or smaller."); return; }
    setSaving(true);
    let filePath: string | null = null;
    if (file) {
      filePath = `${batchId}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
      const { error: uploadError } = await supabase.storage.from("materials").upload(filePath, file, { contentType: file.type, upsert: false });
      if (uploadError) { setError(uploadError.message); setSaving(false); return; }
    }
    const { error: insertError } = await supabase.from("materials").insert({ batch_id: batchId, title: title.trim(), description: description.trim() || null, kind, file_path: filePath, external_url: filePath ? null : externalUrl.trim() });
    if (insertError) {
      if (filePath) await supabase.storage.from("materials").remove([filePath]);
      setError(insertError.message); setSaving(false); return;
    }
    setSaving(false); setFormOpen(false); resetForm(); await loadMaterials();
  };
  const remove = async () => {
    if (!confirmDelete) return;
    const item = confirmDelete;
    setDeletingId(item.id); setError("");
    const { error: deleteError } = await supabase.from("materials").delete().eq("id", item.id);
    if (deleteError) { setError(deleteError.message); setDeletingId(""); setConfirmDelete(null); return; }
    if (item.file_path) {
      const { error: storageError } = await supabase.storage.from("materials").remove([item.file_path]);
      if (storageError) setError(`Material row deleted, but its stored file could not be removed: ${storageError.message}`);
    }
    setMaterials(rows => rows.filter(row => row.id !== item.id)); setDeletingId(""); setConfirmDelete(null);
  };
  const openMaterial = async (item: Material) => {
    setError("");
    if (item.external_url) { window.open(item.external_url, "_blank", "noopener,noreferrer"); return; }
    if (!item.file_path) { setError("This material has no file or link."); return; }
    const fileWindow = window.open("about:blank", "_blank");
    if (!fileWindow) { setError("Allow pop-ups to open this file."); return; }
    fileWindow.opener = null;
    const { data, error: signedError } = await supabase.storage.from("materials").createSignedUrl(item.file_path, 300);
    if (signedError || !data?.signedUrl) { fileWindow.close(); setError(signedError?.message ?? "Could not create a download link."); return; }
    fileWindow.location.href = data.signedUrl;
  };
  const staffNav = rolePath === "admin" ? <AdminNavigation/> : <StaffNavigation/>;
  return <main className="min-h-screen bg-[var(--page-background)] pb-[calc(80px+env(safe-area-inset-bottom))] text-[var(--text-primary)] md:pb-8">{staffNav}<div className="mx-auto max-w-[1120px] space-y-5 px-4 py-5 md:px-6 md:py-8 lg:px-8">
    <PageHeader title="Materials" actions={<Button onClick={startNew} disabled={!batches.length}><Plus size={20}/>Add material</Button>}/>
    <Card><Select label="Batch" value={batchId} onChange={event => setBatchId(event.target.value)}><option value="">Choose a batch</option>{batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}</Select></Card>
    {error && <p role="alert" className="flex items-start gap-2 rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]"><AlertCircle size={20}/><span className="break-words">{error}</span></p>}
    {loading ? <div className="space-y-3">{[0,1,2].map(item => <Skeleton key={item} className="h-28 w-full"/>)}</div> : !batchId ? <EmptyState title="Choose a batch" help="Select a batch to view materials."/> : materials.length === 0 ? <EmptyState title="No materials yet" help="Upload a resource or add a secure external link." action={<Button onClick={startNew}><Plus size={20}/>Add material</Button>}/> : <div className="space-y-3">{materials.map(item => <Card key={item.id} className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><h2 className="break-words text-[18px] font-semibold">{item.title}</h2><div className="mt-2 flex flex-wrap items-center gap-2"><Badge tone="neutral">{item.kind}</Badge><span className="text-[12px] text-[var(--text-muted)]">{formatDhakaTimestamp(item.created_at)}</span></div>{item.description && <p className="mt-2 whitespace-pre-wrap break-words text-[14px] text-[var(--text-secondary)]">{item.description}</p>}</div><div className="flex gap-2"><Button variant="secondary" onClick={() => void openMaterial(item)}><Download size={18}/>Open</Button><Button variant="danger" aria-label={`Delete ${item.title}`} onClick={() => setConfirmDelete(item)}><Trash2 size={18}/></Button></div></Card>)}</div>}
  </div>
  <Modal open={formOpen} onOpenChange={open => { if (!open && !saving) setFormOpen(false); }} title="Add material" description="Choose one private upload or an HTTPS link." fullScreen footer={<><Button variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>Cancel</Button><Button type="submit" form="material-form" loading={saving}>{saving ? "Saving…" : "Add material"}</Button></>}>
    <form id="material-form" onSubmit={save} className="space-y-4"><Input label="Title" required value={title} onChange={event => setTitle(event.target.value)}/><label className="block text-[14px] font-medium text-[var(--text-secondary)]">Description<textarea rows={4} value={description} onChange={event => setDescription(event.target.value)} className="ds-input mt-1.5 min-h-24 w-full resize-y"/></label><Select label="Kind" value={kind} onChange={event => setKind(event.target.value as Kind)}>{kinds.map(value => <option key={value} value={value}>{value}</option>)}</Select><Input label="File (PDF, JPEG, PNG; max 10 MB)" type="file" accept="application/pdf,image/jpeg,image/png" onChange={event => setFile(event.target.files?.[0] ?? null)}/><Input label="External HTTPS link" type="url" value={externalUrl} onChange={event => setExternalUrl(event.target.value)} placeholder="https://…" helper="Provide a file or a link, not both."/>{error && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{error}</p>}</form>
  </Modal>
  <Modal open={!!confirmDelete} onOpenChange={open => { if (!open) setConfirmDelete(null); }} title="Delete material?" description={`Delete “${confirmDelete?.title ?? "this material"}”? This cannot be undone.`} footer={<><Button variant="secondary" onClick={() => setConfirmDelete(null)}>Cancel</Button><Button variant="danger" loading={!!deletingId} onClick={() => void remove()}>Delete material</Button></>}>{null}</Modal>
  </main>;
}
