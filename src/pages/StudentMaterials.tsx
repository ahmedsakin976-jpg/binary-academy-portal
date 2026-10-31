import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { Download, ExternalLink, Search } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { useStudentPortal } from "@/student/StudentPortal";
import { Badge, Card, EmptyState, Input, PageHeader, Select, Skeleton } from "@/components/design-system";
import { formatDhakaTimestamp } from "@/lib/dhakaDate";
import { supabase } from "@/lib/supabase";

type Kind = "note" | "pdf" | "question" | "video" | "link";
type Material = { id: string; batch_id: string; title: string; description: string | null; kind: Kind; file_path: string | null; external_url: string | null; created_at: string };
const kinds: Kind[] = ["note", "pdf", "question", "video", "link"];

export default function StudentMaterials() {
  const { user, profile } = useAuth();
  const { data } = useStudentPortal();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const batchIds = useMemo(() => [...new Set(data.enrollments.map(enrollment => enrollment.batch_id))], [data.enrollments]);

  useEffect(() => {
    if (profile?.role !== "student") return;
    let active = true;
    const load = async () => {
      setLoading(true); setError("");
      if (!batchIds.length) { setMaterials([]); setLoading(false); return; }
      const { data: rows, error: loadError } = await supabase.from("materials").select("id, batch_id, title, description, kind, file_path, external_url, created_at").in("batch_id", batchIds).order("created_at", { ascending: false });
      if (!active) return;
      if (loadError) setError(loadError.message);
      else setMaterials((rows ?? []) as Material[]);
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, [profile?.role, batchIds]);

  const filtered = materials.filter(item => (kindFilter === "all" || item.kind === kindFilter) && item.title.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const grouped = data.enrollments.reduce<{ batchId: string; batchName: string; items: Material[] }[]>((groups, enrollment) => {
    const items = filtered.filter(material => material.batch_id === enrollment.batch_id);
    if (!items.length) return groups;
    const found = groups.find(group => group.batchId === enrollment.batch_id);
    if (found) { found.items.push(...items); return groups; }
    groups.push({ batchId: enrollment.batch_id, batchName: enrollment.batchName, items });
    return groups;
  }, []);

  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "student") return <Navigate to={`/${profile.role}`} replace/>;
  const openMaterial = async (item: Material) => {
    setError("");
    if (item.external_url) { window.open(item.external_url, "_blank", "noopener,noreferrer"); return; }
    if (!item.file_path) { setError("This material has no file or link."); return; }
    const fileWindow = window.open("about:blank", "_blank");
    if (!fileWindow) { setError("Allow pop-ups to open this file."); return; }
    fileWindow.opener = null;
    const { data: signedData, error: signedError } = await supabase.storage.from("materials").createSignedUrl(item.file_path, 300);
    if (signedError || !signedData?.signedUrl) { fileWindow.close(); setError(signedError?.message ?? "Could not create a download link."); return; }
    fileWindow.location.href = signedData.signedUrl;
  };
  return <div className="space-y-5">
    <PageHeader title="Materials"/>
    <Card className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]"><div className="relative"><Search size={20} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"/><Input aria-label="Search materials by title" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search by title" className="pl-10"/></div><Select aria-label="Filter materials by kind" value={kindFilter} onChange={event => setKindFilter(event.target.value)}><option value="all">All kinds</option>{kinds.map(value => <option key={value} value={value}>{value}</option>)}</Select></Card>
    {error && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{error}</p>}
    {loading ? <div className="space-y-3">{[0,1,2].map(item => <Skeleton key={item} className="h-36 w-full"/>)}</div> : !filtered.length ? <EmptyState title="No materials found" help="Try another search or kind filter."/> : <div className="space-y-5">{grouped.map(group => <section key={group.batchId} className="space-y-3"><h2 className="text-[18px] font-semibold text-[var(--text-primary)]">{group.batchName}</h2>{group.items.map(item => <Card key={item.id} className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><h3 className="break-words text-[17px] font-semibold">{item.title}</h3><div className="mt-2 flex flex-wrap items-center gap-2"><Badge tone="neutral">{item.kind}</Badge><span className="text-[12px] text-[var(--text-muted)]">{formatDhakaTimestamp(item.created_at)}</span></div>{item.description && <p className="mt-2 whitespace-pre-wrap break-words text-[14px] text-[var(--text-secondary)]">{item.description}</p>}</div><button type="button" onClick={() => void openMaterial(item)} className="ds-button ds-button-secondary">{item.external_url ? <ExternalLink size={18}/> : <Download size={18}/>}Open</button></Card>)}</section>)}</div>}
  </div>;
}
