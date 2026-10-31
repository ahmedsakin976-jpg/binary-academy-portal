import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { Bell, Pin } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Badge, Card, EmptyState, PageHeader, Skeleton } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type Audience = "all" | "batch" | "branch";
type Branch = "muktarpara" | "satpai" | "online";
type Notice = { id: string; title: string; body: string; audience: Audience; batch_id: string | null; branch: Branch | null; is_pinned: boolean; created_at: string };
type Batch = { id: string; name: string };
const branchNames: Record<Branch, string> = { muktarpara: "Muktarpara", satpai: "Satpai", online: "Online" };
const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "Asia/Dhaka" });

export default function StudentNotices() {
  const { user, profile } = useAuth();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (profile?.role !== "student") return;
    let active = true;
    const load = async () => {
      setLoading(true); setError("");
      const [noticeResult, batchResult] = await Promise.all([
        supabase.from("notices").select("id, title, body, audience, batch_id, branch, is_pinned, created_at").order("created_at", { ascending: false }),
        supabase.from("batches").select("id, name"),
      ]);
      if (!active) return;
      if (noticeResult.error || batchResult.error) setError("Could not load notices. Please try again.");
      else {
        setNotices(((noticeResult.data ?? []) as Notice[]).sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned) || Date.parse(b.created_at) - Date.parse(a.created_at)));
        setBatches((batchResult.data ?? []) as Batch[]);
      }
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, [profile?.role]);

  const audienceLabel = (notice: Notice) => notice.audience === "batch" ? `Batch: ${batches.find(batch => batch.id === notice.batch_id)?.name ?? "Batch"}` : notice.audience === "branch" ? notice.branch ? `Branch: ${branchNames[notice.branch]}` : "Branch" : "All students";
  const isNew = (createdAt: string) => { const time = Date.parse(createdAt); return Number.isFinite(time) && time <= Date.now() && Date.now() - time <= 3 * 24 * 60 * 60 * 1000; };

  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "student") return <Navigate to={`/${profile.role}`} replace/>;

  const toggle = (id: string) => setExpanded(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  return <div className="space-y-5">
    <PageHeader title="Notices"/>
    {error && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{error}</p>}
    {loading ? <div className="space-y-3">{[0,1,2].map(item => <Skeleton key={item} className="h-32 w-full"/>)}</div> : notices.length === 0 ? <EmptyState title="No notices" help="There are no current notices for you." icon={Bell}/> : <div className="space-y-3">{notices.map(notice => {
      const open = expanded.includes(notice.id);
      return <Card key={notice.id} className="space-y-3">
        <button type="button" aria-expanded={open} onClick={() => toggle(notice.id)} className="block min-h-11 w-full text-left">
          <span className="flex flex-wrap items-center gap-2"><span className="break-words text-[18px] font-semibold text-[var(--text-primary)]">{notice.title}</span>{notice.is_pinned && <Badge tone="info"><span className="inline-flex items-center gap-1"><Pin size={14}/>Pinned</span></Badge>}{isNew(notice.created_at) && <span aria-label="New notice" className="h-2.5 w-2.5 rounded-full bg-[var(--accent-600)]"/>}</span>
          <span className="mt-2 flex flex-wrap items-center gap-2"><Badge tone="neutral">{audienceLabel(notice)}</Badge><span className="text-[12px] text-[var(--text-muted)]">{dateFormat.format(new Date(notice.created_at))}</span></span>
        </button>
        {open && <p className="whitespace-pre-wrap break-words border-t border-[var(--border)] pt-3 text-[14px] text-[var(--text-secondary)]">{notice.body}</p>}
      </Card>;
    })}</div>}
  </div>;
}
