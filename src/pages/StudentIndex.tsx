import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowRight, ArrowUp, TrendingUp, Activity, AlertTriangle, HelpCircle, CheckCircle2, Calendar, ChevronRight, Download, Filter } from "lucide-react";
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
const formatChange = (change: number | null) => change == null ? "—" : `${change > 0 ? "+" : ""}${change.toFixed(1)} in 30d`;

const trendCell = (row: IndexRow) => {
  if (row.trend === "unknown") return <span className="text-[11px] font-medium text-slate-400">No data</span>;
  const Icon = row.trend === "down" ? ArrowDown : row.trend === "up" ? ArrowUp : ArrowRight;
  const colorClass = row.trend === "down" ? "text-red-500 bg-red-50" : row.trend === "up" ? "text-emerald-600 bg-emerald-50" : "text-slate-500 bg-slate-100";
  return (
    <span className={`inline-flex items-center gap-1 font-bold px-2 py-1 rounded-md text-[11px] ${colorClass}`} aria-label={`${row.trend}, ${formatChange(row.change_30d)}`}>
      <Icon size={14} strokeWidth={3} />{formatChange(row.change_30d)}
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

  if (authLoading) return <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 min-h-screen bg-[#f8fafc]"><Skeleton className="h-16 w-1/3 rounded-2xl" /><div className="grid grid-cols-4 gap-4"><Skeleton className="h-32 rounded-2xl" /><Skeleton className="h-32 rounded-2xl" /><Skeleton className="h-32 rounded-2xl" /><Skeleton className="h-32 rounded-2xl" /></div></main>;
  if (!user || !profile) return <Navigate to="/" replace />;
  if (profile.role !== "admin" && profile.role !== "teacher") return <Navigate to={`/${profile.role}`} replace />;
  const rolePath = profile.role === "admin" ? "/admin" : "/teacher";
  const reportLink = (studentId: string) => `${rolePath}/students/${studentId}${profile.role === "admin" ? "#performance" : ""}`;
  const listRows: StudentListRow[] = visibleRows.map(row => ({ ...row, studentLink: <Link to={reportLink(row.s_id)} className="font-bold text-teal-600 hover:text-teal-700">{row.s_name}</Link> }));
  const count = Object.values(grouped).reduce((total, items) => total + items.length, 0);

  const renderFollowUpGroup = (title: string, items: FollowUpRow[], tone: "red" | "emerald" | "blue") => {
    const tones = {
      red: "text-red-700 border-red-200 bg-red-50",
      emerald: "text-emerald-700 border-emerald-200 bg-emerald-50",
      blue: "text-blue-700 border-blue-200 bg-blue-50"
    };

    return (
      <section key={title} className="space-y-3">
        <h3 className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-slate-400 border-b border-slate-100 pb-2">
          {title} <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${tones[tone]}`}>{items.length}</span>
        </h3>
        {items.length ? items.map(item => (
          <article key={item.id} className="group relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-4 sm:p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-teal-200 hover:shadow-md">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <Link to={reportLink(item.student_id)} className="text-[15px] font-bold text-slate-900 hover:text-teal-600 transition-colors">
                  {item.student_name}
                </Link>
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <Calendar size={12} className="shrink-0" />
                  {new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "short" }).format(new Date(`${item.follow_up_on}T00:00:00+06:00`))}
                </span>
                <span className="inline-flex items-center rounded-md bg-teal-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-600 border border-teal-100">
                  {item.note_type.replace(/_/g, " ")}
                </span>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed font-medium">{item.body}</p>
            </div>
            {(profile.role === "admin" || item.created_by === user.id) && (
              <Button variant="outline" className="w-full sm:w-auto shrink-0 border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 rounded-xl font-bold" disabled={savingNote === item.id} onClick={() => void completeFollowUp(item)}>
                <CheckCircle2 size={16} className="mr-1.5" /> Done
              </Button>
            )}
          </article>
        )) : <p className="text-sm font-medium text-slate-400 italic bg-slate-50 p-4 rounded-xl text-center">None pending.</p>}
      </section>
    );
  };

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 md:px-8 md:py-10 min-h-screen bg-[#f8fafc] pb-24 overflow-x-hidden">
     
      {/* Premium Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900">
            Student Index
          </h1>
          <p className="flex items-center gap-2 mt-2 text-xs sm:text-sm font-bold text-slate-400 uppercase tracking-widest">
            <Activity size={16} /> Performance & Engagement
          </p>
        </div>
        <button 
          onClick={exportCsv} 
          disabled={!visibleRows.length} 
          className="flex items-center justify-center gap-2 rounded-xl bg-white border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 shadow-sm hover:bg-slate-50 hover:text-blue-600 transition-all disabled:opacity-50"
        >
          <Download size={16} strokeWidth={2.5} /> Export CSV
        </button>
      </header>

      {error && (
        <div role="alert" className="flex items-center justify-between rounded-2xl bg-red-50 p-4 text-sm font-bold text-red-700 border border-red-100 shadow-sm">
          <div className="flex items-center gap-2"><AlertTriangle size={18}/> {error}</div>
          <Button variant="ghost" className="h-8 hover:bg-red-100 hover:text-red-900" onClick={() => void loadIndex()}>Retry</Button>
        </div>
      )}

      {/* Modern KPI Cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        
        <article className="group relative overflow-hidden rounded-[2rem] bg-white p-5 sm:p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 hover:shadow-xl transition-all duration-300">
          <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-emerald-500/10 group-hover:scale-150 transition-transform duration-700" />
          <div className="relative z-10 flex items-center justify-between mb-4">
            <div className="rounded-2xl p-2.5 bg-emerald-50 text-emerald-600 shadow-inner">
              <TrendingUp size={20} strokeWidth={2.5} />
            </div>
          </div>
          <div className="relative z-10">
            <p className="text-4xl font-black tabular-nums text-slate-900">{loading ? <span className="inline-block h-9 w-10 animate-pulse rounded-lg bg-slate-100" aria-label="Loading" /> : summary.strong}</p>
            <p className="mt-1 text-xs font-bold uppercase tracking-widest text-slate-500">Strong</p>
          </div>
        </article>

        <article className="group relative overflow-hidden rounded-[2rem] bg-white p-5 sm:p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 hover:shadow-xl transition-all duration-300">
          <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-blue-500/10 group-hover:scale-150 transition-transform duration-700" />
          <div className="relative z-10 flex items-center justify-between mb-4">
            <div className="rounded-2xl p-2.5 bg-blue-50 text-blue-600 shadow-inner">
              <Activity size={20} strokeWidth={2.5} />
            </div>
          </div>
          <div className="relative z-10">
            <p className="text-4xl font-black tabular-nums text-slate-900">{loading ? <span className="inline-block h-9 w-10 animate-pulse rounded-lg bg-slate-100" aria-label="Loading" /> : summary.onTrack}</p>
            <p className="mt-1 text-xs font-bold uppercase tracking-widest text-slate-500">On Track</p>
          </div>
        </article>

        <article className="group relative overflow-hidden rounded-[2rem] bg-white p-5 sm:p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 hover:shadow-xl hover:border-orange-200 transition-all duration-300">
          <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-orange-500/10 group-hover:scale-150 transition-transform duration-700" />
          <div className="relative z-10 flex items-center justify-between mb-4">
            <div className="rounded-2xl p-2.5 bg-orange-50 text-orange-600 shadow-inner">
              <AlertTriangle size={20} strokeWidth={2.5} />
            </div>
          </div>
          <div className="relative z-10">
            <p className="text-4xl font-black tabular-nums text-orange-700">{loading ? <span className="inline-block h-9 w-10 animate-pulse rounded-lg bg-orange-100" aria-label="Loading" /> : summary.needsAttention}</p>
            <p className="mt-1 text-xs font-bold uppercase tracking-widest text-slate-500">Needs Attention</p>
          </div>
        </article>

        <article className="group relative overflow-hidden rounded-[2rem] bg-white p-5 sm:p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 hover:shadow-xl transition-all duration-300">
          <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-slate-500/10 group-hover:scale-150 transition-transform duration-700" />
          <div className="relative z-10 flex items-center justify-between mb-4">
            <div className="rounded-2xl p-2.5 bg-slate-100 text-slate-500 shadow-inner">
              <HelpCircle size={20} strokeWidth={2.5} />
            </div>
          </div>
          <div className="relative z-10">
            <p className="text-4xl font-black tabular-nums text-slate-700">{loading ? <span className="inline-block h-9 w-10 animate-pulse rounded-lg bg-slate-100" aria-label="Loading" /> : summary.noData}</p>
            <p className="mt-1 text-xs font-bold uppercase tracking-widest text-slate-500">No Data</p>
          </div>
        </article>

      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.5fr]">
        
        {/* Needs A Look Section */}
        <section className="flex flex-col rounded-[2.5rem] border border-slate-100 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
          <div className="bg-orange-50 p-6 border-b border-orange-100">
            <h2 className="text-xl font-black text-slate-900">Needs a look</h2>
            <p className="text-xs font-bold text-orange-600 uppercase tracking-widest mt-1">Immediate Attention</p>
          </div>
          <div className="p-6 flex-1 bg-white">
            {loading ? <Skeleton className="h-32 rounded-2xl" /> : needsLook.length ? (
              <div className="space-y-3">
                {needsLook.map(row => (
                  <Link key={row.s_id} to={reportLink(row.s_id)} className="group flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-md hover:bg-orange-50/30">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-100 text-sm font-black text-orange-700">
                        {row.s_name.substring(0, 2).toUpperCase()}
                      </div>
                      <span className="text-sm font-bold text-slate-800 group-hover:text-orange-700 transition-colors">{row.s_name}</span>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">{focusLabel(row.focus)}</p>
                      <p className="text-sm font-black text-orange-600">{row.change_30d == null ? bandLabel(row.band, row.index_90d) : formatChange(row.change_30d)}</p>
                    </div>
                  </Link>
                ))}
              </div>
            ) : <div className="py-8"><EmptyState title="All good" help="No students are flagging for attention right now." /></div>}
          </div>
        </section>

        {/* Follow-ups Section */}
        <section className="flex flex-col rounded-[2.5rem] border border-slate-100 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
          <div className="bg-slate-50 p-6 border-b border-slate-100">
            <h2 className="text-xl font-black text-slate-900">Action Items & Follow-ups</h2>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-1">Your Inbox</p>
          </div>
          <div className="p-6 flex-1 bg-white">
            {followUpsError && (
              <div role="alert" className="mb-6 flex items-center justify-between rounded-2xl bg-red-50 p-4 text-sm font-bold text-red-700">
                <span>{followUpsError}</span>
                <Button variant="ghost" className="h-8 hover:bg-red-100" onClick={() => void loadFollowUps()}>Retry</Button>
              </div>
            )}
            {followUpsLoading ? (
              <div className="space-y-4"><Skeleton className="h-24 rounded-2xl" /><Skeleton className="h-24 rounded-2xl" /></div>
            ) : count ? (
              <div className="space-y-8">
                {renderFollowUpGroup("Overdue", grouped.overdue, "red")}
                {renderFollowUpGroup("Today", grouped.today, "blue")}
                {renderFollowUpGroup("Next 7 days", grouped.upcoming, "emerald")}
              </div>
            ) : (
              <div className="flex h-full items-center justify-center py-12">
                <EmptyState title="Inbox Zero" help="No follow-ups or reminders pending." />
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Main Student Directory */}
      <section className="pt-6">
        
        {/* Floating Filter Bar */}
        <div className="mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-[2rem] bg-white p-4 shadow-sm border border-slate-100">
          <div className="px-2">
            <h2 className="text-xl font-black text-slate-900">Student Directory</h2>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-0.5 flex items-center gap-1"><Filter size={12}/> Filter & Sort</p>
          </div>
          
          <div className="flex flex-col sm:flex-row items-center gap-2 bg-slate-50 p-1.5 rounded-2xl border border-slate-100 w-full lg:w-auto">
            <Select aria-label="Filter by batch" value={batchId} onChange={e => setBatchId(e.target.value)} className="w-full sm:w-[160px] font-bold text-sm bg-white border-transparent focus:border-teal-500 focus:ring-teal-500 rounded-xl h-12 shadow-sm">
              <option value="">All batches</option>
              {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
            <Select aria-label="Filter by band" value={bandFilter} onChange={e => setBandFilter(e.target.value)} className="w-full sm:w-[160px] font-bold text-sm bg-white border-transparent focus:border-teal-500 focus:ring-teal-500 rounded-xl h-12 shadow-sm">
              <option value="all">All bands</option>
              <option value="strong">Strong</option>
              <option value="on_track">On track</option>
              <option value="needs_attention">Needs attention</option>
              <option value="no_data">Not enough data</option>
            </Select>
            <Select aria-label="Sort students" value={sort} onChange={e => setSort(e.target.value)} className="w-full sm:w-[160px] font-bold text-sm bg-white border-transparent focus:border-teal-500 focus:ring-teal-500 rounded-xl h-12 shadow-sm">
              <option value="lowest">Lowest index</option>
              <option value="drop">Biggest drop</option>
              <option value="name">Name A-Z</option>
            </Select>
          </div>
        </div>

        {/* Directory Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {[1,2,3,4,5,6].map(n => <Skeleton key={n} className="h-48 w-full rounded-[2.5rem]" />)}
          </div>
        ) : error ? (
          <div className="py-12 bg-white rounded-[2.5rem] border border-slate-100 shadow-sm"><EmptyState title="Data failed to load" help="Refresh or retry to view the directory." /></div>
        ) : listRows.length === 0 ? (
          <div className="py-12 bg-white rounded-[2.5rem] border border-slate-100 shadow-sm"><EmptyState title="No students found" help="Try adjusting your filters." /></div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {listRows.map(row => {
              const status = bandLabel(row.band, row.index_90d);
              const isCritical = status === "Needs attention";
              const isStrong = status === "Strong";
              const isOnTrack = status === "On track";

              // Premium Aesthetic Logic per card
              const cardTheme = isCritical ? "border-red-100 bg-gradient-to-b from-white to-red-50/40 hover:border-red-300 hover:shadow-red-500/15"
                              : isStrong ? "border-emerald-100 bg-gradient-to-b from-white to-emerald-50/40 hover:border-emerald-300 hover:shadow-emerald-500/15"
                              : isOnTrack ? "border-blue-100 bg-gradient-to-b from-white to-blue-50/40 hover:border-blue-300 hover:shadow-blue-500/15"
                              : "border-slate-100 bg-white hover:border-slate-300 hover:shadow-slate-500/10";
              
              const avatarTheme = isCritical ? "bg-red-100 text-red-700 shadow-red-500/20"
                                : isStrong ? "bg-emerald-100 text-emerald-700 shadow-emerald-500/20"
                                : isOnTrack ? "bg-blue-100 text-blue-700 shadow-blue-500/20"
                                : "bg-slate-100 text-slate-500 shadow-slate-500/10";
              
              return (
                <Link
                  key={row.s_id}
                  to={reportLink(row.s_id)}
                  className={`group relative flex flex-col justify-between rounded-[2.5rem] p-6 sm:p-8 transition-all duration-300 hover:-translate-y-1 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border ${cardTheme}`}
                >
                  <div className="flex items-start gap-4 mb-6">
                    <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-lg font-black border-2 border-white shadow-md ${avatarTheme}`}>
                      {row.s_name.substring(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1 pt-1">
                      <h3 className="truncate text-lg font-black text-slate-900 leading-tight group-hover:text-teal-600 transition-colors">
                        {row.s_name}
                      </h3>
                      <p className="mt-1 truncate text-[11px] font-bold uppercase tracking-widest text-slate-400">
                        {row.s_code || "No Code"} • {row.batch_name}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-end justify-between py-2 mb-4">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">Index Score</p>
                      <p className={`text-4xl font-black tracking-tight ${isCritical ? 'text-red-600' : 'text-slate-900'}`}>
                        {row.index_90d == null ? "—" : row.index_90d.toFixed(1)}
                      </p>
                    </div>
                    <div className="pb-1 text-right">
                      {trendCell(row)}
                    </div>
                  </div>

                  <div className="flex items-center justify-between mt-auto pt-4 border-t border-slate-900/5">
                    <span className={`inline-flex items-center px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${
                      isCritical ? 'bg-red-100 text-red-700' : isStrong ? 'bg-emerald-100 text-emerald-700' : isOnTrack ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-500'
                    }`}>
                      {status}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1">
                      Focus: <span className="text-slate-700">{focusLabel(row.focus)}</span>
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}