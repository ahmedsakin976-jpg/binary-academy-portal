import { useEffect, useState, type CSSProperties } from "react";
import { Navigate } from "react-router-dom";
import { ArrowUpRight, BookOpen, Download, ExternalLink, File, FileText, Image as ImageIcon, Link2, Search, Sparkles } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Button, PageHeader } from "@/components/design-system";
import { supabase } from "@/lib/supabase";
import "@/components/student/student-materials.css";

type Kind = "note" | "pdf" | "question" | "video" | "link";
type Material = { id: string; title: string; description: string | null; kind: Kind; file_path: string | null; external_url: string | null; topic_name: string | null; shared_at: string; batch_names: string[]; is_new: boolean };
const kinds: Kind[] = ["note", "pdf", "question", "video", "link"];
const formatter = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "2-digit", year: "numeric" });

export default function StudentMaterials() {
  const { user, profile } = useAuth();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadMaterials = async () => {
    setLoading(true);
    setError("");
    const { data: rows, error: loadError } = await supabase.rpc("student_materials");
    if (loadError) {
      console.error(loadError);
      setError(loadError.message);
    } else {
      setMaterials((rows ?? []) as Material[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (profile?.role === "student") void loadMaterials();
  }, [profile?.role]);

  const filtered = materials.filter(item => (kindFilter === "all" || item.kind === kindFilter) && item.title.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const newItems = filtered.filter(item => item.is_new);
  const earlierItems = filtered.filter(item => !item.is_new);

  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "student") return <Navigate to={`/${profile.role}`} replace/>;
  const openMaterial = async (item: Material) => {
    setError("");
    if (item.external_url) { window.open(item.external_url, "_blank", "noopener,noreferrer"); return; }
    if (!item.file_path) { setError("This material has no file or link."); return; }
    const fileWindow = window.open("about:blank", "_blank");
    if (!fileWindow) { setError("Allow pop-ups to open this file."); return; }
    fileWindow.opener = null;
    const { data: signedData, error: signedError } = await supabase.storage.from("materials").createSignedUrl(item.file_path, 60);
    if (signedError || !signedData?.signedUrl) { fileWindow.close(); setError(signedError?.message ?? "Could not create a download link."); return; }
    fileWindow.location.href = signedData.signedUrl;
  };
  const card = (item: Material, index: number) => {
    const kind = item.kind.toLowerCase();
    const tile = kind === "pdf" ? "rose" : kind === "image" ? "amber" : kind === "link" || item.external_url ? "sky" : "slate";
    const Icon = kind === "pdf" ? FileText : kind === "image" ? ImageIcon : kind === "link" || item.external_url ? Link2 : File;
    return <article key={item.id} className="student-library-card" style={{ "--card-index": Math.min(index, 5) } as CSSProperties}>
      <div className={`student-library-icon student-library-icon-${tile}`}><Icon size={23} strokeWidth={1.8}/></div>
      <div className="student-library-content"><div className="student-library-title-row"><h3>{item.title}</h3>{item.is_new && <span className="student-library-new"><Sparkles size={13}/>New</span>}</div>
        <div className="student-library-meta"><span className={`student-library-topic student-library-topic-${tile}`}>{item.topic_name ?? item.kind}</span><span>Shared {formatter.format(new Date(item.shared_at))}</span></div>
        {item.batch_names.length > 1 && <p className="student-library-description">{item.batch_names.join(", ")}</p>}
        {item.description && <p className="student-library-description">{item.description}</p>}
        <Button variant="secondary" className="student-library-open" onClick={() => void openMaterial(item)}>{item.external_url ? <ExternalLink size={17}/> : <Download size={17}/>}Open<ArrowUpRight size={16} className="student-library-arrow"/></Button>
      </div>
    </article>;
  };
  return <main className="student-materials-page">
    <PageHeader title="Materials" subtitle="পড়ার উপকরণ"/>
    <section className="student-library-banner" aria-label="Library overview"><span className="student-library-banner-mark"><BookOpen size={21}/></span><div className="student-library-stats"><span><strong>{materials.length}</strong> files</span><span><strong>{materials.filter(item => item.is_new).length}</strong> new this week</span></div></section>
    <div className="student-library-toolbar"><label className="student-library-search"><Search size={19} aria-hidden="true"/><input aria-label="Search materials by title" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search your library"/></label><div className="student-library-chips" role="group" aria-label="Filter materials by topic">{[{ value: "all", label: "All" }, ...kinds.map(kind => ({ value: kind, label: kind.charAt(0).toUpperCase() + kind.slice(1) }))].map(topic => <button key={topic.value} type="button" aria-pressed={kindFilter === topic.value} onClick={() => setKindFilter(topic.value)}>{topic.label}</button>)}</div></div>
    {error && <div role="alert" className="student-library-error"><span>{error}</span><Button variant="secondary" onClick={() => void loadMaterials()}>Retry</Button></div>}
    {loading ? <div className="student-library-grid" aria-label="Loading materials">{[0,1,2,3,4,5].map(item => <div key={item} className="student-library-skeleton"><span/><div><i/><i/><b/></div></div>)}</div> : error ? null : materials.length === 0 ? <div className="student-library-empty"><svg viewBox="0 0 120 100" role="img" aria-label="An open book with a sparkle"><path d="M14 30c17-7 31-4 46 6v48c-15-10-29-13-46-6zM106 30c-17-7-31-4-46 6v48c15-10 29-13 46-6z" fill="#F0FDFA" stroke="#0F766E" strokeWidth="3" strokeLinejoin="round"/><path d="M60 36v48M25 42c8-2 15-1 22 2M95 42c-8-2-15-1-22 2" fill="none" stroke="#0369A1" strokeWidth="3" strokeLinecap="round"/><path d="m88 11 2.5 7.5L98 21l-7.5 2.5L88 31l-2.5-7.5L78 21l7.5-2.5z" fill="#B45309"/></svg><h2>No materials yet. Your teacher will share notes here.</h2></div> : !filtered.length ? <div className="student-library-empty"><h2>No materials match your search.</h2></div> : <div className="student-library-sections">{newItems.length > 0 && <section><h2>New this week</h2><div className="student-library-grid">{newItems.map(card)}</div></section>}{earlierItems.length > 0 && <section><h2>Earlier</h2><div className="student-library-grid">{earlierItems.map((item, index) => card(item, index))}</div></section>}</div>}
  </main>;
}
