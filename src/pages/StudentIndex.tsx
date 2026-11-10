import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowRight, ArrowUp, TrendingUp, Activity, AlertTriangle, HelpCircle, CheckCircle2, Calendar, ChevronRight } from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "@/auth/AuthContext";
import { Badge, Button, Card, EmptyState, PageHeader, ResponsiveList, Select, Skeleton } from "@/components/design-system";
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
  const colorClass = row.trend === "down" ? "text-red-500" : row.trend === "up" ? "text-teal-600" : "text-slate-500";
  return (
    <span className={`inline-flex items-center gap-1 font-medium ${colorClass}`} aria-label={`${row.trend}, ${formatChange(row.change_30d)}`}>
      <Icon size={16} />{formatChange(row.change_30d)}
    </span>
  );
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

  if (authLoading) return <main className="mx-auto max-w-6xl space-y-4 px-4 py-6"><Skeleton className="h-12" /><Skeleton className="h-48" /></main>;
  if (!user || !profile) return <Navigate to="/" replace />;
  if (profile.role !== "admin" && profile.role !== "teacher") return <Navigate to={`/${profile.role}`} replace />;

  const rolePath = profile.role === "admin" ? "/admin" : "/teacher";
  const reportLink = (studentId: string) => `${rolePath}/students/${studentId}${profile.role === "admin" ? "#performance" : ""}`;

  const listRows: StudentListRow[] = visibleRows.map(row => ({ ...row, studentLink: <Link to={reportLink(row.s_id)} className="font-semibold text-teal-600 hover:text-teal-700">{row.s_name}</Link> }));

  const count = Object.values(grouped).reduce((total, items) => total + items.length, 0);

  const renderFollowUpGroup = (title: string, items: FollowUpRow[]) => (
    <section key={title} className="space-y-3">
      <h3 className="text-[13px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-1">
        {title} <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px]">{items.length}</span>
      </h3>
      {items.length ? items.map(item => (
        <article key={item.id} className="group flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:border-teal-200 hover:shadow-md">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-1">
              <Link to={reportLink(item.student_id)} className="font-medium text-slate-900 hover:text-teal-600 transition-colors">
                {item.student_name}
              </Link>
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                <Calendar size={12} />
                {new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(`${item.follow_up_on}T00:00:00+06:00`))}
              </span>
            </div>
            <p className="text-xs font-medium text-teal-700 mb-1">{item.note_type.replace(/_/g, " ")}</p>
            <p className="text-sm text-slate-600 leading-relaxed">{item.body.length > 100 ? `${item.body.slice(0, 100)}…` : item.body}</p>
          </div>
          {(profile.role === "admin" || item.created_by === user.id) && (
            <Button variant="outline" className="border-slate-200 text-slate-600 hover:bg-teal-50 hover:text-teal-700 hover:border-teal-200" disabled={savingNote === item.id} onClick={() => void completeFollowUp(item)}>
              <CheckCircle2 size={16} className="mr-2" /> Done
            </Button>
          )}
        </article>
      )) : <p className="text-sm text-slate-400 italic">None pending in this period.</p>}
    </section>
  );

  return (
    <main className="mx-auto max-w-[1120px] space-y-6 px-4 py-5 md:px-6 md:py-8 lg:px-8">
      
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Student Index</h1>
          <p className="text-xs text-slate-500 mt-1">স্টুডেন্ট ইনডেক্স · Performance & Engagement</p>
        </div>
        <Button variant="outline" onClick={exportCsv} disabled={!visibleRows.length} className="border-slate-200 hover:bg-slate-50">
          Export CSV
        </Button>
      </div>

      {error && (
        <div role="alert" className="flex items-center justify-between rounded-lg bg-red-50 p-4 text-sm text-red-700 border border-red-100">
          <div className="flex items-center gap-2"><AlertTriangle size={16}/> {error}</div>
          <Button variant="ghost" className="h-8 hover:bg-red-100 hover:text-red-800" onClick={() => void loadIndex()}>Retry</Button>
        </div>
      )}

      {/* Upgraded 4-Column Stat Cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card className="p-4 border-slate-200 hover:border-teal-200 transition-colors shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[13px] font-medium text-slate-600">Strong</p>
              <p className="text-[10px] text-slate-400">খুব ভালো</p>
            </div>
            <div className="rounded-full p-2 bg-teal-50 text-teal-600">
              <TrendingUp size={16} strokeWidth={2} />
            </div>
          </div>
          <p className="mt-3 tabular-nums text-3xl font-bold leading-tight text-slate-900">
            {summary.strong}
          </p>
        </Card>

        <Card className="p-4 border-slate-200 hover:border-blue-200 transition-colors shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[13px] font-medium text-slate-600">On track</p>
              <p className="text-[10px] text-slate-400">স্বাভাবিক</p>
            </div>
            <div className="rounded-full p-2 bg-blue-50 text-blue-600">
              <Activity size={16} strokeWidth={2} />
            </div>
          </div>
          <p className="mt-3 tabular-nums text-3xl font-bold leading-tight text-slate-900">
            {summary.onTrack}
          </p>
        </Card>

        <Card className="p-4 border-slate-200 hover:border-orange-200 transition-colors shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[13px] font-medium text-slate-600">Needs attention</p>
              <p className="text-[10px] text-slate-400">মনোযোগ প্রয়োজন</p>
            </div>
            <div className="rounded-full p-2 bg-orange-50 text-orange-600">
              <AlertTriangle size={16} strokeWidth={2} />
            </div>
          </div>
          <p className="mt-3 tabular-nums text-3xl font-bold leading-tight text-orange-600">
            {summary.needsAttention}
          </p>
        </Card>

        <Card className="p-4 border-slate-200 hover:border-slate-300 transition-colors shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[13px] font-medium text-slate-600">Not enough data</p>
              <p className="text-[10px] text-slate-400">তথ্য নেই</p>
            </div>
            <div className="rounded-full p-2 bg-slate-100 text-slate-500">
              <HelpCircle size={16} strokeWidth={2} />
            </div>
          </div>
          <p className="mt-3 tabular-nums text-3xl font-bold leading-tight text-slate-700">
            {summary.noData}
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.5fr]">
        {/* Needs A Look Section */}
        <Card className="overflow-hidden border-slate-200 shadow-sm flex flex-col">
          <div className="border-b border-slate-100 bg-orange-50/30 p-4">
            <h2 className="text-[15px] font-semibold text-slate-800">Needs a look</h2>
            <p className="text-[11px] text-slate-500">নজরে রাখা প্রয়োজন</p>
          </div>
          <div className="p-4 flex-1">
            {loading ? <Skeleton className="h-24" /> : needsLook.length ? (
              <div className="space-y-3">
                {needsLook.map(row => (
                  <Link key={row.s_id} to={reportLink(row.s_id)} className="group flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 p-3 transition-colors hover:border-orange-200 hover:bg-orange-50/50">
                    <span className="font-medium text-slate-800 group-hover:text-orange-700 transition-colors">{row.s_name}</span>
                    <div className="text-right">
                      <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">{focusLabel(row.focus)}</p>
                      <p className="text-sm font-semibold text-orange-600">{row.change_30d == null ? bandLabel(row.band, row.index_90d) : formatChange(row.change_30d)}</p>
                    </div>
                  </Link>
                ))}
              </div>
            ) : <EmptyState title="All good" help="No students are flagging for attention right now." />}
          </div>
        </Card>

        {/* Follow-ups Section */}
        <Card className="overflow-hidden border-slate-200 shadow-sm flex flex-col">
          <div className="border-b border-slate-100 bg-slate-50 p-4">
            <h2 className="text-[15px] font-semibold text-slate-800">Action Items & Follow-ups</h2>
            <p className="text-[11px] text-slate-500">ফলো-আপ</p>
          </div>
          <div className="p-4 flex-1">
            {followUpsError && (
              <div role="alert" className="mb-4 flex items-center justify-between rounded-lg bg-red-50 p-3 text-sm text-red-700">
                <span>{followUpsError}</span>
                <Button variant="ghost" className="h-8" onClick={() => void loadFollowUps()}>Retry</Button>
              </div>
            )}
            {followUpsLoading ? (
              <div className="space-y-3"><Skeleton className="h-20" /><Skeleton className="h-20" /></div>
            ) : count ? (
              <div className="space-y-6">
                {renderFollowUpGroup("Overdue", grouped.overdue)}
                {renderFollowUpGroup("Today", grouped.today)}
                {renderFollowUpGroup("Next 7 days", grouped.upcoming)}
              </div>
            ) : (
              <div className="flex h-full items-center justify-center pt-8 pb-4">
                <EmptyState title="Inbox Zero" help="No follow-ups or reminders pending." />
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Main Student Table */}
      <Card className="overflow-hidden border-slate-200 shadow-sm">
        {/* Premium Header & Filter Bar */}
        <div className="border-b border-slate-100 bg-white p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Student Directory</h2>
            <p className="text-xs text-slate-500 mt-0.5">সকল শিক্ষার্থী</p>
          </div>
          
          {/* Aesthetic Pill-Shaped Filter Container */}
          <div className="flex flex-col sm:flex-row items-center gap-2 bg-slate-50/80 p-1.5 rounded-xl border border-slate-100 shadow-sm">
            <Select 
              aria-label="Filter by batch" 
              value={batchId} 
              onChange={event => setBatchId(event.target.value)} 
              className="w-full sm:w-[150px] text-sm bg-white border-slate-200 focus:border-teal-500 focus:ring-teal-500 rounded-lg h-9"
            >
              <option value="">All batches</option>
              {batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}
            </Select>
            
            <div className="hidden sm:block w-px h-5 bg-slate-200 mx-1"></div>

            <Select 
              aria-label="Filter by band" 
              value={bandFilter} 
              onChange={event => setBandFilter(event.target.value)} 
              className="w-full sm:w-[150px] text-sm bg-white border-slate-200 focus:border-teal-500 focus:ring-teal-500 rounded-lg h-9"
            >
              <option value="all">All bands</option>
              <option value="strong">Strong</option>
              <option value="on_track">On track</option>
              <option value="needs_attention">Needs attention</option>
              <option value="no_data">Not enough data</option>
            </Select>
            
            <div className="hidden sm:block w-px h-5 bg-slate-200 mx-1"></div>

            <Select 
              aria-label="Sort students" 
              value={sort} 
              onChange={event => setSort(event.target.value)} 
              className="w-full sm:w-[150px] text-sm bg-white border-slate-200 focus:border-teal-500 focus:ring-teal-500 rounded-lg h-9"
            >
              <option value="lowest">Lowest index</option>
              <option value="drop">Biggest drop</option>
              <option value="name">Name A-Z</option>
            </Select>
          </div>
        </div>

       {/* Directory List (Color-Coded Card Grid Layout) */}
        <div className="p-4 sm:p-5 bg-slate-50/50">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <Skeleton className="h-48 w-full rounded-2xl" />
              <Skeleton className="h-48 w-full rounded-2xl" />
              <Skeleton className="h-48 w-full rounded-2xl" />
            </div>
          ) : error ? (
            <div className="p-8">
              <EmptyState title="Data failed to load" help="Refresh or retry to view the directory." />
            </div>
          ) : listRows.length === 0 ? (
            <div className="p-8">
              <EmptyState title="No students found" help="Try adjusting your filters." />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {listRows.map(row => {
                // Determine the student's status
                const status = bandLabel(row.band, row.index_90d);
                const isCritical = status === "Needs attention";
                const isStrong = status === "Strong";
                const isOnTrack = status === "On track";

                // Dynamic Colors based on status
                const cardTheme = isCritical ? "border-red-200 bg-red-50/20 hover:border-red-400 hover:shadow-red-500/20"
                                : isStrong ? "border-emerald-200 bg-emerald-50/20 hover:border-emerald-400 hover:shadow-emerald-500/20"
                                : isOnTrack ? "border-blue-200 bg-blue-50/20 hover:border-blue-400 hover:shadow-blue-500/20"
                                : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-slate-500/10";
                
                const avatarTheme = isCritical ? "bg-red-100 text-red-700"
                                  : isStrong ? "bg-emerald-100 text-emerald-700"
                                  : isOnTrack ? "bg-blue-100 text-blue-700"
                                  : "bg-slate-100 text-slate-500";
                
                const hoverTextTheme = isCritical ? "group-hover:text-red-700"
                                     : isStrong ? "group-hover:text-emerald-700"
                                     : isOnTrack ? "group-hover:text-blue-700"
                                     : "group-hover:text-slate-700";

                const scoreColor = isCritical ? "text-red-600" : "text-slate-900";

                return (
                  <Link
                    key={row.s_id}
                    to={reportLink(row.s_id)}
                    className={`group flex flex-col justify-between rounded-2xl border p-5 transition-all duration-300 hover:-translate-y-1 shadow-sm ${cardTheme}`}
                  >
                    {/* Top: Avatar, Name, Batch */}
                    <div className="flex items-start gap-3 border-b border-slate-900/5 pb-4">
                      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold ring-4 ring-white shadow-sm ${avatarTheme}`}>
                        {row.s_name.substring(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className={`truncate text-[15px] font-bold text-slate-900 transition-colors ${hoverTextTheme}`}>
                          {row.s_name}
                        </h3>
                        <p className="mt-0.5 truncate text-xs text-slate-500 font-medium">
                          {row.s_code || "No Code"} • {row.batch_name}
                        </p>
                      </div>
                    </div>

                    {/* Middle: Index Score & Trend */}
                    <div className="flex items-end justify-between py-4">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">
                          Index Score
                        </p>
                        <p className={`text-3xl font-black tracking-tight ${scoreColor}`}>
                          {row.index_90d == null ? "—" : row.index_90d.toFixed(1)}
                        </p>
                      </div>
                      <div className="pb-1 text-right">
                        {trendCell(row)}
                      </div>
                    </div>

                    {/* Bottom: Band Badge & Focus Area */}
                    <div className="flex items-center justify-between rounded-xl bg-white/60 px-3 py-2.5">
                      <Badge tone={bandTone(row.band, row.index_90d)}>
                        {status}
                      </Badge>
                      <span className="text-[11px] font-semibold text-slate-600 bg-white px-2.5 py-1 rounded-md border border-slate-200 shadow-sm">
                        {focusLabel(row.focus)}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </Card>
    </main>
  );
}