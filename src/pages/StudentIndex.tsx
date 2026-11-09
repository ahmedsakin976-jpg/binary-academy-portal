import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowRight, ArrowUp } from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "@/auth/AuthContext";
import { Badge, Button, Card, EmptyState, PageHeader, ResponsiveList, Select, Skeleton, StatCard } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type IndexRow = { s_id: string; s_code: string | null; s_name: string; batch_name: string; index_90d: number | null; band: string | null; trend: "up" | "down" | "steady" | "unknown"; change_30d: number | null; focus: string | null };
type StudentListRow = IndexRow & { studentLink: ReactNode };
const StudentIndexResponsiveList = ResponsiveList<StudentListRow>;
type FollowUp = { id: string; student_id: string; note_type: string; body: string; follow_up_on: string; created_by: string; follow_up_done: boolean };
type FollowUpRow = FollowUp & { student_name: string };
const todayDhaka = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const focusLabel = (focus: string | null) => ({ exam: "Exam results", quiz: "Quiz results", attendance: "Attendance", consistency: "Consistency" }[focus ?? ""] ?? (focus ? focus.replace(/_/g, " ") : "No focus area"));
const bandLabel = (band: string | null, index: number | null) => index == null || !band || band === "unknown" ? "Not enough data" : band === "strong" ? "Strong" : band === "on_track" ? "On track" : "Needs attention";
const bandTone = (band: string | null, index: number | null) => { const label = bandLabel(band, index); return label === "Strong" ? "success" as const : label === "On track" ? "info" as const : label === "Needs attention" ? "warning" as const : "neutral" as const; };
const csvCell = (value: unknown) => { let text = String(value ?? ""); if (/^[=+\-@]/.test(text)) text = `'${text}`; return `"${text.replace(/"/g, '""')}"`; };
const formatChange = (change: number | null) => change == null ? "—" : `${change > 0 ? "+" : ""}${change.toFixed(1)} in 30 days`;
const trendCell = (row: IndexRow) => {
  if (row.trend === "unknown") return "Not enough data";
  const Icon = row.trend === "down" ? ArrowDown : row.trend === "up" ? ArrowUp : ArrowRight;
  return <span className="inline-flex items-center gap-1" aria-label={`${row.trend}, ${formatChange(row.change_30d)}`}><Icon size={16}/>{formatChange(row.change_30d)}</span>;
};

export default function StudentIndex() {
  const { user, profile, loading: authLoading } = useAuth();
  const [rows, setRows] = useState<IndexRow[]>([]);
  const [batches, setBatches] = useState<{ id: string; name: string }[]>([]);
  const [batchId, setBatchId] = useState("");
  const [bandFilter, setBandFilter] = useState("all");
  const [sort, setSort] = useState("lowest");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [followUps, setFollowUps] = useState<FollowUpRow[]>([]);
  const [followUpsLoading, setFollowUpsLoading] = useState(true);
  const [followUpsError, setFollowUpsError] = useState("");
  const [savingNote, setSavingNote] = useState<string | null>(null);

  const loadIndex = useCallback(async () => {
    setLoading(true); setError("");
    const { data, error: rpcError } = await supabase.rpc("staff_index_overview", { p_batch_id: batchId || null });
    if (rpcError) { setError("Could not load student index. Please try again."); setLoading(false); return; }
    setRows((data ?? []) as IndexRow[]); setLoading(false);
  }, [batchId]);
  const loadBatches = useCallback(async () => {
    const { data, error: batchError } = await supabase.from("batches").select("id, name").order("name");
    if (batchError) { setError("Could not load batches."); return; }
    setBatches((data ?? []) as { id: string; name: string }[]);
  }, []);
  const loadFollowUps = useCallback(async () => {
    setFollowUpsLoading(true); setFollowUpsError("");
    const { data, error: noteError } = await supabase.from("student_notes").select("id, student_id, note_type, body, follow_up_on, created_by, follow_up_done").not("follow_up_on", "is", null).eq("follow_up_done", false).order("follow_up_on");
    if (noteError) { setFollowUpsError("Could not load follow-ups."); setFollowUpsLoading(false); return; }
    const notes = (data ?? []) as FollowUp[];
    const studentIds = [...new Set(notes.map(note => note.student_id))];
    const { data: students, error: studentError } = studentIds.length ? await supabase.from("students").select("id, full_name").in("id", studentIds) : { data: [], error: null };
    if (studentError) { setFollowUpsError("Could not load follow-up student names."); setFollowUpsLoading(false); return; }
    const names = new Map((students ?? []).map(row => [row.id, row.full_name]));
    setFollowUps(notes.map(note => ({ ...note, student_name: names.get(note.student_id) ?? "Student" })));
    setFollowUpsLoading(false);
  }, []);
  useEffect(() => { if (profile?.role === "admin" || profile?.role === "teacher") { void loadIndex(); void loadBatches(); void loadFollowUps(); } }, [profile?.role, loadIndex, loadBatches, loadFollowUps]);

  const visibleRows = useMemo(() => {
    const filtered = rows.filter(row => bandFilter === "all" || (bandFilter === "no_data" ? bandLabel(row.band, row.index_90d) === "Not enough data" : row.band === bandFilter));
    return [...filtered].sort((a, b) => sort === "name" ? a.s_name.localeCompare(b.s_name) : sort === "drop" ? (a.change_30d ?? 0) - (b.change_30d ?? 0) : (a.index_90d ?? Number.POSITIVE_INFINITY) - (b.index_90d ?? Number.POSITIVE_INFINITY));
  }, [rows, bandFilter, sort]);
  const summary = useMemo(() => rows.reduce((counts, row) => { const label = bandLabel(row.band, row.index_90d); if (label === "Strong") counts.strong++; else if (label === "On track") counts.onTrack++; else if (label === "Needs attention") counts.needsAttention++; else counts.noData++; return counts; }, { strong: 0, onTrack: 0, needsAttention: 0, noData: 0 }), [rows]);
  const needsLook = useMemo(() => rows.filter(row => (row.trend === "down" && row.change_30d != null && row.change_30d <= -10) || row.band === "needs_attention").slice(0, 10), [rows]);
  const now = todayDhaka();
  const plusSeven = useMemo(() => { const date = new Date(`${now}T00:00:00+06:00`); date.setDate(date.getDate() + 7); return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(date); }, [now]);
  const grouped = useMemo(() => ({ overdue: followUps.filter(item => item.follow_up_on < now), today: followUps.filter(item => item.follow_up_on === now), upcoming: followUps.filter(item => item.follow_up_on > now && item.follow_up_on <= plusSeven) }), [followUps, now, plusSeven]);

  const completeFollowUp = async (item: FollowUpRow) => {
    setSavingNote(item.id); setFollowUpsError("");
    const { error: updateError } = await supabase.from("student_notes").update({ follow_up_done: true }).eq("id", item.id);
    if (updateError) setFollowUpsError("Could not mark this follow-up done."); else await loadFollowUps();
    setSavingNote(null);
  };
  const exportCsv = () => {
    const headings = ["Name", "Code", "Batch", "Index", "Band", "Trend change", "Focus"];
    const lines = [headings, ...visibleRows.map(row => [row.s_name, row.s_code, row.batch_name, row.index_90d == null ? "—" : row.index_90d.toFixed(1), bandLabel(row.band, row.index_90d), formatChange(row.change_30d), focusLabel(row.focus)])].map(line => line.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([lines], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "student-index.csv"; anchor.click(); URL.revokeObjectURL(url);
  };

  if (authLoading) return <main className="mx-auto max-w-6xl space-y-4 px-4 py-6"><Skeleton className="h-12"/><Skeleton className="h-48"/></main>;
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin" && profile.role !== "teacher") return <Navigate to={`/${profile.role}`} replace/>;
  const rolePath = profile.role === "admin" ? "/admin" : "/teacher";
  const reportLink = (studentId: string) => `${rolePath}/students/${studentId}${profile.role === "admin" ? "#performance" : ""}`;
  const listRows: StudentListRow[] = visibleRows.map(row => ({ ...row, studentLink: <Link to={reportLink(row.s_id)} className="font-semibold text-[var(--accent-700)]">{row.s_name}</Link> }));
  const count = Object.values(grouped).reduce((total, items) => total + items.length, 0);
  const renderFollowUpGroup = (title: string, items: FollowUpRow[]) => <section key={title} className="space-y-2"><h3 className="text-sm font-semibold text-[var(--text-primary)]">{title} <span className="text-[var(--text-muted)]">({items.length})</span></h3>{items.length ? items.map(item => <article key={item.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[var(--border)] p-3"><div className="min-w-0 flex-1"><Link to={reportLink(item.student_id)} className="font-medium text-[var(--accent-700)]">{item.student_name}</Link><p className="text-xs text-[var(--text-muted)]">{item.note_type.replace(/_/g, " ")} · {new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(`${item.follow_up_on}T00:00:00+06:00`))}</p><p className="mt-1 text-sm text-[var(--text-secondary)]">{item.body.length > 100 ? `${item.body.slice(0, 100)}…` : item.body}</p></div>{(profile.role === "admin" || item.created_by === user.id) && <Button variant="secondary" disabled={savingNote === item.id} onClick={() => void completeFollowUp(item)}>Done</Button>}</article>) : <p className="text-sm text-[var(--text-muted)]">None.</p>}</section>;
  return <main className="mx-auto max-w-6xl space-y-5 px-4 py-5 md:px-6 md:py-8">
    <PageHeader title="Student Index" actions={<Button variant="secondary" onClick={exportCsv} disabled={!visibleRows.length}>Export CSV</Button>}/>
    {error && <div role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-text)]">{error}<Button variant="ghost" onClick={() => void loadIndex()}>Retry</Button></div>}
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4"><StatCard label="Strong" value={summary.strong}/><StatCard label="On track" value={summary.onTrack}/><StatCard label="Needs attention" value={summary.needsAttention}/><StatCard label="Not enough data" value={summary.noData}/></div>
    <Card title="Needs a look">{loading ? <Skeleton className="h-24"/> : needsLook.length ? <div className="space-y-2">{needsLook.map(row => <Link key={row.s_id} to={reportLink(row.s_id)} className="flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] p-3"><span className="font-medium text-[var(--accent-700)]">{row.s_name}</span><span className="text-sm text-[var(--text-secondary)]">{focusLabel(row.focus)} · {row.change_30d == null ? bandLabel(row.band, row.index_90d) : formatChange(row.change_30d)}</span></Link>)}</div> : <EmptyState title="No students need a look right now."/>}</Card>
    <Card title="Follow-ups">{followUpsError && <div role="alert" className="mb-3 text-sm text-[var(--status-danger-text)]">{followUpsError}<Button variant="ghost" onClick={() => void loadFollowUps()}>Retry</Button></div>}{followUpsLoading ? <div className="space-y-2"><Skeleton className="h-16"/><Skeleton className="h-16"/></div> : count ? <div className="space-y-4">{renderFollowUpGroup("Overdue", grouped.overdue)}{renderFollowUpGroup("Today", grouped.today)}{renderFollowUpGroup("Next 7 days", grouped.upcoming)}</div> : <EmptyState title="No follow-ups due" help="Upcoming reminders will appear here."/>}</Card>
    <Card title="Students" action={<div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-3"><Select aria-label="Filter by batch" value={batchId} onChange={event => setBatchId(event.target.value)}><option value="">All batches</option>{batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}</Select><Select aria-label="Filter by band" value={bandFilter} onChange={event => setBandFilter(event.target.value)}><option value="all">All bands</option><option value="strong">Strong</option><option value="on_track">On track</option><option value="needs_attention">Needs attention</option><option value="no_data">Not enough data</option></Select><Select aria-label="Sort students" value={sort} onChange={event => setSort(event.target.value)}><option value="lowest">Lowest index</option><option value="drop">Biggest drop</option><option value="name">Name</option></Select></div>}>
      {loading ? <div className="space-y-2"><Skeleton className="h-16"/><Skeleton className="h-16"/><Skeleton className="h-16"/></div> : error ? <EmptyState title="Student index could not be loaded" help="Use Retry above to try again."/> : <StudentIndexResponsiveList rows={listRows} rowKey={row => row.s_id} primary="studentLink" empty="No students match this filter." columns={[
        { key: "studentLink", label: "Student" },
        { key: "s_code", label: "Code" },
        { key: "batch_name", label: "Batch" },
        { key: "index_90d", label: "Index", render: row => row.index_90d == null ? "—" : row.index_90d.toFixed(1) },
        { key: "band", label: "Band", render: row => <Badge tone={bandTone(row.band, row.index_90d)}>{bandLabel(row.band, row.index_90d)}</Badge> },
        { key: "trend", label: "Trend", render: trendCell },
        { key: "focus", label: "Focus area", render: row => focusLabel(row.focus) },
      ]}/>}
    </Card>
  </main>;
}
