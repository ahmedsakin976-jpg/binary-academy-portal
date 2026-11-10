import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { BookOpen, CalendarDays, Check, ChevronDown, Clock3, ExternalLink, PlayCircle } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { useStudentPortal } from "@/student/StudentPortal";
import { Badge, Card, EmptyState, PageHeader, Skeleton, Tabs } from "@/components/design-system";
import { formatDhakaTimestamp } from "@/lib/dhakaDate";
import { supabase } from "@/lib/supabase";
import { StudentClassPlayer } from "@/components/student/StudentClassPlayer";

type Platform = "zoom" | "meet" | "youtube" | "other" | "offline";
type Chapter = { id: string; name: string; sort_order: number };
type Topic = { id: string; name: string; sort_order: number };
type WatchProgress = { watched_seconds: number; is_completed: boolean };
type Session = { id: string; batch_id: string; chapter_id: string | null; topic_id: string | null; title: string; starts_at: string; duration_minutes: number; platform: Platform; join_url: string | null; recording_url: string | null; note: string | null; chapter: Chapter | Chapter[] | null; topic: Topic | Topic[] | null; watch_progress: WatchProgress | WatchProgress[] | null };

const one = <T,>(value: T | T[] | null): T | null => Array.isArray(value) ? value[0] ?? null : value;
const durationLabel = (minutes: number) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;

export default function StudentClasses() {
  const { user, profile } = useAuth();
  const { data } = useStudentPortal();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [watching, setWatching] = useState<Session | null>(null);
  const [tab, setTab] = useState("upcoming");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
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
      const { data: rows, error: loadError } = await supabase.from("class_sessions").select("id, batch_id, chapter_id, topic_id, title, starts_at, duration_minutes, platform, join_url, recording_url, note, chapter:chapters(id, name, sort_order), topic:topics(id, name, sort_order), watch_progress:class_watch_progress(watched_seconds, is_completed)").in("batch_id", batchIds).eq("watch_progress.student_id", user?.id ?? "").order("starts_at", { ascending: true });
      if (!active) return;
      if (loadError) setError(loadError.message);
      else setSessions((rows ?? []) as unknown as Session[]);
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, [profile?.role, user?.id, batchIds]);

  const upcoming = sessions.filter(session => Date.parse(session.starts_at) >= now).sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const past = sessions.filter(session => Date.parse(session.starts_at) < now).sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at));
  const visible = tab === "upcoming" ? upcoming : past;
  const grouped = useMemo(() => {
    const chapters = new Map<string, { chapter: Chapter | null; topics: Map<string, { topic: Topic | null; sessions: Session[] }> }>();
    for (const session of past) {
      const chapter = one(session.chapter);
      const chapterKey = chapter?.id ?? "uncategorized";
      if (!chapters.has(chapterKey)) chapters.set(chapterKey, { chapter, topics: new Map() });
      const topic = one(session.topic);
      const topicKey = topic?.id ?? "untopiced";
      const chapterGroup = chapters.get(chapterKey)!;
      if (!chapterGroup.topics.has(topicKey)) chapterGroup.topics.set(topicKey, { topic, sessions: [] });
      chapterGroup.topics.get(topicKey)!.sessions.push(session);
    }
    return [...chapters.values()].sort((a, b) => (a.chapter?.sort_order ?? Number.MAX_SAFE_INTEGER) - (b.chapter?.sort_order ?? Number.MAX_SAFE_INTEGER));
  }, [past]);
  const batchFor = (id: string) => data.enrollments.find(enrollment => enrollment.batch_id === id);

  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "student") return <Navigate to={`/${profile.role}`} replace/>;
  return <div className="space-y-5">
    <PageHeader title="Classes"/>
    <Tabs value={tab} onChange={setTab} items={[{ value: "upcoming", label: "Upcoming" }, { value: "past", label: "Past Classes" }]}/>
    {error && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{error}</p>}
    {loading ? <div className="space-y-3">{[0,1,2].map(item => <Skeleton key={item} className="h-32 w-full"/>)}</div> : visible.length === 0 ? <EmptyState title={tab === "upcoming" ? "No upcoming classes" : "No past classes"} help="Class sessions for your batches will appear here." icon={CalendarDays}/> : tab === "past" ? <div className="space-y-4">{grouped.map(({ chapter, topics }) => {
      const chapterKey = chapter?.id ?? "uncategorized";
      const isOpen = expanded[chapterKey] ?? true;
      const topicGroups = [...topics.values()].sort((a, b) => (a.topic?.sort_order ?? Number.MAX_SAFE_INTEGER) - (b.topic?.sort_order ?? Number.MAX_SAFE_INTEGER));
      return <section key={chapterKey}>
        <button type="button" onClick={() => setExpanded(current => ({ ...current, [chapterKey]: !(current[chapterKey] ?? true) }))} aria-expanded={isOpen} className="group mb-4 flex w-full cursor-pointer items-center justify-between rounded-2xl bg-slate-900 p-5 text-left text-white shadow-md transition-colors hover:bg-slate-800">
          <span className="flex min-w-0 items-center gap-3"><BookOpen size={22} className="shrink-0"/><span className="truncate text-lg font-bold">{chapter?.name ?? "Other classes"}</span></span><ChevronDown size={20} className={`shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}/>
        </button>
        {isOpen && <div>{topicGroups.map(({ topic, sessions: topicSessions }) => <section key={topic?.id ?? "untopiced"}>
          <h3 className="mb-3 mt-4 flex items-center gap-2 pl-2 text-sm font-bold uppercase tracking-widest text-slate-500">{topic?.name ?? "Other classes"}</h3>
          <div className="mb-6 ml-4 flex flex-col gap-3 border-l-2 border-slate-100 pl-2">{topicSessions.map(session => {
            const batch = batchFor(session.batch_id);
            return <article key={session.id} className="group flex cursor-pointer flex-row gap-4 rounded-2xl border border-slate-100 bg-white p-3 shadow-sm transition-all hover:border-teal-200 hover:shadow-md">
              <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-slate-800 to-teal-900">
                {(() => {
                  const progress = one(session.watch_progress);
                  const completed = !!progress?.is_completed;
                  const percentage = Math.min(100, Math.max(0, (Number(progress?.watched_seconds ?? 0) / (session.duration_minutes * 60)) * 100));
                  return <>
                    <div className="absolute inset-0 flex items-center justify-center"><PlayCircle size={34} className="text-teal-100 drop-shadow-[0_0_10px_rgba(94,234,212,0.75)] transition-transform group-hover:scale-110"/></div>
                    {completed && <><div className="absolute inset-0 bg-black/40"/><span className="absolute left-2 top-2 rounded-full bg-emerald-500 p-1 text-white shadow-md"><Check size={13}/></span></>}
                    <span className="absolute bottom-1 right-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] text-white">{durationLabel(session.duration_minutes)}</span>
                    <div className="absolute bottom-0 left-0 h-1 w-full bg-slate-200/30"><div className={`h-full ${completed ? "bg-emerald-500" : "bg-teal-500"}`} style={{ width: `${percentage}%` }}/></div>
                  </>;
                })()}
              </div>
              <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 sm:flex-row sm:items-center"><div className="min-w-0"><h4 className="line-clamp-2 text-sm font-bold text-slate-900">{session.title}</h4><div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-500"><span className="flex items-center gap-1"><CalendarDays size={13}/>{formatDhakaTimestamp(session.starts_at)}</span><span className="flex items-center gap-1"><Clock3 size={13}/>{session.duration_minutes} min</span>{batch?.batchName && <span>{batch.batchName}</span>}</div></div>
                {session.recording_url && <button type="button" onClick={() => setWatching(session)} className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1 rounded-xl bg-teal-50 px-3 text-sm font-semibold text-teal-800 transition-colors hover:bg-teal-100 sm:opacity-0 sm:group-hover:opacity-100"><PlayCircle size={16}/>Watch</button>}
              </div>
            </article>;
          })}</div>
        </section>)}</div>}
      </section>;
    })}</div> : <div className="space-y-3">{visible.map(session => {
      const batch = batchFor(session.batch_id);
      const starts = Date.parse(session.starts_at);
      const joinProminent = starts - now <= 15 * 60 * 1000;
      return <Card key={session.id} className="space-y-3"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="break-words text-[18px] font-semibold">{session.title}</h2>{session.platform === "offline" && <Badge tone="info">In class</Badge>}</div><p className="mt-1 text-[14px] text-[var(--text-secondary)]">{batch?.batchName ?? "Your batch"} · {formatDhakaTimestamp(session.starts_at)} · {session.duration_minutes} min</p>{session.platform === "offline" && batch?.classTime && <p className="text-[14px] text-[var(--text-secondary)]">Class time: {batch.classTime}</p>}</div>
        {session.platform !== "offline" && session.join_url && <a href={session.join_url} target="_blank" rel="noopener noreferrer" className={`ds-button ${joinProminent ? "ds-button-primary" : "ds-button-secondary"}`}><ExternalLink size={18}/>Join</a>}
      </div>{session.note && <p className="whitespace-pre-wrap break-words border-t border-[var(--border)] pt-3 text-[14px] text-[var(--text-secondary)]">{session.note}</p>}</Card>;
    })}</div>}
    {watching && watching.recording_url && <StudentClassPlayer session={{ id: watching.id, title: watching.title, duration_minutes: watching.duration_minutes, recording_url: watching.recording_url }} studentId={user.id} onClose={() => setWatching(null)}/>}
  </div>;
}
