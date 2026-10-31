import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { CalendarDays, ExternalLink } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { useStudentPortal } from "@/student/StudentPortal";
import { Badge, Card, EmptyState, PageHeader, Skeleton, Tabs } from "@/components/design-system";
import { formatDhakaTimestamp } from "@/lib/dhakaDate";
import { supabase } from "@/lib/supabase";

type Platform = "zoom" | "meet" | "youtube" | "other" | "offline";
type Session = { id: string; batch_id: string; title: string; starts_at: string; duration_minutes: number; platform: Platform; join_url: string | null; recording_url: string | null; note: string | null };

export default function StudentClasses() {
  const { user, profile } = useAuth();
  const { data } = useStudentPortal();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [tab, setTab] = useState("upcoming");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now());
  const batchIds = useMemo(() => [...new Set(data.enrollments.map(enrollment => enrollment.batch_id))], [data.enrollments]);

  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(timer); }, []);

  useEffect(() => {
    if (profile?.role !== "student") return;
    let active = true;
    const load = async () => {
      setLoading(true); setError("");
      if (!batchIds.length) { setSessions([]); setLoading(false); return; }
      const { data: rows, error: loadError } = await supabase.from("class_sessions").select("id, batch_id, title, starts_at, duration_minutes, platform, join_url, recording_url, note").in("batch_id", batchIds).order("starts_at", { ascending: true });
      if (!active) return;
      if (loadError) setError(loadError.message);
      else setSessions((rows ?? []) as Session[]);
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, [profile?.role, batchIds]);

  const upcoming = sessions.filter(session => Date.parse(session.starts_at) >= now).sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const past = sessions.filter(session => Date.parse(session.starts_at) < now).sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at));
  const visible = tab === "upcoming" ? upcoming : past;
  const batchFor = (id: string) => data.enrollments.find(enrollment => enrollment.batch_id === id);

  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "student") return <Navigate to={`/${profile.role}`} replace/>;
  return <div className="space-y-5">
    <PageHeader title="Classes"/>
    <Tabs value={tab} onChange={setTab} items={[{ value: "upcoming", label: "Upcoming" }, { value: "past", label: "Past" }]}/>
    {error && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{error}</p>}
    {loading ? <div className="space-y-3">{[0,1,2].map(item => <Skeleton key={item} className="h-32 w-full"/>)}</div> : visible.length === 0 ? <EmptyState title={tab === "upcoming" ? "No upcoming classes" : "No past classes"} help="Class sessions for your batches will appear here." icon={CalendarDays}/> : <div className="space-y-3">{visible.map(session => {
      const batch = batchFor(session.batch_id);
      const starts = Date.parse(session.starts_at);
      const joinProminent = tab === "upcoming" && starts - now <= 15 * 60 * 1000;
      return <Card key={session.id} className="space-y-3"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="break-words text-[18px] font-semibold">{session.title}</h2>{session.platform === "offline" && <Badge tone="info">In class</Badge>}</div><p className="mt-1 text-[14px] text-[var(--text-secondary)]">{batch?.batchName ?? "Your batch"} · {formatDhakaTimestamp(session.starts_at)} · {session.duration_minutes} min</p>{session.platform === "offline" && batch?.classTime && <p className="text-[14px] text-[var(--text-secondary)]">Class time: {batch.classTime}</p>}</div>
        {tab === "upcoming" && session.platform !== "offline" && session.join_url && <a href={session.join_url} target="_blank" rel="noopener noreferrer" className={`ds-button ${joinProminent ? "ds-button-primary" : "ds-button-secondary"}`}><ExternalLink size={18}/>Join</a>}
        {tab === "past" && session.recording_url && <a href={session.recording_url} target="_blank" rel="noopener noreferrer" className="ds-button ds-button-secondary"><ExternalLink size={18}/>Recording</a>}
      </div>{session.note && <p className="whitespace-pre-wrap break-words border-t border-[var(--border)] pt-3 text-[14px] text-[var(--text-secondary)]">{session.note}</p>}</Card>;
    })}</div>}
  </div>;
}
